"""API-04 voice triage, API-05 capacitated route, API-06 Rakshak dispatch."""

from __future__ import annotations

import email.policy
import json
from email.parser import BytesParser
from typing import Any

from fastapi import APIRouter, Header, Request, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from ..downstream import DownstreamDown
from ..incidents import set_status
from ..models import RakshakDispatchRequest, RouteRequest, VoiceTriageTurnRequest
from ..problem import ProblemError, not_found
from ..routing_service import compute_route
from ..seed import haversine_km
from ..triage_service import triage_turn
from .common import get_ctx, idem_lock, idem_lookup, idem_store, read_bounded_body, require_uuid, strip_nul

router = APIRouter()
MAX_AUDIO_UPLOAD_BYTES = 2 * 1024 * 1024
_VALID_LANGS = {"or", "ta", "hi", "en"}
_VALID_BUTTONS = {"YES", "NO", "REPEAT"}


def _parse_multipart_triage(raw_body: bytes, content_type: str) -> dict[str, Any]:
    headers_blob = f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("latin-1", errors="ignore")
    msg = BytesParser(policy=email.policy.default).parsebytes(headers_blob + raw_body)
    if not msg.is_multipart():
        raise ProblemError(
            422, "INVALID_MULTIPART_AUDIO", "Malformed multipart body",
            "Expected multipart/form-data with audio 'file' field.",
        )
    fields: dict[str, str] = {}
    audio_bytes: bytes | None = None
    for part in msg.iter_parts():
        name = part.get_param("name", header="content-disposition")
        if not name:
            continue
        payload = part.get_payload(decode=True) or b""
        if name in ("file", "audio", "opus_audio"):
            audio_bytes = payload
        else:
            fields[str(name)] = payload.decode("utf-8", errors="replace").replace("\x00", "").strip()

    if not audio_bytes:
        raise ProblemError(
            422, "EMPTY_AUDIO_UPLOAD", "Missing or empty audio upload",
            "Multipart form-data must include a non-empty 'file' or 'audio' binary part.",
        )
    lang = fields.get("language_code", "or")
    if lang not in _VALID_LANGS:
        raise ProblemError(
            422, "INVALID_LANGUAGE", "Unsupported language_code",
            "language_code must be one of: or, ta, hi, en.",
        )
    btn = fields.get("button_override") or None
    if btn is not None and btn not in _VALID_BUTTONS:
        raise ProblemError(
            422, "INVALID_BUTTON_OVERRIDE", "Invalid button_override",
            "button_override must be YES, NO, or REPEAT.",
        )
    return {
        "current_fsm_node": fields.get("current_fsm_node") or "Q1_AIRWAY",
        "language_code": lang,
        "button_override": btn,
        "transcript": fields.get("transcript") or None,
        "opus_audio_b64": None,
        "_raw_audio_bytes": audio_bytes,
    }


@router.post("/api/v1/incidents/{incident_id}/triage/voice")
async def voice_triage(
    incident_id: str,
    request: Request,
    idempotency_key: str | None = Header(default=None),
) -> Response:
    ctx = get_ctx(request)
    iid = require_uuid(incident_id)
    ctype = (request.headers.get("content-type") or "").lower()
    if ctype.startswith("multipart/form-data"):
        raw_body = await read_bounded_body(request, MAX_AUDIO_UPLOAD_BYTES)
        turn_payload = _parse_multipart_triage(raw_body, request.headers.get("content-type", ""))
        idem_payload = {k: v for k, v in turn_payload.items() if not k.startswith("_")}
        idem_payload["audio_len"] = len(turn_payload.get("_raw_audio_bytes") or b"")
    else:
        raw_body = await read_bounded_body(request, MAX_AUDIO_UPLOAD_BYTES)
        try:
            parsed = strip_nul(json.loads(raw_body or b"{}"))
        except ValueError as exc:
            raise ProblemError(400, "MALFORMED_JSON", "Malformed JSON", "Body is not valid JSON") from exc
        try:
            model = VoiceTriageTurnRequest.model_validate(parsed)
        except ValidationError as exc:
            raise ProblemError(
                422, "VALIDATION_ERROR", "Request validation failed",
                "One or more fields failed schema validation.",
                errors=jsonable_encoder(exc.errors()),
            ) from exc
        turn_payload = model.model_dump()
        idem_payload = turn_payload

    async with idem_lock("api04", idempotency_key):
        if (hit := idem_lookup(ctx, "api04", idempotency_key, iid, idem_payload)) is not None:
            return hit
        out = jsonable_encoder(await triage_turn(ctx, iid, turn_payload))
        idem_store(ctx, "api04", idempotency_key, 200, out, iid, idem_payload)
        return JSONResponse(out)


