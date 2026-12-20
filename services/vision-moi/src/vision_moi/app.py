"""CHAKADOLA vision-moi FastAPI service (:8083). Public gateway contract: api/openapi.yaml."""

from __future__ import annotations

import copy
import email.policy
import json
import math
import re
import time
from email.parser import BytesHeaderParser
from functools import lru_cache

import numpy as np
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, field_validator

from . import config, imu
from . import eval as strat_eval
from .anpr import OCR_ENGINE
from .dashcam_flow import dashcam_metrics, dashcam_model_ready
from .detector import make_detector, yolo_available
from .imu_synth import HZ, TRIG, crash, phone_drop, pothole
from .pipeline import analyze, analyze_clip, inspect_clip, inspect_frames
from .privacy import get_dpdp_records
from .video_io import clip_path, decode_bytes

app = FastAPI(
    title="CHAKADOLA vision-moi",
    version="0.2.1",
    description=(
        "M-01 YOLO11n ONNX + M-02b 5-Fold DashcamCrashNet + M-07 PP-OCRv4 ANPR + "
        "F-14 DPDP Sec 7(f) in-RAM redaction + M-03 1D-TCN IMU gate."
    ),
)
MAX_UPLOAD = 64 * 1024 * 1024
MAX_JSON_BODY = 256 * 1024
_HEADER_PARSER = BytesHeaderParser(policy=email.policy.default)


@app.middleware("http")
async def _security_headers(request: Request, call_next) -> Response:
    resp = await call_next(request)
    resp.headers.setdefault("X-Content-Type-Options", "nosniff")
    resp.headers.setdefault("Referrer-Policy", "no-referrer")
    resp.headers.setdefault("X-Frame-Options", "DENY")
    return resp


async def read_bounded_body(request: Request, max_bytes: int) -> bytes:
    """Stream request body in bounded chunks, aborting immediately with 413 if `max_bytes` is exceeded."""
    cl_hdr = request.headers.get("content-length")
    if cl_hdr is not None:
        try:
            if int(cl_hdr) > max_bytes:
                raise HTTPException(413, f"payload exceeds {max_bytes} byte limit")
        except ValueError:
            pass
    buf = bytearray()
    async for chunk in request.stream():
        if len(buf) + len(chunk) > max_bytes:
            raise HTTPException(413, f"payload exceeds {max_bytes} byte limit")
        buf.extend(chunk)
    return bytes(buf)


def parse_multipart_in_ram(raw_body: bytes, content_type: str) -> tuple[bytes | None, str | None, dict[str, str]]:
    """Parse `multipart/form-data` purely in RAM (SEC-05 / DPDP Sec 7(f): zero SpooledTemporaryFile disk spill)."""
    msg = _HEADER_PARSER.parsebytes(f"Content-Type: {content_type}\r\n\r\n".encode("latin-1", errors="ignore"))
    boundary_str = msg.get_param("boundary")
    if not isinstance(boundary_str, str) or not boundary_str or len(boundary_str) > 200:
        raise HTTPException(422, "missing or invalid multipart boundary")

    delim = b"--" + boundary_str.encode("latin-1", errors="ignore")
    parts = raw_body.split(delim)
    file_bytes: bytes | None = None
    filename: str | None = None
    fields: dict[str, str] = {}

    for part in parts[1:]:
        if part.startswith(b"--"):
            break
        if part.startswith(b"\r\n"):
            part = part[2:]
        elif part.startswith(b"\n"):
            part = part[1:]
        if part.endswith(b"\r\n"):
            part = part[:-2]
        elif part.endswith(b"\n"):
            part = part[:-1]
        if not part:
            continue

        sep_idx = part.find(b"\r\n\r\n")
        sep_len = 4
        if sep_idx < 0:
            sep_idx = part.find(b"\n\n")
            sep_len = 2
        if sep_idx < 0:
            continue

        hdr_bytes = part[:sep_idx]
        payload = part[sep_idx + sep_len :]
        hdr = _HEADER_PARSER.parsebytes(hdr_bytes + b"\r\n\r\n")
        if hdr.get_content_disposition() != "form-data":
            continue
        field_name = hdr.get_param("name", header="content-disposition")
        part_filename = hdr.get_param("filename", header="content-disposition")
        if field_name == "file" or (part_filename is not None and file_bytes is None):
            file_bytes = payload
            filename = str(part_filename) if part_filename else None
        elif isinstance(field_name, str) and len(payload) <= 4096:
            fields[field_name] = payload.decode("utf-8", errors="replace").strip()

    return file_bytes, filename, fields


