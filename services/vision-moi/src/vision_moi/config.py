"""Paths, env and per-camera IPM calibration for vision-moi."""

from __future__ import annotations

import json
import os
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np

PKG_DIR = Path(__file__).resolve().parent
SERVICE_DIR = PKG_DIR.parent.parent


def _find_repo_root() -> Path:
    env = os.environ.get("CHAKADOLA_REPO_ROOT")
    if env:
        return Path(env)
    for p in [PKG_DIR, *PKG_DIR.parents]:
        if (p / "data").is_dir() and (p / "services").is_dir():
            return p
    return SERVICE_DIR.parent.parent


REPO_ROOT = _find_repo_root()
CLIPS_DIR = REPO_ROOT / "data" / "demo_clips"
MODELS_DIR = REPO_ROOT / "data" / "models"
SEED_FILE = REPO_ROOT / "data" / "seed" / "odisha_nh16.json"
RUNTIME_DIR = Path(os.environ.get("VISION_RUNTIME_DIR", SERVICE_DIR / ".runtime"))
IMU_MODEL_PATH = MODELS_DIR / "crash_imu_tcn.onnx"
IMU_METRICS_PATH = MODELS_DIR / "crash_imu_tcn.metrics.json"
IMU_PRESETS_PATH = MODELS_DIR / "imu_preset_traces.json"
DASHCAM_MODEL_PATH = MODELS_DIR / "dashcam_crash_net.onnx"
DASHCAM_METRICS_PATH = MODELS_DIR / "dashcam_crash_net.metrics.json"
YOLO_WEIGHTS = MODELS_DIR / "yolo11s.pt"
STRAT_JSON = MODELS_DIR / "stratified_eval.json"
SAVE_KEYFRAMES = os.environ.get("VISION_SAVE_KEYFRAMES", "0") == "1"
DETECTOR_BACKEND = os.environ.get("VISION_DETECTOR", "auto")  # auto | yolo | classical


@lru_cache(maxsize=1)
def _calibrations() -> dict:
    return json.loads((PKG_DIR / "calibration.json").read_text())


def calibration(camera_or_clip: str | None) -> dict:
    cal = _calibrations()
    return cal.get(camera_or_clip or "default", cal["default"])


def homography_i2w(camera_or_clip: str | None) -> np.ndarray:
    c = calibration(camera_or_clip)
    return cv2.getPerspectiveTransform(np.float32(c["image_points_px"]), np.float32(c["world_points_m"]))


@lru_cache(maxsize=1)
def seed_clips() -> dict[str, dict]:
    try:
        data = json.loads(SEED_FILE.read_text(encoding="utf-8"))
        return {c["clip_id"]: c for c in data.get("demo_clips", [])}
    except (OSError, ValueError):
        return {}


@lru_cache(maxsize=1)
def clips_manifest() -> dict:
    try:
        return json.loads((CLIPS_DIR / "MANIFEST.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"clips": []}
