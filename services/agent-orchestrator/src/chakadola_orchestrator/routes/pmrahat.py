"""API-10/11 PM-RAHAT, case list, sandbox clock fast-forward; API-12/13 Rah-Veer with Zero-PII gate."""

from __future__ import annotations

import json
import re
from typing import Any

from fastapi import APIRouter, Header, Request, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse

from ..clock import iso
from ..ledger_store import insert_poa, mark_claimed
from ..models import ClockAdvance, PoliceApproveRequest, PreAuthRequest
from ..pmrahat_service import approve_case, create_case, list_cases
from ..problem import ProblemError
from .common import get_ctx, idem_lookup, idem_store, passthrough, require_uuid

router = APIRouter()

PII_KEYS = re.compile(
    r"(^|_)(name|full_?name|first_?name|last_?name|phone|mobile|msisdn|contact|address|addr|email|aadhaar|aadhar|"
    r"pan|dob|birth|pincode|pin_?code|street|village|father|whatsapp)($|_)", re.IGNORECASE)
PII_VALUES = (
    re.compile(r"(?<![0-9a-fA-F])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![0-9a-fA-F])"),
    re.compile(r"[\w.+-]+@[\w-]+\.[a-z]{2,}", re.IGNORECASE),
    re.compile(r"\b\d{4}\s\d{4}\s\d{4}\b"),
    re.compile(r"\b(my name is|mera naam|s/o|d/o|w/o|house no|h\.no|flat no|village|po:|ps:|dist:)\b", re.IGNORECASE),
)
_HEX = re.compile(r"^[0-9a-fA-F]{32,}$")


def find_pii(obj: Any, path: str = "") -> list[str]:
    hits: list[str] = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if PII_KEYS.search(str(k)):
                hits.append(f"{path}{k} (forbidden key)")
            hits.extend(find_pii(v, f"{path}{k}."))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            hits.extend(find_pii(v, f"{path}{i}."))
    elif isinstance(obj, str) and not _HEX.match(obj):
        if any(p.search(obj) for p in PII_VALUES):
            hits.append(f"{path.rstrip('.')} (PII-like value)")
    return hits


async def _rahveer_proxy(request: Request, path: str, idempotency_key: str | None) -> Response:
    ctx = get_ctx(request)
    raw = await request.body()
    try:
        payload = json.loads(raw or b"{}")
    except ValueError as exc:
        raise ProblemError(400, "MALFORMED_JSON", "Malformed JSON", "Body is not valid JSON") from exc
    hits = find_pii(payload)
    if hits:
        raise ProblemError(422, "RAHVEER_PII_FORBIDDEN", "Bystander PII is forbidden (MV Act Sec 134A)",
                           "Rah-Veer requests must be Zero-PII: only Ed25519 public keys/signatures are accepted.",
                           pii_fields=hits)
    headers = {"content-type": "application/json"}
    for h in ("Idempotency-Key", "X-Ed25519-Signature", "X-Ed25519-Pubkey"):
        if request.headers.get(h):
            headers[h] = request.headers[h]
    resp = await ctx.ds.strict("router", "POST", path, content=raw, headers=headers)
    if resp.status_code < 300 and path.endswith("poa-handshake"):
        try:
            tok = resp.json()
            await ctx.bus.emit("poa.minted", tok.get("incident_id"), {
                k: tok.get(k) for k in ("poa_token_id", "ephemeral_pubkey_hash", "emt_unit_id", "rah_veer_eligible")})
            if ctx.repo.pg is not None and ctx.repo.pg.ok:
                await insert_poa(ctx.repo.pg, tok)
                await ctx.ledger.sync_incident(ctx, tok.get("incident_id"))
        except ValueError:
            pass
    if resp.status_code < 300 and path.endswith("verify-claim") and ctx.repo.pg is not None and ctx.repo.pg.ok:
        try:
            out = resp.json()
        except ValueError:
            out = {}
        if out.get("eligible", out.get("rah_veer_eligible")) is True and payload.get("poa_token_id"):
            await mark_claimed(ctx.repo.pg, str(payload["poa_token_id"]))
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
    if not get_ctx(request).settings.dpi_simulated:
        raise ProblemError(403, "SANDBOX_ONLY", "Demo EMT signer disabled",
                           "Only available while government DPI is simulated (not in production_nic)")
    return await _rahveer_proxy(request, "/internal/rah-veer/demo-emt-sign", None)


@router.post("/api/v1/pm-rahat/preauth", status_code=201)
async def preauth(body: PreAuthRequest, request: Request,
                  idempotency_key: str | None = Header(default=None)) -> Response:
    ctx = get_ctx(request)
    if (hit := idem_lookup(ctx, "api10", idempotency_key)) is not None:
        return hit
    require_uuid(body.incident_id)
    out = jsonable_encoder(await create_case(ctx, body.model_dump()))
    idem_store(ctx, "api10", idempotency_key, 201, out)
    return JSONResponse(out, status_code=201)


@router.post("/api/v1/pm-rahat/{case_id}/police-approve")
async def police_approve(case_id: str, body: PoliceApproveRequest, request: Request,
                         idempotency_key: str | None = Header(default=None)) -> Response:
    ctx = get_ctx(request)
    if (hit := idem_lookup(ctx, "api11", idempotency_key)) is not None:
        return hit
    out = jsonable_encoder(await approve_case(ctx, require_uuid(case_id, "case_id"), body.model_dump()))
    idem_store(ctx, "api11", idempotency_key, 200, out)
    return JSONResponse(out)


@router.get("/api/v1/pm-rahat/cases")
async def cases(request: Request) -> list[dict[str, Any]]:
    return await list_cases(get_ctx(request))


@router.post("/api/v1/simulator/clock/advance")
async def clock_advance(body: ClockAdvance, request: Request) -> dict[str, Any]:
    """Sandbox-only fast-forward of the statutory clock (demo T+18h DC escalation)."""
    ctx = get_ctx(request)
    if not ctx.settings.dpi_simulated:
        raise ProblemError(403, "SANDBOX_ONLY", "Clock control disabled",
                           "Only available while government DPI is simulated (not in production_nic)")
    now = ctx.clock.advance(hours=body.hours, minutes=body.minutes)
    cases_after = await list_cases(ctx)
    return {"now_utc": iso(now), "offset_hours": round(ctx.clock.offset_hours, 3),
            "cases": [{"case_id": c["case_id"], "case_status": c["case_status"]} for c in cases_after]}
