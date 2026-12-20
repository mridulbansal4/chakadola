"""API-01 rtsp-moi (orchestrated), API-02/03 (proxied to ingestor), POST /internal/incidents/upsert."""

from __future__ import annotations

import hmac
import json
import uuid
from typing import Any

from fastapi import APIRouter, Header, Request, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from ..incidents import fuse, upsert_incident
from ..merkle_local import merkle_append
from ..models import KinematicMOIEvidenceInput, UpsertIncident
from ..problem import ProblemError
from .common import (
    get_ctx,
    idem_lock,
    idem_lookup,
    idem_store,
    passthrough,
    read_bounded_body,
    require_uuid,
    strip_nul,
)

router = APIRouter()
MOI_KEYS = ("delta_v_kmh", "peak_g", "rollover_flag", "ejection_flag", "fire_smoke_flag", "entrapment_flag")


@router.post("/api/v1/ingest/rtsp-moi", status_code=201)
async def ingest_rtsp_moi(request: Request, idempotency_key: str | None = Header(default=None)) -> Response:
    ctx = get_ctx(request)
    raw = await read_bounded_body(request)
    try:
        raw_obj = strip_nul(json.loads(raw or b"{}"))
    except ValueError as exc:
        raise ProblemError(422, "MALFORMED_JSON", "Malformed JSON", "Body is not valid JSON") from exc
    if not isinstance(raw_obj, dict):
        raise ProblemError(422, "INVALID_PAYLOAD", "Expected JSON object", "Body must be a JSON object.")
    try:
        body = KinematicMOIEvidenceInput.model_validate(raw_obj)
    except ValidationError as exc:
        raise ProblemError(
            422, "VALIDATION_FAILED", "Request validation failed", "One or more fields are invalid",
            errors=[{"loc": list(e["loc"]), "msg": e["msg"], "type": e["type"]} for e in exc.errors()],
        ) from exc
    req_payload = body.model_dump()
    async with idem_lock("api01", idempotency_key):
        if (hit := idem_lookup(ctx, "api01", idempotency_key, "rtsp-moi", req_payload)) is not None:
            return hit
        digest_lower = body.sha256_digest.lower()
        for existing_iid, ev_list in ctx.repo.evidence.items():
            prev_inc = ctx.repo.incidents.get(existing_iid) or {}
            for prev_ev in ev_list:
                if prev_ev.get("sha256_digest") != digest_lower:
                    continue
                same_origin = (
                    prev_ev.get("camera_or_sensor_id") == body.camera_or_sensor_id
                    and prev_ev.get("captured_at_utc") == body.captured_at_utc
                    and abs(float(prev_inc.get("lat") or 0.0) - body.lat) < 1e-6
                    and abs(float(prev_inc.get("lon") or 0.0) - body.lon) < 1e-6
                )
                if not same_origin:
                    raise ProblemError(
                        409, "DUPLICATE_EVIDENCE_SHA256", "Duplicate clip SHA-256 digest",
                        f"sha256_digest {digest_lower} is already bound to incident {existing_iid}.",
                    )
        incident_id, fused, fuse_src = await fuse(ctx, body.lat, body.lon, "RTSP_MOI")
        same_inc_ev = next(
            (e for e in ctx.repo.evidence.get(incident_id, []) if e.get("sha256_digest") == digest_lower),
            None,
        )
        if same_inc_ev is not None and incident_id in ctx.repo.incidents:
            inc = ctx.repo.incidents[incident_id]
            out_dup: dict[str, Any] = {
                "incident_id": incident_id, "evidence_id": same_inc_ev["evidence_id"],
                "deduplicated_existing": True, "predicted_iss_tier": inc["predicted_iss_tier"],
                "status": inc["status"], "dpdp_legal_basis": "DPDP_SEC_7F_MEDICAL_EMERGENCY",
                "merkle_leaf_index": 0, "merkle_root_hash": inc["merkle_root_hash"],
                "merkle_source": "deduplicated_evidence", "fusion_source": fuse_src,
                "trigger_sources": inc["trigger_sources"],
            }
            idem_store(ctx, "api01", idempotency_key, 201, out_dup, "rtsp-moi", req_payload)
            return JSONResponse(jsonable_encoder(out_dup), status_code=201)
        moi = {k: getattr(body, k) for k in MOI_KEYS}
        inc, created = await upsert_incident(
            ctx, incident_id, body.lat, body.lon, "RTSP_MOI", body.chainage_nh, moi,
            body.offending_vrn_anpr, ntp_synced=body.ntp_synced,
        )
        evidence_id = str(uuid.uuid4())
        ev = {
            "evidence_id": evidence_id, "incident_id": incident_id, "camera_or_sensor_id": body.camera_or_sensor_id,
            **moi, "offending_vrn_anpr": None, "_vrn": body.offending_vrn_anpr,
            "redacted_clip_gcs_uri": body.redacted_clip_gcs_uri,
            "sha256_digest": digest_lower, "captured_at_utc": body.captured_at_utc,
            "vrn_captured": body.offending_vrn_anpr is not None,
        }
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
async def ingest_ais140(request: Request, idempotency_key: str | None = Header(default=None)) -> Response:
    ctx = get_ctx(request)
    raw = await read_bounded_body(request)
    async with idem_lock("api02", idempotency_key):
        if (hit := idem_lookup(ctx, "api02", idempotency_key, "ais140", raw)) is not None:
            return hit
        headers = {"content-type": "application/json"}
        if idempotency_key:
            headers["Idempotency-Key"] = idempotency_key
        resp = await ctx.ds.strict("ingestor", "POST", "/api/v1/ingest/ais140", content=raw, headers=headers)
        if resp.status_code < 300:
            try:
                data = resp.json()
            except ValueError:
                data = None
            pkt = data.get("packet") if isinstance(data, dict) else None
            fused_id = (
                str(data["fused_incident_id"]) if isinstance(data, dict) and data.get("fused_incident_id") else None
            )
            if fused_id and isinstance(pkt, dict) and _is_num(pkt.get("lat")) and _is_num(pkt.get("lon")):
                vrn = pkt.get("vrn") or data.get("vrn")
                src = f"AIS140_{pkt.get('packet_type') or data.get('packet_type') or 'EPB'}"
                ais_meta = {k: v for k, v in pkt.items() if v is not None}
                if data.get("alert_label"):
                    ais_meta.setdefault("alert_label", data["alert_label"])
                await upsert_incident(
                    ctx, fused_id, float(pkt["lat"]), float(pkt["lon"]),
                    src, moi={"ais140": ais_meta}, vrn=str(vrn) if vrn else None, forward_events=False,
                )
            if isinstance(pkt, dict) and ctx.repo.pg is not None and ctx.repo.pg.ok:
                await ctx.repo.pg.insert_ais140_packet(pkt, fused_id)
            if isinstance(data, dict):
                idem_store(ctx, "api02", idempotency_key, resp.status_code, data, "ais140", raw)
        return passthrough(resp)


