"""API-10/11 PM-RAHAT, case list, sandbox clock fast-forward; API-12/13 Rah-Veer with Zero-PII gate."""

from __future__ import annotations

import hashlib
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
from ..pmrahat_service import approve_case, create_case, list_cases, rebase_sandbox_after_clock_reset
from ..problem import ProblemError
from .common import get_ctx, idem_lock, idem_lookup, idem_store, passthrough, read_bounded_body, require_uuid, strip_nul

router = APIRouter()

PII_KEYS = re.compile(
    r"(^|_)(name|full_?name|first_?name|last_?name|phone|mobile|msisdn|contact|address|addr|email|aadhaar|aadhar|"
    r"pan|dob|birth|pincode|pin_?code|street|village|ward|father|whatsapp|ifsc|upi|bank|account|passport|voter|"
    r"dl_?no|ration)($|_)",
    re.IGNORECASE,
)
PII_VALUES = (
    re.compile(
        r"(?<![A-Za-z0-9])(?:\+?91[\s-]?|0)?(?:[6-9]\d{4}[\s-]?\d{5}|[6-9]\d{2}[\s-]\d{3}[\s-]\d{4})(?![A-Za-z0-9])"
    ),
    re.compile(r"[\w.+-]+@[\w-]+\.[a-z]{2,}", re.IGNORECASE),
    re.compile(r"(?<![A-Za-z0-9])\d{4}[\s-]?\d{4}[\s-]?\d{4}(?![A-Za-z0-9])"),
    re.compile(r"(?<![A-Za-z0-9])[A-Za-z]{5}\d{4}[A-Za-z](?![A-Za-z0-9])"),
    re.compile(
        r"\b(my name is|mera naam|s/o|d/o|w/o|house no|h\.no|flat no|village|ward|po:|ps:|dist:)\b",
        re.IGNORECASE,
    ),
    re.compile(r"(ମୋ ନାଁ|ମୋ ନାମ|मेरा नाम|என் பெயர்)"),
)
_SAFE_TOKEN = re.compile(
    r"^(?:IN\d{10}|[0-9a-fA-F]{32,}|[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}|PFMS-[0-9a-fA-F]{16,})$"
)
_RFC3339_RE = re.compile(r"^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$")

_PREAUTH_KEYS = frozenset({"incident_id", "receiving_hfr_id", "tms_patient_reg_id", "life_threatening_48h_window"})
_POLICE_KEYS = frozenset({"sho_officer_id", "edar_victim_id", "verification_note"})
_HANDSHAKE_KEYS = frozenset({
    "incident_id", "bystander_ephemeral_pubkey_hex", "emt_unit_id", "handover_geohash7",
    "handover_timestamp_utc", "bystander_nonce", "bystander_ed25519_sig", "emt_ed25519_sig",
    "emt_ed25519_pubkey_hex",
})
_CLAIM_KEYS = frozenset({
    "poa_token_id", "bystander_ephemeral_pubkey_hex", "pfms_challenge_nonce",
    "challenge_ed25519_sig", "cmo_trauma_verified",
})
_DEMO_SIGN_KEYS = frozenset({
    "incident_id", "bystander_ephemeral_pubkey_hex", "emt_unit_id", "handover_geohash7",
    "handover_timestamp_utc", "bystander_nonce",
})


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


def _reject_unknown_keys(payload: dict[str, Any], allowed: frozenset[str], label: str) -> None:
    extra = sorted(set(payload.keys()) - allowed)
    if extra:
        raise ProblemError(
            422, "UNKNOWN_FIELDS_FORBIDDEN", f"Unexpected fields in {label}",
            f"Unknown fields are not accepted on {label}: {extra}.",
            unexpected_fields=extra,
        )


