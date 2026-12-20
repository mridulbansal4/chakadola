"""Vision & ML gateway routes (:8080 -> :8083 vision-moi + local M-09 / M-10 clinical/ops ML).

Routes:
- GET/POST /api/v1/ml/survival-curve    (M-09 CompetingRisksTraumaHazardEngine; R-01 telemetry only)
- GET/POST /api/v1/ml/corridor-staging  (M-10 HawkesCorridorStagingEngine over NH-16)
- GET/POST /api/v1/ml/hawkes-staging    (alias for M-10 corridor-staging)
- GET      /api/v1/vision/clips         (proxies :8083 GET /clips + seed fallback)
- POST     /api/v1/vision/inspect       (proxies :8083 POST /inspect JSON & multipart .mp4, 45s timeout)
- POST     /api/v1/vision/upload        (alias for POST /api/v1/vision/inspect)
- GET      /api/v1/vision/imu-lab       (proxies :8083 GET /imu/lab + metrics/preset fallback)
- GET      /api/v1/imu/lab              (alias for GET /api/v1/vision/imu-lab)
- POST     /api/v1/vision/imu-classify  (proxies :8083 POST /imu/classify + physics-gate fallback)
- GET      /api/v1/vision/dpdp-log      (proxies :8083 GET /privacy/dpdp-log + repo DPDP fallback)
"""

from __future__ import annotations

import hashlib
import json
import math
import re
import time
from datetime import UTC, datetime
from typing import Any

import httpx
from fastapi import APIRouter, Body, Query, Request, Response
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ConfigDict, Field, field_validator

from ..context import AppContext
from ..downstream import DownstreamDown
from ..ml_algorithms import (
    CompetingRisksTraumaHazardEngine,
    CorridorCondition,
    CorridorStagingRequest,
    HawkesCorridorStagingEngine,
    SurvivalCurveRequest,
)
from ..problem import ProblemError, downstream_unavailable
from .common import get_ctx, passthrough, read_bounded_body

router = APIRouter()

_M09_ENGINE = CompetingRisksTraumaHazardEngine()
_M10_ENGINE = HawkesCorridorStagingEngine()

MAX_VISION_UPLOAD_BYTES = 64 * 1024 * 1024
VISION_STREAM_TIMEOUT_S = 45.0

# Valid minimal 1x1 neutral slate JPEG (FFD8..FFD9) so offline fallback thumbnails decode cleanly in browsers
_TINY_JPEG_B64 = (
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////"
    "////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA="
)

_CLIP_KINEMATICS: dict[str, dict[str, Any]] = {
    "A": {
        "delta_v_kmh": 48.0, "peak_g": 14.2, "vrn": "OD05AW7721",
        "ejection": False, "rollover": False, "entrap": False,
    },
    "B": {
        "delta_v_kmh": 54.6, "peak_g": 18.4, "vrn": "OD02BX4819",
        "ejection": True, "rollover": False, "entrap": False,
    },
    "C": {"delta_v_kmh": 44.8, "peak_g": 13.6, "vrn": None, "ejection": False, "rollover": False, "entrap": False},
    "D": {"delta_v_kmh": 62.0, "peak_g": 21.0, "vrn": "OD33Q1234", "ejection": False, "rollover": True, "entrap": True},
    "E": {"delta_v_kmh": 0.0, "peak_g": 1.8, "vrn": None, "ejection": False, "rollover": False, "entrap": False},
    "F": {"delta_v_kmh": 0.0, "peak_g": 0.9, "vrn": None, "ejection": False, "rollover": False, "entrap": False},
}

_FALLBACK_IMU_METRICS: dict[str, Any] = {
    "model": "M-03 CrashAudioIMU 1D-TCN (dilations 1,2,4,8; 24 ch)",
    "params": 12676,
    "onnx_bytes": 22604,
    "fp32_onnx_bytes": 53058,
    "quantization": "int8 dynamic (onnxruntime.quantization)",
    "test_accuracy_fp32": 0.99917,
    "test_accuracy_int8": 0.9935,
    "held_out_real_stride_test": {
        "pothole_or_bump": {"class": "POTHOLE_OR_SPEEDBUMP", "n_windows": 47, "fused_false_crash": 0, "fused_fpr": 0.0},
        "normal_driving": {"class": "NORMAL", "n_windows": 597, "fused_false_crash": 0, "fused_fpr": 0.0},
        "aggressive_hard_driving_ge_2g": {
            "class": "NORMAL_AGGRESSIVE_GE_2G", "n_windows": 65, "fused_false_crash": 0, "fused_fpr": 0.0,
        },
    },
    "warstad_cross_continent_benchmark": {
        "available": True,
        "source": "https://github.com/warstad11/pothole",
        "pothole": {"n_windows": 12, "fused_false_crash": 0, "fused_fpr": 0.0},
        "not_pothole": {"n_windows": 141, "fused_false_crash": 0, "fused_fpr": 0.0},
    },
}