class IMURequest(BaseModel):
    accel: list[list[float]] = Field(
        ..., min_length=4, max_length=12_000, description="[[ax,ay,az], ...] in g (incl. gravity)"
    )
    gyro: list[list[float]] = Field(
        ..., min_length=4, max_length=12_000, description="[[gx,gy,gz], ...] in rad/s"
    )
    audio_rms: list[float] | None = Field(default=None, max_length=12_000)
    sample_hz: float = Field(50.0, ge=10.0, le=2000.0)

    @field_validator("accel", "gyro")
    @classmethod
    def _validate_triplets(cls, rows: list[list[float]]) -> list[list[float]]:
        for row in rows:
            if len(row) != 3:
                raise ValueError("each IMU sample must contain exactly 3 axes [x, y, z]")
            for val in row:
                if not math.isfinite(val):
                    raise ValueError("IMU axis values must be finite numbers (no NaN/Inf)")
        return rows

    @field_validator("audio_rms")
    @classmethod
    def _validate_audio(cls, vals: list[float] | None) -> list[float] | None:
        if vals is None:
            return None
        for val in vals:
            if not math.isfinite(val):
                raise ValueError("audio_rms values must be finite numbers (no NaN/Inf)")
        return vals

    @field_validator("sample_hz")
    @classmethod
    def _validate_hz(cls, val: float) -> float:
        if not math.isfinite(val):
            raise ValueError("sample_hz must be finite")
        return val


@app.get("/health")
def health() -> dict:
    return dict(
        status="ok",
        service="vision-moi",
        port=8083,
        detector_backends=dict(classical=True, yolo=yolo_available()),
        anpr_engine=OCR_ENGINE,
        dashcam_model=dashcam_model_ready(),
        imu_model=config.IMU_MODEL_PATH.exists(),
        demo_clips=sorted(c for c in "ABCDEF" if clip_path(c).exists()),
        stratified_eval_cached=config.STRAT_JSON.exists(),
        synthetic_validation_only=False,
    )


@app.get("/clips")
def list_clips() -> dict:
    manifest = config.clips_manifest()
    seed_map = config.seed_clips()
    active_det = make_detector().name
    clips_out = []
    for entry in manifest.get("clips", []):
        cid = entry.get("clip_id", "")
        seed = seed_map.get(cid, {})
        gt = entry.get("ground_truth", {})
        clips_out.append(
            {
                "clip_id": cid,
                "title": entry.get("title") or seed.get("title") or f"Clip {cid}",
                "condition": entry.get("condition") or seed.get("condition") or "DAY",
                "scenario": entry.get("scenario") or seed.get("scenario"),
                "is_crash": bool(gt.get("is_crash", seed.get("is_crash", False))),
                "source_classification": gt.get("source_classification"),
                "ego": gt.get("ego"),
                "duration_s": entry.get("duration_s", 10.0),
                "fps": entry.get("fps", 15.0),
                "resolution": entry.get("resolution", [640, 360]),
                "bytes": entry.get("bytes"),
                "sha256": entry.get("sha256"),
                "source_dataset": entry.get("source_dataset", manifest.get("dataset")),
                "source_file": entry.get("source_file"),
                "license": entry.get("license", manifest.get("license", "CC BY-NC 4.0")),
                "chainage_nh": seed.get("chainage_nh") or entry.get("chainage_nh"),
                "lat": seed.get("lat"),
                "lon": seed.get("lon"),
                "note": entry.get("note"),
                "available": clip_path(cid).is_file(),
            }
        )
    return {
        "dataset": manifest.get("dataset", "qutegocentric/Australian_Roads_Dashcam_Driving"),
        "license": manifest.get("license", "CC BY-NC 4.0"),
        "honesty_note": manifest.get("honesty_note"),
        "detector_backends": {
            "classical": True,
            "yolo": yolo_available(),
            "active_default": active_det,
        },
        "dashcam_model_ready": dashcam_model_ready(),
        "temporal_model": (
            "M-02b DashcamCrashNet-5Fold-ONNX" if dashcam_model_ready() else "M-02b physics-surge-fallback"
        ),
        "clips": clips_out,
    }


