"""API-01 rtsp-moi (orchestrated), API-02/03 (proxied to ingestor), POST /internal/incidents/upsert."""

from __future__ import annotations

import json
import uuid
from typing import Any

from fastapi import APIRouter, Header, Request, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse

from ..incidents import fuse, upsert_incident
from ..merkle_local import merkle_append
from ..models import KinematicMOIEvidenceInput, UpsertIncident
from .common import get_ctx, idem_lookup, idem_store, passthrough, read_bounded_body, require_uuid

router = APIRouter()
MOI_KEYS = ("delta_v_kmh", "peak_g", "rollover_flag", "ejection_flag", "fire_smoke_flag", "entrapment_flag")


@router.post("/api/v1/ingest/rtsp-moi", status_code=201)
async def ingest_rtsp_moi(body: KinematicMOIEvidenceInput, request: Request,
                          idempotency_key: str | None = Header(default=None)) -> Response:
    ctx = get_ctx(request)
    req_payload = body.model_dump()
    if (hit := idem_lookup(ctx, "api01", idempotency_key, "rtsp-moi", req_payload)) is not None:
        return hit
    incident_id, fused, fuse_src = await fuse(ctx, body.lat, body.lon, "RTSP_MOI")
    moi = {k: getattr(body, k) for k in MOI_KEYS}
    inc, created = await upsert_incident(ctx, incident_id, body.lat, body.lon, "RTSP_MOI", body.chainage_nh, moi,
                                         body.offending_vrn_anpr)
    evidence_id = str(uuid.uuid4())
    ev = {"evidence_id": evidence_id, "incident_id": incident_id, "camera_or_sensor_id": body.camera_or_sensor_id,
          **moi, "offending_vrn_anpr": None, "redacted_clip_gcs_uri": body.redacted_clip_gcs_uri,
          "sha256_digest": body.sha256_digest.lower(), "captured_at_utc": body.captured_at_utc,
          "vrn_captured": body.offending_vrn_anpr is not None}
    await ctx.repo.add_evidence(ev)
    leaf = inc.get("_t0_leaf") if created else None
    if leaf is None:
        leaf = await merkle_append(ctx.ds, ctx.repo, incident_id, "T0_CRASH_DETECTED",
                                   {"evidence_id": evidence_id, "sha256_digest": ev["sha256_digest"], **moi})
        inc["merkle_root_hash"] = leaf["new_root_hash"]
        await ctx.repo.save_incident(inc)
    await ctx.bus.emit("merkle.appended", incident_id, {k: leaf.get(k) for k in (
        "leaf_index", "event_type", "payload_sha256", "new_root_hash", "source")})
    out: dict[str, Any] = {
        "incident_id": incident_id, "evidence_id": evidence_id, "deduplicated_existing": fused or not created,
        "predicted_iss_tier": inc["predicted_iss_tier"], "status": inc["status"],
        "dpdp_legal_basis": "DPDP_SEC_7F_MEDICAL_EMERGENCY", "merkle_leaf_index": int(leaf["leaf_index"]),
        "merkle_root_hash": leaf["new_root_hash"], "merkle_source": leaf.get("source"), "fusion_source": fuse_src,
        "trigger_sources": inc["trigger_sources"],
    }
    idem_store(ctx, "api01", idempotency_key, 201, out, "rtsp-moi", req_payload)
    return JSONResponse(jsonable_encoder(out), status_code=201)


@router.post("/api/v1/ingest/ais140")
async def ingest_ais140(request: Request) -> Response:
    ctx = get_ctx(request)
    raw = await read_bounded_body(request)
    resp = await ctx.ds.strict("ingestor", "POST", "/api/v1/ingest/ais140", content=raw,
                               headers={"content-type": "application/json"})
    if resp.status_code < 300:  # record crash alerts here too; the ingestor callback is best-effort
        try:
            data = resp.json()
        except ValueError:
            data = None
        pkt = data.get("packet") if isinstance(data, dict) else None
        if isinstance(data, dict) and data.get("fused_incident_id") and isinstance(pkt, dict) \
                and isinstance(pkt.get("lat"), int | float) and isinstance(pkt.get("lon"), int | float):
            await upsert_incident(ctx, str(data["fused_incident_id"]), float(pkt["lat"]), float(pkt["lon"]),
                                  "AIS140_EPB", forward_events=False)
    return passthrough(resp)


@router.post("/api/v1/ingest/mobile-sos")
async def ingest_mobile_sos(request: Request, idempotency_key: str | None = Header(default=None)) -> Response:
    ctx = get_ctx(request)
    raw = await read_bounded_body(request)
    headers = {"content-type": "application/json"}
    if idempotency_key:
        headers["Idempotency-Key"] = idempotency_key
    resp = await ctx.ds.strict("ingestor", "POST", "/api/v1/ingest/mobile-sos", content=raw, headers=headers)
    if resp.status_code >= 300:
        return passthrough(resp)
    try:
        data = resp.json()
        req = json.loads(raw or b"{}")
    except ValueError:
        return passthrough(resp)
    if isinstance(data, dict) and data.get("incident_id"):
        src = "GSM_2G_SMS" if req.get("transport_channel") == "GSM_2G_SMS" else "MOBILE_SOS"
        if isinstance(req.get("lat"), int | float) and isinstance(req.get("lon"), int | float):
            await upsert_incident(ctx, str(data["incident_id"]), float(req["lat"]), float(req["lon"]), src,
                                  moi={"peak_g": req.get("peak_g")}, forward_events=False)
        if data.get("initial_atls_opus_prompt_id") not in ctx.catalog.ids:  # R-01 boundary enforcement
            data["initial_atls_opus_prompt_id"] = "ATLS_START_SCENE_SAFETY"
        return passthrough(resp, data)
    return passthrough(resp)


@router.post("/internal/incidents/upsert")
async def internal_upsert(body: UpsertIncident, request: Request) -> dict[str, Any]:
    ctx = get_ctx(request)
    iid = require_uuid(body.incident_id)
    moi = body.moi or None
    vrn = (moi or {}).get("offending_vrn_anpr") if moi else None
    inc, created = await upsert_incident(ctx, iid, body.lat, body.lon, body.trigger_source,
                                         body.chainage_nh, moi, vrn, forward_events=False)
    return {"incident_id": inc["incident_id"], "created": created, "trigger_sources": inc["trigger_sources"]}
