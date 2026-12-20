"""API-14 merkle proof, API-15 corridor, API-16 Sanjaya/RATH GeoJSON, merkle leaves, BSA-63 PDF, eval, audio."""

from __future__ import annotations

import json
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import APIRouter, Query, Request, Response
from fastapi.responses import FileResponse, JSONResponse

from ..downstream import DownstreamDown
from ..ledger_store import insert_lease
from ..problem import ProblemError
from .common import get_ctx, passthrough, read_bounded_body, require_uuid

router = APIRouter()


@router.get("/api/v1/incidents/{incident_id}/merkle-proof")
async def merkle_proof(incident_id: str, request: Request) -> Response:
    ctx = get_ctx(request)
    iid = require_uuid(incident_id)
    resp = await ctx.ds.strict("router", "GET", f"/api/v1/incidents/{iid}/merkle-proof")
    if resp.status_code == 404 and await ctx.ledger.ensure_router_leaves(ctx, iid):
        resp = await ctx.ds.strict("router", "GET", f"/api/v1/incidents/{iid}/merkle-proof")
    if resp.status_code >= 300:
        return passthrough(resp)
    try:
        data = resp.json()
    except ValueError:
        return passthrough(resp)
    if isinstance(data, dict):
        data["router_bsa_sec63_pdf_url"] = data.get("bsa_sec63_pdf_url")
        data["bsa_sec63_pdf_url"] = f"{ctx.settings.public_base_url}/api/v1/incidents/{iid}/bsa63.pdf"
    return passthrough(resp, data)


@router.get("/api/v1/incidents/{incident_id}/bsa63.pdf")
async def bsa63_pdf(incident_id: str, request: Request) -> Response:
    ctx = get_ctx(request)
    iid = require_uuid(incident_id)
    resp = await ctx.ds.strict("router", "GET", f"/internal/merkle/{iid}/bsa63.pdf")
    if resp.status_code == 404 and await ctx.ledger.ensure_router_leaves(ctx, iid):
        resp = await ctx.ds.strict("router", "GET", f"/internal/merkle/{iid}/bsa63.pdf")
    if resp.status_code >= 300:
        return passthrough(resp)
    return Response(resp.content, media_type="application/pdf",
                    headers={"Content-Disposition": f'inline; filename="bsa63_{iid}.pdf"'})


@router.get("/api/v1/merkle/leaves")
async def merkle_leaves(request: Request, incident_id: str | None = None) -> Response:
    ctx = get_ctx(request)
    iid = require_uuid(incident_id) if incident_id else None
    params = {"incident_id": iid} if iid else None
    try:
        data = await ctx.ds.json("router", "GET", "/internal/merkle/leaves", params=params)
        return JSONResponse(data, headers={"X-Chakadola-Source": "chakadola_router"})
    except (DownstreamDown, ValueError):
        leaves = [x for x in ctx.repo.local_leaves if not iid or x["incident_id"] == iid]
        return JSONResponse(leaves, headers={"X-Chakadola-Source": "local_fallback_unsigned",
                                             "X-Chakadola-Degraded": "router-unreachable"})


@router.post("/api/v1/corridor/preempt", status_code=201)
async def corridor_preempt(request: Request) -> Response:
    ctx = get_ctx(request)
    raw = await read_bounded_body(request)
    resp = await ctx.ds.strict("router", "POST", "/api/v1/corridor/preempt", content=raw,
                               headers={"content-type": "application/json"})
    if resp.status_code < 300:
        try:
            lease = resp.json()
            body = json.loads(raw or b"{}")
            await ctx.bus.emit("corridor.preempted", body.get("incident_id") if isinstance(body, dict) else None, lease)
            if ctx.repo.pg is not None and ctx.repo.pg.ok and lease.get("lease_id"):
                await insert_lease(ctx.repo.pg, lease)
        except ValueError:
            pass
    return passthrough(resp)


def _parse_utc(ts: Any) -> datetime:
    if isinstance(ts, str) and ts:
        try:
            dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
            return dt if dt.tzinfo is not None else dt.replace(tzinfo=UTC)
        except ValueError:
            pass
    return datetime.min.replace(tzinfo=UTC)


def _hazard_hypothesis(moi: dict[str, Any], chainage: str) -> str:
    if moi.get("rollover_flag"):
        return "MEDIAN_DROP_OR_UNPROTECTED_EMBANKMENT"
    if moi.get("ejection_flag") or moi.get("rider_ejection_flag"):
        return "UNLIT_MEDIAN_CUT_OR_REAR_UNDERRIDE"
    if moi.get("entrapment_flag"):
        return "HEAVY_AXLE_UNDERRIDE_NO_REAR_GUARD"
    if "Bypass" in chainage or "Bridge" in chainage:
        return "HIGH_SPEED_MERGE_HYDROPLANING_BLACKSPOT"
    return "CORRIDOR_SPEED_DIFFERENTIAL_CONFLICT"