async def _rahveer_proxy(request: Request, path: str, idempotency_key: str | None) -> Response:
    ctx = get_ctx(request)
    raw = await read_bounded_body(request)
    try:
        payload = strip_nul(json.loads(raw or b"{}"))
    except ValueError as exc:
        raise ProblemError(400, "MALFORMED_JSON", "Malformed JSON", "Body is not valid JSON") from exc
    if not isinstance(payload, dict):
        raise ProblemError(422, "INVALID_PAYLOAD", "Invalid JSON payload", "Request body must be a JSON object.")
    hits = find_pii(payload)
    if hits:
        raise ProblemError(422, "RAHVEER_PII_FORBIDDEN", "Bystander PII is forbidden (MV Act Sec 134A)",
                           "Rah-Veer requests must be Zero-PII: only Ed25519 public keys/signatures are accepted.",
                           pii_fields=hits)
    if path.endswith("poa-handshake"):
        _reject_unknown_keys(payload, _HANDSHAKE_KEYS, "Rah-Veer PoA handshake")
    elif path.endswith("verify-claim"):
        _reject_unknown_keys(payload, _CLAIM_KEYS, "Rah-Veer claim verification")
    else:
        _reject_unknown_keys(payload, _DEMO_SIGN_KEYS, "Rah-Veer demo EMT sign")

    _validate_handover_timestamp(payload)
    is_handshake = path.endswith("poa-handshake")
    is_claim = path.endswith("verify-claim")
    scope = "api12" if is_handshake else ("api13" if is_claim else "")
    res_scope_id = str(payload.get("incident_id") or payload.get("poa_token_id") or "")

    if is_handshake and payload.get("incident_id"):
        iid = require_uuid(str(payload["incident_id"]))
        if ctx.settings.live_mode and iid not in ctx.repo.incidents:
            raise ProblemError(404, "NOT_FOUND", "incident not found", f"No incident {iid}")

    async with idem_lock(scope or "rahveer", idempotency_key):
        if scope and (hit := idem_lookup(ctx, scope, idempotency_key, res_scope_id, payload)) is not None:
            return hit

        if is_handshake:
            pk_hex = str(payload.get("bystander_ephemeral_pubkey_hex") or "").strip().lower()
            if len(pk_hex) == 64:
                try:
                    pk_hash = hashlib.sha256(bytes.fromhex(pk_hex)).hexdigest()
                except ValueError:
                    pk_hash = ""
                if pk_hash:
                    existing_poa = next(
                        (
                            t for t in ctx.repo.poa_tokens.values()
                            if t.get("ephemeral_pubkey_hash") == pk_hash
                            and t.get("incident_id") == payload.get("incident_id")
                        ),
                        None,
                    )
                    if existing_poa is not None:
                        if existing_poa.get("emt_unit_id") == payload.get("emt_unit_id"):
                            idem_store(ctx, "api12", idempotency_key, 201, existing_poa, res_scope_id, payload)
                            return JSONResponse(existing_poa, status_code=201)
                        raise ProblemError(
                            409, "DUPLICATE_POA_PUBKEY", "Ephemeral public key already bound for incident",
                            "bystander_ephemeral_pubkey_hex was already used for this incident.",
                        )

        headers = {"content-type": "application/json"}
        for h in ("Idempotency-Key", "X-Ed25519-Signature", "X-Ed25519-Pubkey"):
            if request.headers.get(h):
                headers[h] = request.headers[h]
        fwd_payload = (
            {k: v for k, v in payload.items() if k != "bystander_nonce"}
            if path.endswith("demo-emt-sign")
            else payload
        )
        clean_bytes = json.dumps(fwd_payload, separators=(",", ":")).encode("utf-8")
        resp = await ctx.ds.strict("router", "POST", path, content=clean_bytes, headers=headers)
        if is_claim and resp.status_code == 404 and payload.get("poa_token_id"):
            if await ctx.ledger.ensure_router_poa(ctx, str(payload["poa_token_id"])):
                resp = await ctx.ds.strict("router", "POST", path, content=clean_bytes, headers=headers)

        if resp.status_code < 300 and is_handshake:
            try:
                tok = resp.json()
                if isinstance(tok, dict) and tok.get("poa_token_id"):
                    ctx.repo.poa_tokens[str(tok["poa_token_id"])] = tok
                await ctx.bus.emit("poa.minted", tok.get("incident_id"), {
                    k: tok.get(k) for k in (
                        "poa_token_id", "ephemeral_pubkey_hash", "emt_unit_id", "rah_veer_eligible"
                    )}, forward=False)
                if ctx.repo.pg is not None and ctx.repo.pg.ok and tok.get("incident_id") in ctx.repo.incidents:
                    await insert_poa(ctx.repo.pg, tok)
                    await ctx.ledger.sync_incident(ctx, tok.get("incident_id"))
                idem_store(ctx, "api12", idempotency_key, resp.status_code, tok, res_scope_id, payload)
            except ValueError:
                pass
        if resp.status_code < 300 and is_claim:
            try:
                out = resp.json()
            except ValueError:
                out = {}
            if isinstance(out, dict):
                pid = str(payload.get("poa_token_id") or "")
                tok_ref = ctx.repo.poa_tokens.get(pid)
                inc_id = tok_ref.get("incident_id") if tok_ref else None
                helper_count = max(
                    1,
                    sum(1 for t in ctx.repo.poa_tokens.values() if inc_id and t.get("incident_id") == inc_id),
                )
                if out.get("eligible", out.get("rah_veer_eligible")) is True:
                    out.setdefault("helper_count", helper_count)
                    out.setdefault("per_helper_share_inr", 25000 // helper_count)
                    if pid in ctx.repo.poa_tokens:
                        ctx.repo.poa_tokens[pid]["claimed_via_pfms"] = True
                    if ctx.repo.pg is not None and ctx.repo.pg.ok and pid:
                        await mark_claimed(ctx.repo.pg, pid)
                idem_store(ctx, "api13", idempotency_key, resp.status_code, out, res_scope_id, payload)
                return passthrough(resp, out)
        return passthrough(resp)


@router.post("/api/v1/rah-veer/poa-handshake")
async def poa_handshake(request: Request, idempotency_key: str | None = Header(default=None)) -> Response:
    return await _rahveer_proxy(request, "/api/v1/rah-veer/poa-handshake", idempotency_key)


@router.post("/api/v1/rah-veer/verify-claim")
async def verify_claim(request: Request, idempotency_key: str | None = Header(default=None)) -> Response:
    return await _rahveer_proxy(request, "/api/v1/rah-veer/verify-claim", idempotency_key)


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
    iid = require_uuid(body.incident_id)
    req_payload = strip_nul(body.model_dump())
    if pii_hits := find_pii(req_payload):
        raise ProblemError(
            422, "EDAR_BYSTANDER_PII_FORBIDDEN", "PII is forbidden in PM-RAHAT / eDAR identifiers",
            "S.O. 2489(E) & MV Act Sec 134A forbid raw Aadhaar, phone, PAN, or personal names in TMS/eDAR metadata.",
            pii_fields=pii_hits,
        )
    _reject_unknown_keys(req_payload, _PREAUTH_KEYS, "PM-RAHAT preauth")
    async with idem_lock("api10", idempotency_key):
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
    req_payload = strip_nul(body.model_dump())
    if pii_hits := find_pii(req_payload):
        raise ProblemError(
            422, "EDAR_BYSTANDER_PII_FORBIDDEN", "PII is forbidden in PM-RAHAT / eDAR verification",
            "S.O. 2489(E) & MV Act Sec 134A forbid raw Aadhaar, phone, PAN, or personal names in eDAR verification.",
            pii_fields=pii_hits,
        )
    _reject_unknown_keys(req_payload, _POLICE_KEYS, "PM-RAHAT police-approve")
    async with idem_lock("api11", idempotency_key):
        if (hit := idem_lookup(ctx, "api11", idempotency_key, cid, req_payload)) is not None:
            return hit
        out = jsonable_encoder(await approve_case(ctx, cid, req_payload))
        idem_store(ctx, "api11", idempotency_key, 200, out, cid, req_payload)
        return JSONResponse(out)


@router.get("/api/v1/pm-rahat/cases")
async def cases(request: Request) -> list[dict[str, Any]]:
    return await list_cases(get_ctx(request))


def _format_clock_response(ctx: Any, now: datetime, cases_after: list[dict[str, Any]]) -> dict[str, Any]:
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


@router.post("/api/v1/simulator/clock/advance")
async def clock_advance(body: ClockAdvance, request: Request) -> dict[str, Any]:
    """Sandbox-only fast-forward or reset of the statutory clock (demo T+18h DC escalation)."""
    ctx = get_ctx(request)
    if not ctx.settings.dpi_simulated:
        raise ProblemError(
            403,
            "SANDBOX_ONLY",
            "Clock control disabled",
            "Only available while government DPI is simulated (not in production_nic)",
        )
    if body.reset:
        now, cleared = ctx.clock.reset()
        await rebase_sandbox_after_clock_reset(ctx, now, cleared)
        if body.hours or body.minutes:
            now = ctx.clock.advance(hours=body.hours, minutes=body.minutes)
    else:
        now = ctx.clock.advance(hours=body.hours, minutes=body.minutes)
    cases_after = await list_cases(ctx, emit_sse=False)
    await ctx.bus.emit(
        "clock.updated",
        None,
        {"now_utc": iso(now), "offset_hours": round(ctx.clock.offset_hours, 3), "case_count": len(cases_after)},
    )
    return _format_clock_response(ctx, now, cases_after)


@router.post("/api/v1/simulator/clock/reset")
async def clock_reset(request: Request) -> dict[str, Any]:
    """Sandbox-only reset of statutory simulated clock back to 0h NTP wall-clock."""
    ctx = get_ctx(request)
    if not ctx.settings.dpi_simulated:
        raise ProblemError(
            403,
            "SANDBOX_ONLY",
            "Clock control disabled",
            "Only available while government DPI is simulated (not in production_nic)",
        )
    now, cleared = ctx.clock.reset()
    await rebase_sandbox_after_clock_reset(ctx, now, cleared)
    cases_after = await list_cases(ctx, emit_sse=False)
    await ctx.bus.emit(
        "clock.updated",
        None,
        {"now_utc": iso(now), "offset_hours": 0.0, "case_count": len(cases_after), "reset": True},
    )
    return _format_clock_response(ctx, now, cases_after)