@router.post("/api/v1/incidents/{incident_id}/route")
async def route_incident(
    incident_id: str,
    request: Request,
    body: RouteRequest | None = None,
    idempotency_key: str | None = Header(default=None),
) -> Response:
    ctx = get_ctx(request)
    body = body or RouteRequest()
    iid = require_uuid(incident_id)
    if iid not in ctx.repo.incidents:
        raise not_found("incident", iid)
    req_dump = body.model_dump()
    async with idem_lock("api05", idempotency_key):
        if (hit := idem_lookup(ctx, "api05", idempotency_key, iid, req_dump)) is not None:
            return hit
        prior = (ctx.repo.routes.get(iid) or [None])[-1]
        if (
            prior
            and not body.force_recompute
            and (body.ambulance_unit_id is None or prior.get("ambulance_unit_id") == body.ambulance_unit_id)
        ):
            decision = prior
        else:
            decision = await compute_route(ctx, iid, body.ambulance_unit_id)
            decision.setdefault("ambulance_unit_id", body.ambulance_unit_id)
        headers = {"X-Chakadola-Solver": str(decision.get("solver_source"))}
        if decision.get("solver_source") == "orchestrator_fallback_heuristic":
            headers["X-Chakadola-Degraded"] = "router-unreachable"
        idem_store(ctx, "api05", idempotency_key, 200, decision, iid, req_dump)
        return JSONResponse(decision, headers=headers)


def _local_rakshaks(ctx: Any, lat: float, lon: float, body: RakshakDispatchRequest) -> list[dict[str, Any]]:
    pref_order = list(body.preferred_languages)
    rows = []
    for r in ctx.seed.rakshaks:
        if r["active_status"] != "ACTIVE":
            continue
        d = haversine_km(lat, lon, r["lat"], r["lon"]) * 1000
        if d <= body.radius_meters:
            lang_rank = next(
                (idx for idx, lang in enumerate(pref_order) if lang in r["languages"]),
                len(pref_order),
            )
            lang_match = lang_rank < len(pref_order)
            rows.append({
                **r,
                "distance_meters": round(d),
                "language_match": lang_match,
                "eta_seconds": max(1, round(d / 6.94)),
                "_lang_rank": lang_rank,
            })
    rows.sort(key=lambda r: (r["_lang_rank"], r["distance_meters"]))
    out = rows[: body.max_responders]
    for r in out:
        r.pop("_lang_rank", None)
    return out


@router.post("/api/v1/incidents/{incident_id}/rakshak-dispatch")
async def rakshak_dispatch(
    incident_id: str,
    request: Request,
    body: RakshakDispatchRequest | None = None,
    idempotency_key: str | None = Header(default=None),
) -> Response:
    ctx = get_ctx(request)
    body = body or RakshakDispatchRequest()
    iid = require_uuid(incident_id)
    inc = ctx.repo.incidents.get(iid)
    if inc is None:
        raise not_found("incident", iid)
    req_dump = body.model_dump()
    async with idem_lock("api06", idempotency_key):
        if (hit := idem_lookup(ctx, "api06", idempotency_key, iid, req_dump)) is not None:
            return hit
        source = "chakadola_router"
        router_token: str | None = None
        try:
            out = await ctx.ds.json(
                "router",
                "POST",
                "/internal/rakshaks/nearest",
                json={
                    "incident_id": iid,
                    "lat": inc["lat"],
                    "lon": inc["lon"],
                    "radius_meters": body.radius_meters,
                    "max_responders": body.max_responders,
                    "preferred_languages": body.preferred_languages,
                },
            )
            if isinstance(out, list):
                responders = out
            else:
                responders = list(out.get("responders", []))
                raw_tok = out.get("zero_login_token")
                if isinstance(raw_tok, str) and raw_tok.strip():
                    router_token = raw_tok.strip()
        except (DownstreamDown, ValueError, AttributeError):
            responders, source = _local_rakshaks(ctx, inc["lat"], inc["lon"], body), "orchestrator_fallback_seed"
        for r in responders:
            r.pop("contact_cipher_aes256", None)  # never expose dispatch endpoints
        pref_lang = body.preferred_languages[0] if body.preferred_languages else "or"
        slug = router_token or iid
        pwa_url = f"{ctx.settings.pwa_url}/r/{slug}?incident={iid}&incident_id={iid}&lang={pref_lang}"
        resp: dict[str, Any] = {
            "incident_id": iid,
            "mobilized_count": len(responders),
            "responders": responders,
            "zero_login_pwa_url": pwa_url,
            "source": source,
        }
        if router_token:
            resp["zero_login_token"] = router_token
        if responders:
            await set_status(ctx, inc, "RAKSHAK_MOBILIZED", ("DETECTED",))
            if ctx.repo.pg is not None and ctx.repo.pg.ok:
                r_ids = [str(r["rakshak_id"]) for r in responders if r.get("rakshak_id")]
                if r_ids:
                    await ctx.repo.pg.increment_rakshak_assists(r_ids)
        await ctx.bus.emit(
            "rakshak.dispatched",
            iid,
            {"mobilized_count": len(responders), "rakshak_ids": [r.get("rakshak_id") for r in responders]},
        )
        idem_store(ctx, "api06", idempotency_key, 200, resp, iid, req_dump)
        return JSONResponse(resp)
