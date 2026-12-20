"""API-01 rtsp-moi (orchestrated), API-02/03 (proxied to ingestor), POST /internal/incidents/upsert."""

from __future__ import annotations

import json
import os
import uuid
from typing import Any

from fastapi import APIRouter, Header, Request, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse

from ..incidents import fuse, upsert_incident
from ..merkle_local import merkle_append
from ..models import KinematicMOIEvidenceInput, UpsertIncident
from ..problem import ProblemError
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


def _is_num(val: Any) -> bool:
    return isinstance(val, int | float) and not isinstance(val, bool)


def _decode_chk1_coords(sms_body: Any) -> tuple[float | None, float | None, float | None]:
    if not isinstance(sms_body, str) or not sms_body.strip().startswith("CHK1|"):
        return None, None, None
    parts = sms_body.strip().split("|")
    if len(parts) < 4:
        return None, None, None
    try:
        return float(parts[1]), float(parts[2]), float(parts[3])
    except ValueError:
        return None, None, None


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
                and _is_num(pkt.get("lat")) and _is_num(pkt.get("lon")):
            vrn = pkt.get("vrn") or data.get("vrn")
            src = f"AIS140_{pkt.get('packet_type') or data.get('packet_type') or 'EPB'}"
            moi = {"ais140": {"vrn": vrn, "alert_id": pkt.get("alert_id")}} if vrn else None
            await upsert_incident(
                ctx, str(data["fused_incident_id"]), float(pkt["lat"]), float(pkt["lon"]),
                src, moi=moi, vrn=str(vrn) if vrn else None, forward_events=False,
            )
    return passthrough(resp)


@router.post("/api/v1/ingest/mobile-sos")
async def ingest_mobile_sos(request: Request, idempotency_key: str | None = Header(default=None)) -> Response:
    ctx = get_ctx(request)
    raw = await read_bounded_body(request)
    if (hit := idem_lookup(ctx, "api03", idempotency_key, "mobile-sos", raw)) is not None:
        return hit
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
    if not isinstance(req, dict):
        req = {}
    if isinstance(data, dict):
        if data.get("initial_atls_opus_prompt_id") not in ctx.catalog.ids:  # R-01 boundary enforcement
            data["initial_atls_opus_prompt_id"] = "ATLS_START_SCENE_SAFETY"
        if data.get("incident_id"):
            channel = data.get("transport_channel") or req.get("transport_channel")
            if channel == "GSM_2G_SMS" or (not channel and req.get("sms_body")):
                src = "GSM_2G_SMS"
            elif channel == "BLE_LORA_RELAY":
                src = "BLE_LORA_RELAY"
            elif data.get("transport_channel") == "HTTPS_PWA":
                src = "MOBILE_PWA_IMU"
            else:
                resp_srcs = data.get("trigger_sources")
                src = (
                    str(resp_srcs[-1])
                    if isinstance(resp_srcs, list) and resp_srcs
                    else "MOBILE_SOS"
                )
            sms_lat, sms_lon, sms_g = _decode_chk1_coords(req.get("sms_body"))
            lat = data.get("lat") if _is_num(data.get("lat")) else (
                req.get("lat") if _is_num(req.get("lat")) else sms_lat
            )
            lon = data.get("lon") if _is_num(data.get("lon")) else (
                req.get("lon") if _is_num(req.get("lon")) else sms_lon
            )
            peak_g = data.get("peak_g") if _is_num(data.get("peak_g")) else (
                req.get("peak_g") if _is_num(req.get("peak_g")) else sms_g
            )
            if _is_num(lat) and _is_num(lon):
                await upsert_incident(
                    ctx, str(data["incident_id"]), float(lat), float(lon), src,
                    moi={"peak_g": float(peak_g)} if _is_num(peak_g) else None,
                    forward_events=False,
                )
        idem_store(ctx, "api03", idempotency_key, resp.status_code, data, "mobile-sos", raw)
        return passthrough(resp, data)
    return passthrough(resp)


@router.post("/internal/incidents/upsert", include_in_schema=False)
async def internal_upsert(body: UpsertIncident, request: Request) -> dict[str, Any]:
    expected_tok = os.getenv("CHAKADOLA_INTERNAL_TOKEN", "").strip()
    if expected_tok and request.headers.get("x-internal-token", "") != expected_tok:
        raise ProblemError(403, "FORBIDDEN", "Invalid internal token", "Missing or invalid X-Internal-Token header.")
    ctx = get_ctx(request)
    iid = require_uuid(body.incident_id)
    moi = body.moi or None
    ais_meta = (moi or {}).get("ais140") if isinstance(moi, dict) else None
    vrn = (
        (moi or {}).get("offending_vrn_anpr")
        or (ais_meta.get("vrn") if isinstance(ais_meta, dict) else None)
    )
    inc, created = await upsert_incident(ctx, iid, body.lat, body.lon, body.trigger_source,
                                         body.chainage_nh, moi, vrn, forward_events=False)
    return {"incident_id": inc["incident_id"], "created": created, "trigger_sources": inc["trigger_sources"]}
