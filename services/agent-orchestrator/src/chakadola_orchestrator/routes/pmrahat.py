"""API-10/11 PM-RAHAT, case list, sandbox clock fast-forward; API-12/13 Rah-Veer with Zero-PII gate."""

from __future__ import annotations

import json
import re
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Header, Request, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse

from ..clock import iso
from ..ledger_store import insert_poa, mark_claimed
from ..models import ClockAdvance, PoliceApproveRequest, PreAuthRequest
from ..pmrahat_service import approve_case, create_case, list_cases
from ..problem import ProblemError
from .common import get_ctx, idem_lookup, idem_store, passthrough, read_bounded_body, require_uuid

router = APIRouter()

PII_KEYS = re.compile(
    r"(^|_)(name|full_?name|first_?name|last_?name|phone|mobile|msisdn|contact|address|addr|email|aadhaar|aadhar|"
    r"pan|dob|birth|pincode|pin_?code|street|village|ward|father|whatsapp)($|_)", re.IGNORECASE)
PII_VALUES = (
    re.compile(r"(?<![0-9a-fA-F])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![0-9a-fA-F])"),
    re.compile(r"[\w.+-]+@[\w-]+\.[a-z]{2,}", re.IGNORECASE),
    re.compile(r"(?<![0-9a-fA-F])\d{4}[\s-]?\d{4}[\s-]?\d{4}(?![0-9a-fA-F])"),
    re.compile(r"(?<![A-Za-z0-9])[A-Za-z]{5}\d{4}[A-Za-z](?![A-Za-z0-9])"),
    re.compile(
        r"\b(my name is|mera naam|s/o|d/o|w/o|house no|h\.no|flat no|village|ward|po:|ps:|dist:)\b",
        re.IGNORECASE,
    ),
    re.compile(r"(ମୋ ନାଁ|ମୋ ନାମ|मेरा नाम|என் பெயர்)"),
)
_SAFE_TOKEN = re.compile(
    r"^(?:[0-9a-fA-F]{32,}|[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}|PFMS-[0-9a-fA-F]{16,})$"
)
_RFC3339_RE = re.compile(r"^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$")


def _norm_key(key: str) -> str:
    """Split camelCase / PascalCase / hyphenated identifiers into snake_case before PII_KEYS matching."""
    s = re.sub(r"([a-z0-9])([A-Z])", r"\1_\2", str(key))
    s = re.sub(r"([A-Z]+)([A-Z][a-z])", r"\1_\2", s)
    return re.sub(r"[-\s]+", "_", s).lower()


def find_pii(obj: Any, path: str = "") -> list[str]:
    hits: list[str] = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if PII_KEYS.search(_norm_key(str(k))):
                hits.append(f"{path}{k} (forbidden key)")
            hits.extend(find_pii(v, f"{path}{k}."))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            hits.extend(find_pii(v, f"{path}{i}."))
    elif isinstance(obj, str) and not _SAFE_TOKEN.match(obj):
        if any(p.search(obj) for p in PII_VALUES):
            hits.append(f"{path.rstrip('.')} (PII-like value)")
    return hits


def _validate_handover_timestamp(payload: Any) -> None:
    if not isinstance(payload, dict) or "handover_timestamp_utc" not in payload:
        return
    raw_ts = payload["handover_timestamp_utc"]
    if raw_ts is None or raw_ts == "":
        return
    if not isinstance(raw_ts, str) or not _RFC3339_RE.fullmatch(raw_ts.strip()):
        raise ProblemError(
            422, "INVALID_HANDOVER_TIMESTAMP", "Invalid handover_timestamp_utc",
            "handover_timestamp_utc must be a strict ISO-8601 / RFC-3339 timestamp.",
        )
    try:
        datetime.fromisoformat(raw_ts.strip().replace("Z", "+00:00"))
    except ValueError as exc:
        raise ProblemError(
            422, "INVALID_HANDOVER_TIMESTAMP", "Invalid handover_timestamp_utc",
            "handover_timestamp_utc contains out-of-range calendar values.",
        ) from exc


async def _rahveer_proxy(request: Request, path: str, idempotency_key: str | None) -> Response:
    ctx = get_ctx(request)
    raw = await read_bounded_body(request)
    try:
        payload = json.loads(raw or b"{}")
    except ValueError as exc:
        raise ProblemError(400, "MALFORMED_JSON", "Malformed JSON", "Body is not valid JSON") from exc
    if not isinstance(payload, dict):
        raise ProblemError(422, "INVALID_PAYLOAD", "Invalid JSON payload", "Request body must be a JSON object.")
    hits = find_pii(payload)
    if hits:
        raise ProblemError(422, "RAHVEER_PII_FORBIDDEN", "Bystander PII is forbidden (MV Act Sec 134A)",
                           "Rah-Veer requests must be Zero-PII: only Ed25519 public keys/signatures are accepted.",
                           pii_fields=hits)
    _validate_handover_timestamp(payload)
    res_scope_id = str(payload.get("incident_id") or "")
    if path.endswith("poa-handshake") and (
        hit := idem_lookup(ctx, "api12", idempotency_key, res_scope_id, payload)
    ) is not None:
        return hit
    headers = {"content-type": "application/json"}
    for h in ("Idempotency-Key", "X-Ed25519-Signature", "X-Ed25519-Pubkey"):
        if request.headers.get(h):
            headers[h] = request.headers[h]
    resp = await ctx.ds.strict("router", "POST", path, content=raw, headers=headers)
    if resp.status_code < 300 and path.endswith("poa-handshake"):
        try:
            tok = resp.json()
            if isinstance(tok, dict) and tok.get("poa_token_id"):
                ctx.repo.poa_tokens[str(tok["poa_token_id"])] = tok
            await ctx.bus.emit("poa.minted", tok.get("incident_id"), {
                k: tok.get(k) for k in ("poa_token_id", "ephemeral_pubkey_hash", "emt_unit_id", "rah_veer_eligible")})
            if ctx.repo.pg is not None and ctx.repo.pg.ok:
                await insert_poa(ctx.repo.pg, tok)
                await ctx.ledger.sync_incident(ctx, tok.get("incident_id"))
            idem_store(ctx, "api12", idempotency_key, resp.status_code, tok, res_scope_id, payload)
        except ValueError:
            pass
    if resp.status_code < 300 and path.endswith("verify-claim"):
        try:
            out = resp.json()
        except ValueError:
            out = {}
        if out.get("eligible", out.get("rah_veer_eligible")) is True and payload.get("poa_token_id"):
            pid = str(payload["poa_token_id"])
            if pid in ctx.repo.poa_tokens:
                ctx.repo.poa_tokens[pid]["claimed"] = True
            if ctx.repo.pg is not None and ctx.repo.pg.ok:
                await mark_claimed(ctx.repo.pg, pid)
    return passthrough(resp)