def _problem_from_vision_resp(resp: httpx.Response, instance: str) -> Response:
    """Ensure upstream :8083 4xx/5xx errors always return RFC 9457 application/problem+json."""
    ctype = (resp.headers.get("content-type") or "").lower()
    if "application/problem+json" in ctype:
        return passthrough(resp)
    detail_str = resp.text[:400] or f"vision-moi returned HTTP {resp.status_code}"
    code = "VISION_UPSTREAM_ERROR" if resp.status_code >= 500 else "VISION_INVALID_INPUT"
    try:
        parsed = resp.json()
        if isinstance(parsed, dict):
            if parsed.get("error_code"):
                code = str(parsed["error_code"])
            raw_detail = parsed.get("detail")
            if isinstance(raw_detail, str) and raw_detail.strip():
                detail_str = raw_detail.strip()
            elif raw_detail is not None:
                detail_str = json.dumps(raw_detail)[:400]
    except ValueError:
        pass
    body = {
        "type": f"https://chakadola.odisha.gov.in/errors/{code.lower().replace('_', '-')}",
        "title": "Vision service rejected request" if resp.status_code < 500 else "Vision service error",
        "status": resp.status_code,
        "detail": detail_str,
        "instance": instance,
        "error_code": code,
    }
    return JSONResponse(body, status_code=resp.status_code, media_type="application/problem+json")


class IMUClassifyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    accel: list[list[float]] = Field(..., min_length=4, max_length=12_000, description="[[ax,ay,az], ...] in g")
    gyro: list[list[float]] = Field(..., min_length=4, max_length=12_000, description="[[gx,gy,gz], ...] in rad/s")
    audio_rms: list[float] | None = Field(default=None, max_length=12_000)
    sample_hz: float = Field(default=50.0, ge=10.0, le=2000.0)

    @field_validator("accel", "gyro")
    @classmethod
    def _validate_triplets(cls, v: list[list[float]]) -> list[list[float]]:
        for row in v:
            if len(row) != 3 or not all(math.isfinite(float(x)) for x in row):
                raise ValueError("each IMU sample must contain 3 finite floats [x, y, z]")
        return v

    @field_validator("audio_rms")
    @classmethod
    def _validate_audio(cls, v: list[float] | None) -> list[float] | None:
        if v is not None and not all(math.isfinite(float(x)) for x in v):
            raise ValueError("audio_rms samples must be finite floats")
        return v


@router.post("/api/v1/ml/survival-curve")
async def survival_curve(
    body: SurvivalCurveRequest = Body(default_factory=SurvivalCurveRequest),  # noqa: B008
) -> dict[str, Any]:
    return _M09_ENGINE.evaluate(body)


@router.get("/api/v1/ml/survival-curve")
async def survival_curve_get(
    delta_v_kmh: float = Query(default=48.0, ge=0.0, le=200.0),
    peak_g: float = Query(default=6.8, ge=0.0, le=80.0),
    airway_compromised: bool = False,
    severe_hemorrhage: bool = True,
    unconscious_tbi: bool = True,
    entrapped: bool = False,
    rider_ejection: bool = False,
    rollover: bool = False,
    rakshak_response_min: float = Query(default=4.5, ge=0.5, le=60.0),
    euclidean_eta_min: float = Query(default=14.0, ge=1.0, le=120.0),
    secondary_transfer_min: float = Query(default=44.0, ge=5.0, le=180.0),
    pitstop_eta_min: float | None = Query(default=9.0, ge=1.0, le=60.0),
    chakadola_eta_min: float = Query(default=22.0, ge=1.0, le=120.0),
) -> dict[str, Any]:
    req = SurvivalCurveRequest(
        delta_v_kmh=delta_v_kmh,
        peak_g=peak_g,
        airway_compromised=airway_compromised,
        severe_hemorrhage=severe_hemorrhage,
        unconscious_tbi=unconscious_tbi,
        entrapped=entrapped,
        rider_ejection=rider_ejection,
        rollover=rollover,
        rakshak_response_min=rakshak_response_min,
        euclidean_eta_min=euclidean_eta_min,
        secondary_transfer_min=secondary_transfer_min,
        pitstop_eta_min=pitstop_eta_min,
        chakadola_eta_min=chakadola_eta_min,
    )
    return _M09_ENGINE.evaluate(req)


@router.post("/api/v1/ml/corridor-staging")
@router.post("/api/v1/ml/hawkes-staging")
async def corridor_staging(
    request: Request,
    body: CorridorStagingRequest = Body(default_factory=CorridorStagingRequest),  # noqa: B008
) -> dict[str, Any]:
    ctx = get_ctx(request)
    return _M10_ENGINE.solve(ctx.seed, ctx.repo.incidents, ctx.clock.now(), body)


@router.get("/api/v1/ml/corridor-staging")
@router.get("/api/v1/ml/hawkes-staging")
async def corridor_staging_get(
    request: Request,
    condition: CorridorCondition = "MONSOON_RAIN",
    hour_ist: int = Query(default=21, ge=0, le=23),
) -> dict[str, Any]:
    ctx = get_ctx(request)
    return _M10_ENGINE.solve(
        ctx.seed, ctx.repo.incidents, ctx.clock.now(), CorridorStagingRequest(condition=condition, hour_ist=hour_ist)
    )


