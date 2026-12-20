"""API-04 voice triage, API-05 capacitated route, API-06 Rakshak dispatch."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

from ..downstream import DownstreamDown
from ..incidents import set_status
from ..models import RakshakDispatchRequest, RouteRequest, VoiceTriageTurnRequest
from ..problem import not_found
from ..routing_service import compute_route
from ..seed import haversine_km
from ..triage_service import triage_turn
from .common import get_ctx, require_uuid

router = APIRouter()


@router.post("/api/v1/incidents/{incident_id}/triage/voice")
async def voice_triage(incident_id: str, body: VoiceTriageTurnRequest, request: Request) -> dict[str, Any]:
    return await triage_turn(get_ctx(request), require_uuid(incident_id), body.model_dump())


@router.post("/api/v1/incidents/{incident_id}/route")
async def route_incident(incident_id: str, request: Request, body: RouteRequest | None = None) -> Response:
    ctx = get_ctx(request)
    body = body or RouteRequest()
    iid = require_uuid(incident_id)
    if iid not in ctx.repo.incidents:
        raise not_found("incident", iid)
    prior = (ctx.repo.routes.get(iid) or [None])[-1]
    if prior and not body.force_recompute and prior.get("ambulance_unit_id") in (None, body.ambulance_unit_id):
        decision = prior
    else:
        decision = await compute_route(ctx, iid, body.ambulance_unit_id)
        decision.setdefault("ambulance_unit_id", body.ambulance_unit_id)
    headers = {"X-Chakadola-Solver": str(decision.get("solver_source"))}
    if decision.get("solver_source") == "orchestrator_fallback_heuristic":
        headers["X-Chakadola-Degraded"] = "router-unreachable"
    return JSONResponse(decision, headers=headers)


def _local_rakshaks(ctx: Any, lat: float, lon: float, body: RakshakDispatchRequest) -> list[dict[str, Any]]:
    rows = []
    for r in ctx.seed.rakshaks:
        if r["active_status"] != "ACTIVE":
            continue
        d = haversine_km(lat, lon, r["lat"], r["lon"]) * 1000
        if d <= body.radius_meters:
            lang_match = bool(set(r["languages"]) & set(body.preferred_languages))
            rows.append({**r, "distance_meters": round(d), "language_match": lang_match,
                         "eta_seconds": int(d / 1.4)})
    rows.sort(key=lambda r: (not r["language_match"], r["distance_meters"]))
    return rows[: body.max_responders]


@router.post("/api/v1/incidents/{incident_id}/rakshak-dispatch")
async def rakshak_dispatch(incident_id: str, request: Request, body: RakshakDispatchRequest | None = None) -> Response:
    ctx = get_ctx(request)
    body = body or RakshakDispatchRequest()
    iid = require_uuid(incident_id)
    inc = ctx.repo.incidents.get(iid)
    if inc is None:
        raise not_found("incident", iid)
    source = "chakadola_router"
    try:
        out = await ctx.ds.json("router", "POST", "/internal/rakshaks/nearest", json={
            "lat": inc["lat"], "lon": inc["lon"], "radius_meters": body.radius_meters,
            "max_responders": body.max_responders, "preferred_languages": body.preferred_languages})
        responders = out if isinstance(out, list) else list(out.get("responders", []))
    except (DownstreamDown, ValueError, AttributeError):
        responders, source = _local_rakshaks(ctx, inc["lat"], inc["lon"], body), "orchestrator_fallback_seed"
    for r in responders:
        r.pop("contact_cipher_aes256", None)  # never expose dispatch endpoints
    pref_lang = body.preferred_languages[0] if body.preferred_languages else "or"
    resp = {"incident_id": iid, "mobilized_count": len(responders), "responders": responders,
            "zero_login_pwa_url": f"{ctx.settings.pwa_url}/r/{iid}?incident={iid}&lang={pref_lang}", "source": source}
    if responders:
        await set_status(ctx, inc, "RAKSHAK_MOBILIZED", ("DETECTED",))
    await ctx.bus.emit("rakshak.dispatched", iid, {"mobilized_count": len(responders),
                                                   "rakshak_ids": [r.get("rakshak_id") for r in responders]})
    return JSONResponse(resp)