@app.get("/clips/{clip_id}/mp4")
def get_clip_mp4(clip_id: str) -> FileResponse:
    """Serve bundled public CC BY-NC 4.0 benchmark clip for 1-click multipart upload self-test (`P1-04`)."""
    cid = clip_id.strip().upper()
    if not re.fullmatch(r"[A-F]", cid):
        raise HTTPException(422, "clip_id must be one of A..F")
    p = clip_path(cid)
    if not p.is_file():
        raise HTTPException(404, f"clip {cid} missing")
    return FileResponse(
        path=p,
        media_type="video/mp4",
        filename=f"clip_{cid}.mp4",
        headers={"Cache-Control": "public, max-age=300"},
    )


@app.post("/analyze")
async def analyze_endpoint(request: Request) -> dict:
    t0 = time.perf_counter()
    ctype = request.headers.get("content-type", "")
    if ctype.lower().startswith("multipart/form-data"):
        raw_body = await read_bounded_body(request, MAX_UPLOAD)
        data, _, fields = parse_multipart_in_ram(raw_body, ctype)
        del raw_body
        if data is None or len(data) == 0:
            raise HTTPException(422, "multipart field 'file' (video) is required")
        try:
            frames, fps, how = await run_in_threadpool(decode_bytes, data)
        except ValueError as e:
            raise HTTPException(422, str(e)) from e
        finally:
            del data  # raw bytes dropped as soon as frames are in RAM
        if len(frames) < 10:
            raise HTTPException(422, "could not decode >= 10 frames from upload")
        out = await run_in_threadpool(analyze, frames, fps, None, fields.get("condition"), None, fields.get("detector"))
        out["decode_mode"] = how
    else:
        raw_json = await read_bounded_body(request, MAX_JSON_BODY)
        try:
            body = json.loads(raw_json.decode("utf-8")) if raw_json else None
        except (UnicodeDecodeError, ValueError) as e:
            raise HTTPException(422, 'send multipart \'file\' or JSON {"clip_id": "A".."F"}') from e
        cid = str(body.get("clip_id", "")).upper() if isinstance(body, dict) else ""
        if not re.fullmatch(r"[A-F]", cid):
            raise HTTPException(422, "clip_id must be one of A..F")
        if not clip_path(cid).exists():
            raise HTTPException(404, f"clip {cid} missing - run scripts/fetch_real_vision_data.py --transcode-demo")
        out = await run_in_threadpool(analyze_clip, cid, body.get("detector"))
    out["request_latency_ms"] = round((time.perf_counter() - t0) * 1000, 1)
    return out


@app.post("/inspect")
async def inspect_endpoint(request: Request) -> dict:
    ctype = request.headers.get("content-type", "")
    if ctype.lower().startswith("multipart/form-data"):
        raw_body = await read_bounded_body(request, MAX_UPLOAD)
        data, fname, fields = parse_multipart_in_ram(raw_body, ctype)
        del raw_body
        if data is None or len(data) == 0:
            raise HTTPException(422, "multipart field 'file' (video) is required")
        raw_max = fields.get("max_frames")
        try:
            max_frames = int(raw_max) if raw_max is not None else 28
        except (TypeError, ValueError):
            max_frames = 28
        upload_title = fname or "Uploaded dashcam clip"
        try:
            frames, fps, how = await run_in_threadpool(decode_bytes, data)
        except ValueError as e:
            raise HTTPException(422, str(e)) from e
        finally:
            del data  # DPDP Sec 7(f): raw unredacted bytes never persisted
        if len(frames) < 4:
            raise HTTPException(422, "could not decode >= 4 frames from upload")
        out = await run_in_threadpool(
            inspect_frames,
            frames,
            fps,
            None,
            upload_title,
            fields.get("condition"),
            None,
            fields.get("detector"),
            max_frames,
        )
        out["decode_mode"] = how
        return out

    raw_json = await read_bounded_body(request, MAX_JSON_BODY)
    try:
        body = json.loads(raw_json.decode("utf-8")) if raw_json else None
    except (UnicodeDecodeError, ValueError) as e:
        raise HTTPException(422, 'send multipart \'file\' or JSON {"clip_id": "A".."F", "max_frames": 28}') from e
    if not isinstance(body, dict):
        raise HTTPException(422, "JSON body must be an object")
    cid = str(body.get("clip_id", "")).upper()
    if not re.fullmatch(r"[A-F]", cid):
        raise HTTPException(422, "clip_id must be one of A..F")
    if not clip_path(cid).exists():
        raise HTTPException(404, f"clip {cid} missing")
    try:
        max_frames = int(body.get("max_frames", 28))
    except (TypeError, ValueError) as e:
        raise HTTPException(422, "max_frames must be an integer") from e
    return await run_in_threadpool(inspect_clip, cid, max_frames, body.get("detector"))