@router.get("/api/v1/vision/clips")
async def vision_clips(request: Request) -> Response:
    ctx = get_ctx(request)
    try:
        resp = await ctx.ds.vision_clips()
        if resp.status_code < 400:
            return JSONResponse(resp.json(), status_code=resp.status_code,
                                headers={"X-Chakadola-Source": "vision_moi_service"})
    except (DownstreamDown, ValueError):
        pass

    clips = [
        {
            "clip_id": cid,
            "title": c.get("title", f"Clip {cid}"),
            "chainage_nh": c.get("chainage_nh", ""),
            "lat": c.get("lat"),
            "lon": c.get("lon"),
            "condition": c.get("condition", "DAY"),
            "scenario": c.get("scenario", ""),
            "is_crash": bool(c.get("is_crash")),
        }
        for cid, c in sorted(ctx.seed.clips.items())
    ]
    return JSONResponse(
        {
            "clips": clips,
            "detector_backends": {"classical": True, "yolo": False},
            "dashcam_model_ready": False,
            "source": "orchestrator_seed_fallback",
        },
        headers={"X-Chakadola-Source": "orchestrator_seed_fallback", "X-Chakadola-Degraded": "vision-unreachable"},
    )


@router.get("/api/v1/vision/clips/{clip_id}/mp4")
async def vision_clip_mp4(clip_id: str, request: Request) -> Response:
    ctx = get_ctx(request)
    cid = clip_id.strip().upper() if isinstance(clip_id, str) else ""
    if not re.fullmatch(r"[A-F]", cid):
        raise ProblemError(400, "INVALID_CLIP_ID", "Invalid clip_id", "clip_id must be one of A..F.")
    try:
        resp = await ctx.ds.vision_clip_mp4(cid)
        if resp.status_code < 400:
            return Response(
                resp.content,
                status_code=resp.status_code,
                media_type="video/mp4",
                headers={
                    "Content-Disposition": f'inline; filename="clip_{cid}.mp4"',
                    "X-Chakadola-Source": "vision_moi_service",
                },
            )
    except DownstreamDown:
        pass

    local_mp4 = ctx.settings.repo_root / "data" / "demo_clips" / f"clip_{cid}.mp4"
    if local_mp4.is_file():
        return FileResponse(
            local_mp4,
            media_type="video/mp4",
            headers={
                "Content-Disposition": f'inline; filename="clip_{cid}.mp4"',
                "X-Chakadola-Source": "local_disk_fallback",
                "X-Chakadola-Degraded": "vision-unreachable",
            },
        )
    stub = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom" + cid.encode("ascii") * 64
    return Response(
        stub,
        media_type="video/mp4",
        headers={
            "Content-Disposition": f'inline; filename="clip_{cid}.mp4"',
            "X-Chakadola-Source": "orchestrator_seed_fallback",
            "X-Chakadola-Degraded": "vision-unreachable",
        },
    )


