"""CHAKADOLA vision-moi FastAPI service (:8083). Contract: .agent/CONTRACTS.md "Vision (:8083)"."""

from __future__ import annotations

import re
import time

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from . import config, imu
from . import eval as strat_eval
from .detector import yolo_available
from .pipeline import analyze, analyze_clip
from .privacy import DPDP_LOG
from .video_io import clip_path, decode_bytes

app = FastAPI(title="CHAKADOLA vision-moi", version="0.1.0",
              description="M-01/M-02/M-07 + F-14 in-RAM redaction + M-03 IMU gate. Synthetic-validated only.")
MAX_UPLOAD = 64 * 1024 * 1024


class IMURequest(BaseModel):
    accel: list[list[float]] = Field(..., description="[[ax,ay,az], ...] in g (incl. gravity)")
    gyro: list[list[float]] = Field(..., description="[[gx,gy,gz], ...] in rad/s")
    audio_rms: list[float] | None = None
    sample_hz: float = Field(50.0, gt=0, le=2000)


@app.get("/health")
def health() -> dict:
    return dict(status="ok", service="vision-moi", port=8083,
                detector_backends=dict(classical=True, yolo=yolo_available()),
                imu_model=config.IMU_MODEL_PATH.exists(),
                demo_clips=sorted(c for c in "ABCDEF" if clip_path(c).exists()),
                stratified_eval_cached=config.STRAT_JSON.exists(), synthetic_validation_only=True)


@app.post("/analyze")
async def analyze_endpoint(request: Request) -> dict:
    t0 = time.perf_counter()
    ctype = request.headers.get("content-type", "")
    if ctype.startswith("multipart/form-data"):
        form = await request.form()
        upload = form.get("file")
        if upload is None or not hasattr(upload, "read"):
            raise HTTPException(422, "multipart field 'file' (video) is required")
        data = await upload.read()
        if not data or len(data) > MAX_UPLOAD:
            raise HTTPException(413 if data else 422, "empty or oversized upload")
        frames, fps, how = await run_in_threadpool(decode_bytes, data)
        del data  # raw bytes dropped as soon as frames are in RAM
        if len(frames) < 10:
            raise HTTPException(422, "could not decode >= 10 frames from upload")
        out = await run_in_threadpool(analyze, frames, fps, None, form.get("condition"))
        out["decode_mode"] = how
    else:
        try:
            body = await request.json()
        except ValueError as e:
            raise HTTPException(422, "send multipart 'file' or JSON {\"clip_id\": \"A\"..\"F\"}") from e
        cid = str(body.get("clip_id", "")).upper() if isinstance(body, dict) else ""
        if not re.fullmatch(r"[A-F]", cid):
            raise HTTPException(422, "clip_id must be one of A..F")
        if not clip_path(cid).exists():
            raise HTTPException(404, f"clip {cid} missing - run scripts/gen_demo_clips.py")
        out = await run_in_threadpool(analyze_clip, cid, body.get("detector"))
    out["request_latency_ms"] = round((time.perf_counter() - t0) * 1000, 1)
    return out


@app.post("/imu/classify")
def imu_classify(req: IMURequest) -> dict:
    t0 = time.perf_counter()
    try:
        out = imu.classify(req.accel, req.gyro, req.audio_rms, req.sample_hz)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    out["request_latency_ms"] = round((time.perf_counter() - t0) * 1000, 3)
    return out


@app.get("/eval/stratified")
async def eval_stratified() -> dict:
    t0 = time.perf_counter()
    res = await run_in_threadpool(strat_eval.load_or_compute)
    res = {k: v for k, v in res.items() if k != "per_clip"} | {"per_clip_available_in": str(config.STRAT_JSON.name)}
    res["request_latency_ms"] = round((time.perf_counter() - t0) * 1000, 1)
    return res


@app.get("/privacy/dpdp-log")
def dpdp_log() -> dict:
    return dict(records=DPDP_LOG[-50:], count=len(DPDP_LOG))