@router.get("/api/v1/export/sanjaya-geojson")
async def sanjaya_geojson(
    request: Request,
    corridor: str = "NH-16",
    days: int = Query(default=30, ge=1, le=3650),
) -> Response:
    ctx = get_ctx(request)
    cutoff = ctx.clock.now() - timedelta(days=days)
    ordered = sorted(
        ctx.repo.incidents.values(),
        key=lambda i: _parse_utc(i.get("detected_at_utc")),
        reverse=True,
    )
    feats: list[dict[str, Any]] = []
    lons: list[float] = []
    lats: list[float] = []
    for inc in ordered:
        if _parse_utc(inc.get("detected_at_utc")) < cutoff:
            continue
        if corridor and corridor.replace("-", "").upper() not in inc["chainage_nh"].replace("-", "").upper():
            continue
        iid = inc["incident_id"]
        tri = (ctx.repo.triage.get(iid) or [None])[-1]
        rt = (ctx.repo.routes.get(iid) or [None])[-1]
        case = ctx.repo.case_for_incident(iid)
        lon_r = round(float(inc["lon"]), 4)
        lat_r = round(float(inc["lat"]), 4)
        lons.append(lon_r)
        lats.append(lat_r)
        moi = inc.get("moi_vector") or {}
        surv_gain = (
            round(float(rt["survival_prob_chakadola"]) - float(rt["survival_prob_euclidean"]), 4)
            if rt and rt.get("survival_prob_chakadola") is not None and rt.get("survival_prob_euclidean") is not None
            else None
        )
        feats.append({"type": "Feature", "id": iid,
                      "geometry": {"type": "Point", "coordinates": [lon_r, lat_r]},
                      "properties": {
                          "incident_id": iid, "detected_at_utc": inc["detected_at_utc"],
                          "chainage_nh": inc["chainage_nh"],
                          "predicted_iss_tier": inc["predicted_iss_tier"], "status": inc["status"],
                          "trigger_sources": inc["trigger_sources"], "moi": moi,
                          "syndromic_vector": tri["syndromic_vector"] if tri else None,
                          "selected_optimal_hfr": rt["selected_optimal_hfr"] if rt else None,
                          "euclidean_nearest_hfr": rt["euclidean_nearest_hfr"] if rt else None,
                          "stabilize_pitstop_hfr": rt.get("stabilize_pitstop_hfr") if rt else None,
                          "veera_unit_id": rt.get("veera_unit_id") if rt else None,
                          "bypass_reasons": rt.get("bypass_reasons", []) if rt else [],
                          "survival_prob_euclidean": rt["survival_prob_euclidean"] if rt else None,
                          "survival_prob_chakadola": rt["survival_prob_chakadola"] if rt else None,
                          "survival_gain_vs_euclidean": surv_gain,
                          "roadside_hazard_hypothesis": _hazard_hypothesis(moi, inc["chainage_nh"]),
                          "pm_rahat_case_status": case["case_status"] if case else None,
                          "outcome": inc["status"]}})
    fc: dict[str, Any] = {
        "type": "FeatureCollection",
        "features": feats,
        "metadata": {
            "schema": "COERS_SANJAYA_RATH_MOI_V1",
            "corridor": corridor,
            "days": days,
            "coordinate_precision_m": 11,
            "generator": "CHAKADOLA agent-orchestrator",
            "compatible_with": ["CoERS Sanjaya", "Odisha RATH"],
        },
    }
    if feats:
        fc["bbox"] = [min(lons), min(lats), max(lons), max(lats)]
    return JSONResponse(fc, media_type="application/geo+json")


@router.get("/api/v1/eval/stratified")
async def eval_stratified(request: Request) -> Response:
    resp = await get_ctx(request).ds.strict("vision", "GET", "/eval/stratified")
    return passthrough(resp)


@router.get("/api/v1/audio/manifest")
async def audio_manifest(request: Request) -> dict[str, Any]:
    ctx = get_ctx(request)
    return {**ctx.voice.bank.manifest(), "voice_tiers": ctx.voice.status()}


@router.get("/api/v1/audio/{lang}/{protocol_id}")
async def audio(lang: str, protocol_id: str, request: Request) -> Response:
    ctx = get_ctx(request)
    if protocol_id.endswith(".wav"):
        protocol_id = protocol_id[:-4]
    if protocol_id not in ctx.catalog.ids or lang not in ("en", "hi", "or", "ta"):
        raise ProblemError(404, "NOT_FOUND", "Unknown protocol audio", f"{lang}/{protocol_id} is not in the catalog")
    path = ctx.voice.bank.path(lang, protocol_id)
    if path:
        return FileResponse(path, media_type="audio/wav", headers={"X-Chakadola-Voice-Tier": "tier1_audio_bank"})
    audio_bytes, engine = await ctx.voice.tts(protocol_id, lang)
    if audio_bytes:
        return Response(audio_bytes, media_type="audio/wav", headers={"X-Chakadola-Voice-Tier": f"tier2_{engine}"})
    raise ProblemError(404, "AUDIO_NOT_AVAILABLE", "No offline audio for this language",
                       "Tier-1 audio not bundled for this language; play the catalog text with the browser "
                       "speechSynthesis API or a live TTS tier.",
                       fallback="browser_speechSynthesis_or_live_tts",
                       text=ctx.catalog.message(protocol_id, lang).text)