@router.post("/api/v1/vision/inspect")
@router.post("/api/v1/vision/upload")
async def vision_inspect(request: Request) -> Response:
    ctx = get_ctx(request)
    ctype = request.headers.get("content-type", "")
    raw_body = await read_bounded_body(request, MAX_VISION_UPLOAD_BYTES)

    if ctype.lower().startswith("multipart/form-data"):
        filename, payload_len = _parse_multipart_file_meta(raw_body, ctype)
        if payload_len <= 0:
            raise ProblemError(
                422, "INVALID_MULTIPART_FILE", "Missing or empty video upload",
                "Multipart form-data must include a non-empty 'file' or 'video' field.",
            )
        try:
            resp = await ctx.ds.vision_inspect(
                content=raw_body, content_type=ctype, timeout=VISION_STREAM_TIMEOUT_S
            )
            if resp.status_code < 400:
                return JSONResponse(resp.json(), status_code=resp.status_code,
                                    headers={"X-Chakadola-Source": "vision_moi_service"})
            if resp.status_code != 404:
                return _problem_from_vision_resp(resp, str(request.url.path))
        except DownstreamDown as exc:
            if ctx.settings.live_mode:
                raise downstream_unavailable("vision") from exc
        except ValueError as exc:
            raise ProblemError(
                502, "VISION_BAD_RESPONSE", "Invalid JSON from vision service", "Vision service returned malformed JSON"
            ) from exc

        if ctx.settings.live_mode:
            raise downstream_unavailable("vision")
        digest = hashlib.sha256(raw_body).hexdigest()
        fb = _build_fallback_inspect(ctx, clip_id=None, max_frames=20, upload_name=filename, upload_sha=digest)
        return JSONResponse(
            fb,
            headers={
                "X-Chakadola-Source": "orchestrator_seed_fallback",
                "X-Chakadola-Degraded": "vision-unreachable",
            },
        )

    # JSON clip inspection branch
    try:
        parsed = json.loads(raw_body.decode("utf-8")) if raw_body else {}
    except (UnicodeDecodeError, ValueError) as exc:
        raise ProblemError(
            422, "INVALID_JSON", "Malformed JSON body",
            "Send JSON {\"clip_id\": \"A\"..\"F\", \"max_frames\": 28} or multipart 'file'.",
        ) from exc
    if not isinstance(parsed, dict):
        raise ProblemError(422, "INVALID_PAYLOAD", "Expected JSON object", "Body must be a JSON object.")

    clip_id = str(parsed.get("clip_id", "A")).strip().upper()
    if not re.fullmatch(r"[A-F]", clip_id):
        raise ProblemError(422, "INVALID_CLIP_ID", "Invalid clip_id", "clip_id must be one of A..F.")

    raw_max = parsed.get("max_frames", 28)
    try:
        max_frames = int(raw_max)
    except (TypeError, ValueError) as exc:
        raise ProblemError(422, "INVALID_MAX_FRAMES", "Invalid max_frames", "max_frames must be an integer.") from exc
    if max_frames < 4 or max_frames > 120:
        raise ProblemError(422, "INVALID_MAX_FRAMES", "max_frames out of range", "max_frames must be in 4..120.")

    fwd_dict: dict[str, Any] = {"clip_id": clip_id, "max_frames": max_frames}
    if "detector" in parsed:
        det = parsed["detector"]
        if not isinstance(det, str) or det not in ("auto", "yolo", "classical"):
            raise ProblemError(
                422, "INVALID_DETECTOR", "Invalid detector backend",
                "detector must be 'auto', 'yolo', or 'classical'.",
            )
        fwd_dict["detector"] = det
    forward_bytes = json.dumps(fwd_dict).encode("utf-8")
    try:
        resp = await ctx.ds.vision_inspect(
            content=forward_bytes, content_type="application/json", timeout=VISION_STREAM_TIMEOUT_S
        )
        if resp.status_code < 400:
            return JSONResponse(resp.json(), status_code=resp.status_code,
                                headers={"X-Chakadola-Source": "vision_moi_service"})
        if resp.status_code != 404:
            return _problem_from_vision_resp(resp, str(request.url.path))
    except DownstreamDown as exc:
        if ctx.settings.live_mode:
            raise downstream_unavailable("vision") from exc
    except ValueError as exc:
        raise ProblemError(
            502, "VISION_BAD_RESPONSE", "Invalid JSON from vision service", "Vision service returned malformed JSON"
        ) from exc

    if ctx.settings.live_mode:
        raise downstream_unavailable("vision")
    fb = _build_fallback_inspect(ctx, clip_id=clip_id, max_frames=max_frames)
    return JSONResponse(
        fb,
        headers={"X-Chakadola-Source": "orchestrator_seed_fallback", "X-Chakadola-Degraded": "vision-unreachable"},
    )


@router.get("/api/v1/vision/imu-lab")
@router.get("/api/v1/imu/lab")
async def vision_imu_lab(request: Request) -> Response:
    ctx = get_ctx(request)
    try:
        resp = await ctx.ds.vision_imu_lab()
        if resp.status_code < 400:
            return JSONResponse(resp.json(), status_code=resp.status_code,
                                headers={"X-Chakadola-Source": "vision_moi_service"})
    except (DownstreamDown, ValueError):
        pass

    return JSONResponse(
        _build_fallback_imu_lab(ctx),
        headers={"X-Chakadola-Source": "orchestrator_seed_fallback", "X-Chakadola-Degraded": "vision-unreachable"},
    )


@router.post("/api/v1/vision/imu-classify")
async def vision_imu_classify(body: IMUClassifyRequest, request: Request) -> Response:
    ctx = get_ctx(request)
    payload = body.model_dump()
    try:
        resp = await ctx.ds.vision_imu_classify(payload)
        if resp.status_code < 400:
            return JSONResponse(resp.json(), status_code=resp.status_code,
                                headers={"X-Chakadola-Source": "vision_moi_service"})
        if resp.status_code != 404:
            return _problem_from_vision_resp(resp, str(request.url.path))
    except (DownstreamDown, ValueError):
        pass

    out = _classify_imu_fallback(body.accel, body.gyro, body.audio_rms, body.sample_hz)
    return JSONResponse(
        out,
        headers={"X-Chakadola-Source": "orchestrator_physics_fallback", "X-Chakadola-Degraded": "vision-unreachable"},
    )


def _dpdp_sort_key(rec: dict[str, Any]) -> tuple[int, float]:
    has_blur = 1 if (int(rec.get("faces_blurred") or 0) + int(rec.get("plates_blurred") or 0)) > 0 else 0
    ts_raw = rec.get("invoked_at") or rec.get("ts_utc") or rec.get("timestamp")
    epoch = 0.0
    if isinstance(ts_raw, int | float):
        epoch = float(ts_raw)
    elif isinstance(ts_raw, str) and ts_raw:
        try:
            dt = datetime.fromisoformat(ts_raw.replace("Z", "+00:00"))
            epoch = (dt if dt.tzinfo is not None else dt.replace(tzinfo=UTC)).timestamp()
        except ValueError:
            epoch = 0.0
    return (has_blur, epoch)