@app.post("/imu/classify")
def imu_classify(req: IMURequest) -> dict:
    t0 = time.perf_counter()
    try:
        out = imu.classify(req.accel, req.gyro, req.audio_rms, req.sample_hz)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    out["request_latency_ms"] = round((time.perf_counter() - t0) * 1000, 3)
    return out


def _fallback_imu_presets() -> list[dict]:
    specs = [
        ("crash_2w", "High-energy 2W crash", crash(np.random.default_rng(108)), True),
        ("stride_pothole", "Real South-Asian pothole (STRIDE)", pothole(np.random.default_rng(110)), True),
        ("stride_aggressive_2g", "Aggressive braking >=2g (STRIDE)", pothole(np.random.default_rng(111)) * 0.7, True),
        ("phone_drop", "Phone drop on asphalt", phone_drop(np.random.default_rng(109)), True),
    ]
    out = []
    for pid, title, w, is_s in specs:
        out.append(
            {
                "id": pid,
                "title": title,
                "source": "Deterministic physics fallback",
                "synthetic": is_s,
                "sample_hz": float(HZ),
                "trigger_idx": int(TRIG),
                "accel": [[round(float(v), 4) for v in row] for row in w[0:3].T],
                "gyro": [[round(float(v), 4) for v in row] for row in w[3:6].T],
                "audio_rms": [round(float(v), 4) for v in w[6]],
            }
        )
    return out


@lru_cache(maxsize=1)
def _build_imu_lab() -> dict:
    imu_metrics = {}
    if config.IMU_METRICS_PATH.is_file():
        imu_metrics = json.loads(config.IMU_METRICS_PATH.read_text(encoding="utf-8"))

    raw_presets = _fallback_imu_presets()
    if config.IMU_PRESETS_PATH.is_file():
        try:
            loaded = json.loads(config.IMU_PRESETS_PATH.read_text(encoding="utf-8"))
            if isinstance(loaded.get("presets"), list) and loaded["presets"]:
                raw_presets = loaded["presets"]
        except (OSError, ValueError):
            pass

    classified_presets = []
    for item in raw_presets:
        hz = float(item.get("sample_hz", HZ))
        res = imu.classify(item["accel"], item["gyro"], item.get("audio_rms"), hz)
        mag = np.linalg.norm(np.asarray(item["accel"], dtype=np.float64), axis=1)
        classified_presets.append(
            {
                "id": item["id"],
                "title": item["title"],
                "source": item.get("source", ""),
                "synthetic": bool(item.get("synthetic", False)),
                "sample_hz": hz,
                "trigger_idx": int(item.get("trigger_idx", TRIG)),
                "peak_g": round(float(mag.max()), 2),
                "accel": item["accel"],
                "gyro": item["gyro"],
                "audio_rms": item.get("audio_rms") or [0.0] * len(item["accel"]),
                "label": res["label"],
                "model_label": res["model_label"],
                "p_crash": res["p_crash"],
                "probs": res["probs"],
                "physics_gate": res["gate"],
                "latency_ms": res["latency_ms"]["total"],
            }
        )

    return {
        "metrics": imu_metrics,
        "dashcam_metrics": dashcam_metrics(),
        "presets": classified_presets,
    }


@app.get("/imu/lab")
async def imu_lab_endpoint() -> dict:
    t0 = time.perf_counter()
    res = copy.deepcopy(await run_in_threadpool(_build_imu_lab))
    res["request_latency_ms"] = round((time.perf_counter() - t0) * 1000, 2)
    return res


@app.get("/eval/stratified")
async def eval_stratified() -> dict:
    t0 = time.perf_counter()
    res = await run_in_threadpool(strat_eval.load_or_compute)
    res = {k: v for k, v in res.items() if k != "per_clip"} | {"per_clip_available_in": str(config.STRAT_JSON.name)}
    res["request_latency_ms"] = round((time.perf_counter() - t0) * 1000, 1)
    return res


@app.get("/privacy/dpdp-log")
def dpdp_log() -> dict:
    records, count = get_dpdp_records(50)
    return dict(records=records, count=count)