@router.post("/api/v1/rah-veer/poa-handshake")
async def poa_handshake(request: Request, idempotency_key: str | None = Header(default=None)) -> Response:
    return await _rahveer_proxy(request, "/api/v1/rah-veer/poa-handshake", idempotency_key)


@router.post("/api/v1/rah-veer/verify-claim")
async def verify_claim(request: Request) -> Response:
    return await _rahveer_proxy(request, "/api/v1/rah-veer/verify-claim", None)


@router.post("/api/v1/rah-veer/demo-emt-sign")
async def demo_emt_sign(request: Request) -> Response:
    """Sandbox-only helper: router signs as a demo 108 EMT so the PWA / contract tests can finish API-12."""
    if get_ctx(request).settings.live_mode:
        raise ProblemError(403, "SANDBOX_ONLY", "Demo EMT signer disabled", "Only available in sandbox_local mode")
    return await _rahveer_proxy(request, "/internal/rah-veer/demo-emt-sign", None)


@router.post("/api/v1/pm-rahat/preauth", status_code=201)
async def preauth(body: PreAuthRequest, request: Request,
                  idempotency_key: str | None = Header(default=None)) -> Response:
    ctx = get_ctx(request)
    iid = require_uuid(body.incident_id)
    req_payload = body.model_dump()
    if pii_hits := find_pii(req_payload):
        raise ProblemError(
            422, "EDAR_BYSTANDER_PII_FORBIDDEN", "PII is forbidden in PM-RAHAT / eDAR identifiers",
            "S.O. 2489(E) & MV Act Sec 134A forbid raw Aadhaar, phone, PAN, or personal names in TMS/eDAR metadata.",
            pii_fields=pii_hits,
        )
    if (hit := idem_lookup(ctx, "api10", idempotency_key, iid, req_payload)) is not None:
        return hit
    out = jsonable_encoder(await create_case(ctx, req_payload))
    idem_store(ctx, "api10", idempotency_key, 201, out, iid, req_payload)
    return JSONResponse(out, status_code=201)


@router.post("/api/v1/pm-rahat/{case_id}/police-approve")
async def police_approve(case_id: str, body: PoliceApproveRequest, request: Request,
                         idempotency_key: str | None = Header(default=None)) -> Response:
    ctx = get_ctx(request)
    cid = require_uuid(case_id, "case_id")
    req_payload = body.model_dump()
    if pii_hits := find_pii(req_payload):
        raise ProblemError(
            422, "EDAR_BYSTANDER_PII_FORBIDDEN", "PII is forbidden in PM-RAHAT / eDAR verification",
            "S.O. 2489(E) & MV Act Sec 134A forbid raw Aadhaar, phone, PAN, or personal names in eDAR verification.",
            pii_fields=pii_hits,
        )
    if (hit := idem_lookup(ctx, "api11", idempotency_key, cid, req_payload)) is not None:
        return hit
    out = jsonable_encoder(await approve_case(ctx, cid, req_payload))
    idem_store(ctx, "api11", idempotency_key, 200, out, cid, req_payload)
    return JSONResponse(out)


@router.get("/api/v1/pm-rahat/cases")
async def cases(request: Request) -> list[dict[str, Any]]:
    return await list_cases(get_ctx(request))


@router.post("/api/v1/simulator/clock/advance")
async def clock_advance(body: ClockAdvance, request: Request) -> dict[str, Any]:
    """Sandbox-only fast-forward of the statutory clock (demo T+18h DC escalation)."""
    ctx = get_ctx(request)
    if ctx.settings.live_mode:
        raise ProblemError(403, "SANDBOX_ONLY", "Clock control disabled", "Only available in sandbox_local mode")
    now = ctx.clock.advance(hours=body.hours, minutes=body.minutes)
    cases_after = await list_cases(ctx)
    return {
        "now_utc": iso(now),
        "offset_hours": round(ctx.clock.offset_hours, 3),
        "cases": [
            {
                "case_id": c["case_id"],
                "incident_id": c["incident_id"],
                "case_status": c["case_status"],
                "window_hours": c.get("window_hours"),
                "elapsed_unverified_hours": c.get("elapsed_unverified_hours"),
                "deadline_24h_48h_utc": c.get("deadline_24h_48h_utc"),
                "dc_escalation_due_utc": c.get("dc_escalation_due_utc"),
                "deadline_lapsed": c.get("deadline_lapsed", False),
                "escalations": c.get("escalations", []),
                "clauses_applied": c.get("clauses_applied", []),
            }
            for c in cases_after
        ],
    }