@router.post("/api/v1/ingest/mobile-sos")
async def ingest_mobile_sos(request: Request, idempotency_key: str | None = Header(default=None)) -> Response:
    ctx = get_ctx(request)
    raw = await read_bounded_body(request)
    async with idem_lock("api03", idempotency_key):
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
            req = strip_nul(json.loads(raw or b"{}"))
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
                    src = str(resp_srcs[-1]) if isinstance(resp_srcs, list) and resp_srcs else "MOBILE_SOS"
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
                if _is_num(lat) and _is_num(lon) and not (abs(float(lat)) < 1e-4 and abs(float(lon)) < 1e-4):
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
    ctx = get_ctx(request)
    expected_tok = ctx.settings.internal_token
    if expected_tok:
        given_tok = request.headers.get("x-internal-token", "")
        if not hmac.compare_digest(given_tok.encode("utf-8"), expected_tok.encode("utf-8")):
            raise ProblemError(403, "FORBIDDEN", "Invalid internal token", "Missing or invalid X-Internal-Token.")
    elif ctx.settings.dpi_adapter_mode == "production_nic":
        raise ProblemError(403, "FORBIDDEN", "Internal token unconfigured", "CHAKADOLA_INTERNAL_TOKEN required in NIC.")
    iid = require_uuid(body.incident_id)
    moi = strip_nul(body.moi) if body.moi else None
    ais_meta = (moi or {}).get("ais140") if isinstance(moi, dict) else None
    vrn = (
        (moi or {}).get("offending_vrn_anpr")
        or (ais_meta.get("vrn") if isinstance(ais_meta, dict) else None)
    )
    inc, created = await upsert_incident(ctx, iid, body.lat, body.lon, body.trigger_source,
                                         body.chainage_nh, moi, vrn, forward_events=False)
    if isinstance(ais_meta, dict) and ctx.repo.pg is not None and ctx.repo.pg.ok:
        pkt_doc = {"lat": body.lat, "lon": body.lon, **ais_meta}
        await ctx.repo.pg.insert_ais140_packet(pkt_doc, iid)
    return {"incident_id": inc["incident_id"], "created": created, "trigger_sources": inc["trigger_sources"]}
