"""Video decoding. Uploaded bytes are decoded IN MEMORY via cv2.IStreamReader (OpenCV >= 4.10), so raw,
unredacted footage never touches disk. Only if that API is unavailable AND Linux `/dev/shm` tmpfs exists
do we fall back to an in-RAM `/dev/shm` temp file deleted immediately in `finally:` — non-tmpfs `/tmp`
disk spill is strictly forbidden (`DPDP Sec 7(f)` & `SEC-05`).
"""

from __future__ import annotations

import io
import os
import tempfile
from pathlib import Path

import cv2
import numpy as np

from .config import CLIPS_DIR

MAX_FRAMES = 450  # 30 s @ 15 fps: bounded RAM ring buffer
MAX_SOURCE_DIM = 4096
MAX_RESIZED_HEIGHT = 1080
_ISTREAM_SUPPORTED: bool = hasattr(cv2, "IStreamReader")


def _ensure_bgr(f: np.ndarray) -> np.ndarray:
    """Normalize 1-channel grayscale or 4-channel BGRA frames to 3-channel uint8 BGR."""
    if f.ndim == 2:
        f = cv2.cvtColor(f, cv2.COLOR_GRAY2BGR)
    elif f.ndim == 3 and f.shape[2] == 1:
        f = cv2.cvtColor(f, cv2.COLOR_GRAY2BGR)
    elif f.ndim == 3 and f.shape[2] == 4:
        f = cv2.cvtColor(f, cv2.COLOR_BGRA2BGR)
    elif f.ndim != 3 or f.shape[2] != 3:
        raise ValueError(f"unsupported frame channel layout {f.shape}; expected 1, 3, or 4 channels")
    if f.dtype != np.uint8:
        f = np.clip(f, 0, 255).astype(np.uint8)
    return f


def _read_all(cap: cv2.VideoCapture) -> tuple[list[np.ndarray], float]:
    try:
        w_meta = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
        h_meta = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
        if w_meta > MAX_SOURCE_DIM or h_meta > MAX_SOURCE_DIM:
            raise ValueError(
                f"video dimensions {w_meta}x{h_meta} exceed maximum {MAX_SOURCE_DIM}x{MAX_SOURCE_DIM}"
            )
        raw_fps = cap.get(cv2.CAP_PROP_FPS) or 15.0
        fps = float(raw_fps if 1 <= raw_fps <= 120 else 15.0)
        total_hint = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        stride = max(1, int(round(fps / 15.0))) if fps > 20.0 else 1
        if 0 < total_hint <= 1_000_000 and total_hint > MAX_FRAMES * stride:
            stride = max(stride, int(np.ceil(total_hint / MAX_FRAMES)))
        eff_fps = fps / stride
        frames: list[np.ndarray] = []
        idx = 0
        while len(frames) < MAX_FRAMES:
            if idx % stride != 0:
                if not cap.grab():
                    break
                idx += 1
                continue
            ok, f = cap.read()
            if not ok:
                break
            idx += 1
            if f is None or f.ndim < 2 or f.shape[0] <= 0 or f.shape[1] <= 0:
                continue
            f = _ensure_bgr(f)
            fh, fw = int(f.shape[0]), int(f.shape[1])
            if fw > MAX_SOURCE_DIM or fh > MAX_SOURCE_DIM:
                raise ValueError(
                    f"decoded frame {fw}x{fh} exceeds maximum {MAX_SOURCE_DIM}x{MAX_SOURCE_DIM}"
                )
            if fw != 640:
                target_h = min(MAX_RESIZED_HEIGHT, max(1, int(round(fh * 640 / fw))))
                f = cv2.resize(f, (640, target_h))
            elif fh > MAX_RESIZED_HEIGHT:
                f = cv2.resize(f, (640, MAX_RESIZED_HEIGHT))
            frames.append(f)
    finally:
        try:
            cap.release()
        except cv2.error:  # stream-backed captures may throw on release in some builds
            pass
    return frames, float(eff_fps if 1 <= eff_fps <= 120 else 15.0)


def decode_bytes(data: bytes) -> tuple[list[np.ndarray], float, str]:
    global _ISTREAM_SUPPORTED
    if _ISTREAM_SUPPORTED and hasattr(cv2, "IStreamReader"):
        try:
            stream = io.BytesIO(data)  # keep a reference alive for the C++ callbacks
            cap = cv2.VideoCapture(stream, cv2.CAP_FFMPEG, [])
            if cap.isOpened():
                frames, fps = _read_all(cap)
                del stream
                if frames:
                    return frames, fps, "in_memory_istreamreader"
        except TypeError:  # pragma: no cover - OpenCV build lacks stream VideoCapture binding; memoize
            _ISTREAM_SUPPORTED = False
        except cv2.error:  # corrupt per-request bytes; keep IStreamReader enabled for valid streams
            pass
    # SEC-05 / DPDP Sec 7(f): ONLY permit RAM-backed Linux /dev/shm tmpfs; NEVER spill to persistent /tmp disk
    if not os.path.isdir("/dev/shm"):
        raise ValueError("could not decode video stream in RAM (and /dev/shm tmpfs is unavailable)")
    fd, path = tempfile.mkstemp(suffix=".mp4", dir="/dev/shm")
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(data)
        frames, fps = _read_all(cv2.VideoCapture(path))
    finally:
        try:
            os.unlink(path)
        except OSError:
            pass
    return frames, fps, "tmpfs_tempfile_deleted"


def clip_path(clip_id: str) -> Path:
    return CLIPS_DIR / f"clip_{clip_id}.mp4"


def load_clip(clip_id: str) -> tuple[list[np.ndarray], float, np.ndarray | None]:
    p = clip_path(clip_id)
    if not p.exists():
        raise FileNotFoundError(
            f"demo clip {clip_id} not found at {p} - run scripts/fetch_real_vision_data.py --transcode-demo"
        )
    frames, fps = _read_all(cv2.VideoCapture(str(p)))
    plate_p = CLIPS_DIR / f"clip_{clip_id}_bgplate.png"
    plate = cv2.imread(str(plate_p)) if plate_p.exists() else None
    return frames, fps, plate