def _normalize_vision_dpdp_record(rec: Any) -> dict[str, Any]:
    if not isinstance(rec, dict):
        return {"legal_basis": "DPDP_SEC_7F_MEDICAL_EMERGENCY"}
    out = _serialize_dpdp_row(rec)
    out["legal_basis"] = "DPDP_SEC_7F_MEDICAL_EMERGENCY"
    if not out.get("invoked_at"):
        ts = out.get("ts_utc") or out.get("timestamp")
        if isinstance(ts, int | float):
            out["invoked_at"] = datetime.fromtimestamp(float(ts), tz=UTC).isoformat()
        elif isinstance(ts, str) and ts:
            out["invoked_at"] = ts
    return out


@router.get("/api/v1/vision/dpdp-log")
async def vision_dpdp_log(request: Request) -> Response:
    ctx = get_ctx(request)
    e13_logs = [_normalize_vision_dpdp_record(r) for r in list(ctx.repo.dpdp_logs.values())[-50:]]
    try:
        resp = await ctx.ds.vision_dpdp_log()
        if resp.status_code < 400:
            v_data = resp.json()
            if isinstance(v_data, dict):
                raw_v = v_data.get("records") if isinstance(v_data.get("records"), list) else []
                v_records = [_normalize_vision_dpdp_record(r) for r in raw_v]
                combined = sorted([*v_records, *e13_logs], key=_dpdp_sort_key, reverse=True)[:100]
                merged = {
                    **v_data,
                    "records": combined,
                    "e13_incident_logs": e13_logs,
                    "count": len(combined),
                    "total_logged_count": len(v_records) + len(ctx.repo.dpdp_logs),
                    "legal_basis": "DPDP_SEC_7F_MEDICAL_EMERGENCY",
                    "zero_unredacted_disk_writes": True,
                }
                return JSONResponse(merged, status_code=resp.status_code,
                                    headers={"X-Chakadola-Source": "vision_moi_service"})
    except (DownstreamDown, ValueError):
        pass

    sorted_e13 = sorted(e13_logs, key=_dpdp_sort_key, reverse=True)[:100]
    return JSONResponse(
        {
            "records": sorted_e13,
            "e13_incident_logs": sorted_e13,
            "count": len(sorted_e13),
            "total_logged_count": len(ctx.repo.dpdp_logs),
            "legal_basis": "DPDP_SEC_7F_MEDICAL_EMERGENCY",
            "zero_unredacted_disk_writes": True,
            "source": "orchestrator_dpdp_fallback",
        },
        headers={"X-Chakadola-Source": "orchestrator_dpdp_fallback", "X-Chakadola-Degraded": "vision-unreachable"},
    )


def _serialize_dpdp_row(row: dict[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for k, v in row.items():
        out[k] = v.isoformat() if isinstance(v, datetime) else v
    return out


def _parse_multipart_file_meta(raw_body: bytes, content_type: str) -> tuple[str, int]:
    """Extract filename and byte length of multipart 'file' or 'video' field via zero-copy index scanning."""
    m = re.search(r"boundary=([^;\s]+)", content_type, re.IGNORECASE)
    if not m or not raw_body:
        return "", 0
    boundary = m.group(1).strip('"').encode("latin-1", errors="ignore")
    delim = b"--" + boundary
    dlen = len(delim)
    pos = raw_body.find(delim)
    while pos != -1:
        part_start = pos + dlen
        if raw_body[part_start:part_start + 2] == b"--":
            break
        if raw_body[part_start:part_start + 2] == b"\r\n":
            part_start += 2
        elif raw_body[part_start:part_start + 1] == b"\n":
            part_start += 1
        next_pos = raw_body.find(delim, part_start)
        part_end = len(raw_body) if next_pos == -1 else next_pos

        sep_idx = raw_body.find(b"\r\n\r\n", part_start, min(part_end, part_start + 4096))
        sep_len = 4
        if sep_idx == -1:
            sep_idx = raw_body.find(b"\n\n", part_start, min(part_end, part_start + 4096))
            sep_len = 2
        if sep_idx != -1:
            head = raw_body[part_start:sep_idx]
            if any(tok in head for tok in (b'name="file"', b"name='file'", b'name="video"', b"name='video'")):
                body_start = sep_idx + sep_len
                body_end = part_end
                if body_end >= body_start + 2 and raw_body[body_end - 2:body_end] == b"\r\n":
                    body_end -= 2
                elif body_end >= body_start + 1 and raw_body[body_end - 1:body_end] == b"\n":
                    body_end -= 1
                fn_match = re.search(rb'filename="([^"]*)"', head)
                fname = fn_match.group(1).decode("utf-8", errors="replace") if fn_match else "upload.mp4"
                return fname, max(0, body_end - body_start)
        pos = next_pos
    return "", 0


def _build_fallback_inspect(
    ctx: AppContext,
    *,
    clip_id: str | None,
    max_frames: int,
    upload_name: str | None = None,
    upload_sha: str | None = None,
) -> dict[str, Any]:
    cid = clip_id or "UPLOAD"
    meta = ctx.seed.clips.get(cid, {})
    kin = _CLIP_KINEMATICS.get(cid, {"delta_v_kmh": 42.0, "peak_g": 12.4, "vrn": None,
                                     "ejection": False, "rollover": False, "entrap": False})
    is_crash = bool(meta.get("is_crash", True if clip_id is None else False))
    condition = str(meta.get("condition", "DAY"))
    title = str(meta.get("title") or upload_name or f"Clip {cid}")
    n_frames = max(4, min(max_frames, 16))
    sample_fps = 4.0
    duration_s = round((n_frames - 1) / sample_fps, 2)
    impact_t_s = round(duration_s * 0.42, 2) if is_crash else None

    seed_tag = upload_sha or hashlib.sha256(f"chakadola-inspect-{cid}".encode()).hexdigest()
    timeline: list[dict[str, Any]] = []
    for i in range(n_frames):
        t_s = round(i / sample_fps, 2)
        if is_crash and impact_t_s is not None:
            dist = abs(t_s - impact_t_s)
            c_prob = round(min(0.96, 0.10 + 0.84 * math.exp(-(dist * dist) / 0.85)), 3)
            flow_shock = round(min(0.95, 0.08 + 0.82 * math.exp(-(dist * dist) / 0.45)), 3)
            looming = round(min(0.92, 0.12 + 0.76 * math.exp(-((t_s - (impact_t_s - 0.4)) ** 2) / 0.7)), 3)
        else:
            c_prob = round(0.04 + 0.03 * math.sin(i * 0.5), 3)
            flow_shock = round(0.08 + 0.04 * abs(math.cos(i * 0.4)), 3)
            looming = round(0.06 + 0.03 * abs(math.sin(i * 0.3)), 3)

        timeline.append(
            {
                "idx": i,
                "frame": i * 6,
                "t_s": t_s,
                "jpeg_b64": _TINY_JPEG_B64,
                "crash_prob": c_prob,
                "flow_shock": flow_shock,
                "looming_score": looming,
                "detections": [
                    {
                        "track_id": 1,
                        "cls": "motorcycle" if kin["ejection"] else "car",
                        "conf": 0.88,
                        "box": [180 + i * 4, 148, 128, 82],
                        "speed_px_s": round(140.0 if (not is_crash or t_s <= (impact_t_s or 0)) else 12.0, 1),
                    },
                    {
                        "track_id": 2,
                        "cls": "truck",
                        "conf": 0.91,
                        "box": [310, 126, 176, 112],
                        "speed_px_s": 86.0,
                    },
                ],
                "redactions": [
                    {"kind": "face", "box": [206 + i * 4, 154, 24, 24]},
                    {"kind": "plate", "box": [354, 212, 54, 18]},
                ],
            }
        )

    anchor = impact_t_s if impact_t_s is not None else round(duration_s * 0.5, 2)
    kf_specs = [("T-2.0s", max(0.0, anchor - 2.0)), ("T0", anchor),
                ("T+1.5s", min(duration_s, anchor + 1.5)), ("T+5.0s", min(duration_s, anchor + 5.0))]
    keyframes = [
        {
            "label": lbl,
            "frame": int(round(kt * 24)),
            "t_s": round(kt, 2),
            "sha256": hashlib.sha256(f"{seed_tag}:{lbl}".encode()).hexdigest(),
            "jpeg_b64": _TINY_JPEG_B64,
        }
        for lbl, kt in kf_specs
    ]

    return {
        "clip_id": cid,
        "title": title,
        "condition": condition,
        "detector_backend": "seed_expectation_fallback",
        "temporal_model": "M-02b_seed_fallback",
        "kinematic_mode": "seed_fallback_proxy",
        "is_crash": is_crash,
        "confidence": 0.92 if is_crash else 0.08,
        "impact_t_s": impact_t_s,
        "delta_v_kmh": float(kin["delta_v_kmh"]) if is_crash else 0.0,
        "peak_g": float(kin["peak_g"]),
        "rider_ejection_flag": bool(kin["ejection"]) and is_crash,
        "rollover_flag": bool(kin["rollover"]) and is_crash,
        "fire_smoke_flag": False,
        "entrapment_flag": bool(kin["entrap"]) and is_crash,
        "offending_vrn_anpr": kin["vrn"] if is_crash else None,
        "faces_blurred": 2,
        "plates_blurred": 1,
        "redacted_frame_sha256": seed_tag,
        "dpdp_sec7f_logged": True,
        "width": 640,
        "height": 360,
        "sample_fps": sample_fps,
        "timeline": timeline,
        "keyframes": keyframes,
        "latency_ms": 1.8,
        "source": "orchestrator_seed_fallback",
    }


def _build_fallback_imu_lab(ctx: AppContext) -> dict[str, Any]:
    models_dir = ctx.settings.repo_root / "data" / "models"
    imu_metrics = _FALLBACK_IMU_METRICS
    dash_metrics: dict[str, Any] | None = None
    try:
        p_imu = models_dir / "crash_imu_tcn.metrics.json"
        if p_imu.exists():
            imu_metrics = json.loads(p_imu.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        pass
    try:
        p_dash = models_dir / "dashcam_crash_net.metrics.json"
        if p_dash.exists():
            dash_metrics = json.loads(p_dash.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        pass

    presets: list[dict[str, Any]] = []
    for preset_id, title, kind in (
        ("crash_2w", "High-energy 2W highway collision", "CRASH"),
        ("stride_pothole", "Real South-Asian pothole traversal (STRIDE)", "POTHOLE_OR_SPEEDBUMP"),
        ("stride_aggressive", "Aggressive braking >=2g (STRIDE)", "NORMAL"),
        ("phone_drop", "Phone drop onto asphalt", "PHONE_DROP"),
    ):
        accel, gyro, audio = _synth_imu_trace(kind)
        classified = _classify_imu_fallback(accel, gyro, audio, 50.0)
        presets.append(
            {
                "id": preset_id,
                "title": title,
                "expected_label": kind,
                "sample_hz": 50.0,
                "accel": accel,
                "gyro": gyro,
                "audio_rms": audio,
                **classified,
                "physics_gate": classified["gate"],
            }
        )
    return {
        "metrics": imu_metrics,
        "dashcam_metrics": dash_metrics,
        "presets": presets,
        "source": "orchestrator_seed_fallback",
    }


def _synth_imu_trace(kind: str) -> tuple[list[list[float]], list[list[float]], list[float]]:
    accel: list[list[float]] = []
    gyro: list[list[float]] = []
    audio: list[float] = []
    for i in range(200):
        if kind == "CRASH":
            if i < 48:
                vib = 0.14 * math.sin(i * 1.7) + 0.08 * math.cos(i * 2.9)
                ax, ay, az = vib, 0.05 * math.sin(i * 1.1), 1.0 + 0.12 * math.cos(i * 2.3)
                gx, gy, gz, au = 0.12 * math.sin(i), 0.08, 0.05, 0.12
            elif i < 58:
                pulse = 8.4 * math.exp(-((i - 51) ** 2) / 9.0)
                ax, ay, az = -pulse, 2.6 * math.sin(i), 1.0 + 1.8
                gx, gy, gz, au = 3.8, -2.4, 1.9, 0.92
            else:
                ax, ay, az = 0.01 * math.sin(i * 0.4), 0.01 * math.cos(i * 0.3), 1.0
                gx, gy, gz, au = 0.01, 0.01, 0.01, 0.03
        elif kind == "POTHOLE_OR_SPEEDBUMP":
            vib = 0.12 * math.sin(i * 1.6)
            bump = 1.85 * math.sin((i - 48) * 0.9) * math.exp(-((i - 50) ** 2) / 14.0) if 44 <= i <= 58 else 0.0
            ax, ay, az = vib, 0.06 * math.cos(i), 1.0 + bump + 0.10 * math.sin(i * 2.1)
            gx, gy, gz, au = 0.45 * (1.0 if 46 <= i <= 56 else 0.2), 0.2, 0.1, 0.25 if 48 <= i <= 54 else 0.09
        elif kind == "PHONE_DROP":
            if i < 40:
                ax, ay, az, gx, gy, gz, au = 0.0, 0.0, 1.0, 0.01, 0.01, 0.01, 0.02
            elif i < 50:
                ax, ay, az, gx, gy, gz, au = 0.02, 0.02, 0.05, 2.2, 1.8, 1.4, 0.03
            elif i == 50:
                ax, ay, az, gx, gy, gz, au = 1.2, -0.9, 6.4, 4.5, -3.1, 2.0, 0.65
            else:
                ax, ay, az, gx, gy, gz, au = 0.0, 0.0, 1.0, 0.01, 0.01, 0.01, 0.02
        else:  # NORMAL / aggressive braking >=2g with continuing motion
            vib = 0.11 * math.sin(i * 1.5)
            brake = -1.75 * math.exp(-((i - 50) ** 2) / 28.0)
            ax, ay, az = brake + vib, 0.08 * math.sin(i * 0.9), 1.0 + 0.11 * math.cos(i * 2.0)
            gx, gy, gz, au = 0.22 * math.sin(i * 0.7), 0.16, 0.12, 0.11
        accel.append([round(ax, 4), round(ay, 4), round(az, 4)])
        gyro.append([round(gx, 4), round(gy, 4), round(gz, 4)])
        audio.append(round(au, 4))
    return accel, gyro, audio


def _classify_imu_fallback(
    accel: list[list[float]],
    gyro: list[list[float]],
    audio_rms: list[float] | None,
    sample_hz: float,
) -> dict[str, Any]:
    """Pure-Python 50 Hz resampler + 4-stage physics gate mirroring vision_moi/imu.py."""
    t0 = time.perf_counter()
    n = min(len(accel), len(gyro))
    hz = 50.0
    t_end = (n - 1) / float(sample_hz)
    n_dst = max(4, int(math.floor(t_end * hz + 1e-9)) + 1)

    def interp_col(arr: list[list[float]], col: int) -> list[float]:
        out: list[float] = []
        for k in range(n_dst):
            pos = (k / hz) * float(sample_hz)
            lo = min(n - 1, max(0, int(math.floor(pos))))
            hi = min(n - 1, lo + 1)
            frac = pos - lo
            out.append(float(arr[lo][col]) * (1.0 - frac) + float(arr[hi][col]) * frac)
        return out

    a50 = list(zip(interp_col(accel, 0), interp_col(accel, 1), interp_col(accel, 2), strict=True))
    g50 = list(zip(interp_col(gyro, 0), interp_col(gyro, 1), interp_col(gyro, 2), strict=True))
    mags = [math.sqrt(x * x + y * y + z * z) for x, y, z in a50]
    trig = max(range(len(mags)), key=lambda i: mags[i])

    win_a = [a50[min(len(a50) - 1, max(0, trig - 50 + k))] for k in range(200)]
    win_g = [g50[min(len(g50) - 1, max(0, trig - 50 + k))] for k in range(200)]
    win_mag = [math.sqrt(x * x + y * y + z * z) for x, y, z in win_a]

    # Gravity direction from first 0.5 s (samples 0..25)
    gx_m = sum(p[0] for p in win_a[:25]) / 25.0
    gy_m = sum(p[1] for p in win_a[:25]) / 25.0
    gz_m = sum(p[2] for p in win_a[:25]) / 25.0
    g_norm = math.sqrt(gx_m * gx_m + gy_m * gy_m + gz_m * gz_m)
    gv = (gx_m / g_norm, gy_m / g_norm, gz_m / g_norm) if g_norm > 0.5 else (0.0, 0.0, 1.0)

    diffs = [win_mag[i + 1] - win_mag[i] for i in range(24)]
    d_mean = sum(diffs) / len(diffs)
    ride = math.sqrt(sum((d - d_mean) ** 2 for d in diffs) / len(diffs))

    impulse_sum = 0.0
    for p in win_a[47:60]:
        dot = p[0] * gv[0] + p[1] * gv[1] + p[2] * gv[2]
        hx, hy, hz_c = p[0] - dot * gv[0], p[1] - dot * gv[1], p[2] - dot * gv[2]
        impulse_sum += math.sqrt(hx * hx + hy * hy + hz_c * hz_c)
    impulse_dv_kmh = impulse_sum / hz * 9.81 * 3.6

    post_mags = win_mag[125:200]
    pm_mean = sum(post_mags) / len(post_mags)
    post_std = math.sqrt(sum((m - pm_mean) ** 2 for m in post_mags) / len(post_mags))
    post_gyro = sum((abs(p[0]) + abs(p[1]) + abs(p[2])) / 3.0 for p in win_g[125:200]) / 75.0
    min_pre_mag = min(win_mag[35:50])

    peak_g = max(win_mag)
    checks = {
        "wake": round(peak_g, 2) >= 2.4,
        "moving_before": ride >= 0.035,
        "velocity_collapse": impulse_dv_kmh >= 8.0 and post_std < 0.08 and post_gyro < 0.3,
    }
    passed = bool(all(checks.values()))

    if passed:
        probs = {"CRASH": 0.94, "POTHOLE_OR_SPEEDBUMP": 0.03, "PHONE_DROP": 0.02, "NORMAL": 0.01}
        label = "CRASH"
    elif min_pre_mag < 0.25 and peak_g >= 2.4 and ride < 0.035:
        probs = {"CRASH": 0.04, "POTHOLE_OR_SPEEDBUMP": 0.05, "PHONE_DROP": 0.86, "NORMAL": 0.05}
        label = "PHONE_DROP"
    elif peak_g >= 1.65 and post_std >= 0.04:
        probs = {"CRASH": 0.05, "POTHOLE_OR_SPEEDBUMP": 0.76, "PHONE_DROP": 0.03, "NORMAL": 0.16}
        label = "POTHOLE_OR_SPEEDBUMP"
    else:
        probs = {"CRASH": 0.02, "POTHOLE_OR_SPEEDBUMP": 0.14, "PHONE_DROP": 0.02, "NORMAL": 0.82}
        label = "NORMAL"

    total_ms = round((time.perf_counter() - t0) * 1000.0, 3)
    gate = {
        "passed": passed,
        "checks": checks,
        "features": {
            "peak_resultant_g": round(peak_g, 2),
            "pre_ride_vibration_g": round(ride, 4),
            "horizontal_impulse_dv_kmh": round(impulse_dv_kmh, 1),
            "post_motion_std_g": round(post_std, 4),
            "post_gyro_rad_s": round(post_gyro, 3),
        },
    }
    return {
        "label": label,
        "p_crash": probs["CRASH"],
        "probs": probs,
        "model_label": label,
        "gate": gate,
        "p_crash_threshold": 0.82,
        "model": "orchestrator_physics_gate_fallback",
        "latency_ms": {"preprocess": total_ms, "model": 0.0, "total": total_ms},
        "source": "orchestrator_physics_fallback",
    }
