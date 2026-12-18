"""Video decoding. Uploaded bytes are decoded IN MEMORY via cv2.IStreamReader (OpenCV >= 4.10), so raw,
unredacted footage never touches disk. Only if that API is unavailable do we fall back to a temp file
on tmpfs (/dev/shm when present) that is deleted immediately after decoding (documented limitation).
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


def _read_all(cap: cv2.VideoCapture) -> tuple[list[np.ndarray], float]:
    fps = cap.get(cv2.CAP_PROP_FPS) or 15.0
    frames = []
    while len(frames) < MAX_FRAMES:
        ok, f = cap.read()
        if not ok:
            break
        if f.shape[1] != 640:
            f = cv2.resize(f, (640, int(round(f.shape[0] * 640 / f.shape[1]))))
        frames.append(f)
    try:
        cap.release()
    except cv2.error:  # stream-backed captures may throw on release in some builds
        pass
    return frames, float(fps if 1 <= fps <= 120 else 15.0)


def decode_bytes(data: bytes) -> tuple[list[np.ndarray], float, str]:
    if hasattr(cv2, "IStreamReader"):
        try:
            stream = io.BytesIO(data)  # keep a reference alive for the C++ callbacks
            cap = cv2.VideoCapture(stream, cv2.CAP_FFMPEG, [])
            if cap.isOpened():
                frames, fps = _read_all(cap)
                del stream
                if frames:
                    return frames, fps, "in_memory_istreamreader"
        except (cv2.error, TypeError):  # pragma: no cover - older OpenCV builds
            pass
    tmpdir = "/dev/shm" if os.path.isdir("/dev/shm") else None
    fd, path = tempfile.mkstemp(suffix=".mp4", dir=tmpdir)
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(data)
        frames, fps = _read_all(cv2.VideoCapture(path))
    finally:
        os.unlink(path)
    return frames, fps, "tmpfs_tempfile_deleted"


def clip_path(clip_id: str) -> Path:
    return CLIPS_DIR / f"clip_{clip_id}.mp4"


def load_clip(clip_id: str) -> tuple[list[np.ndarray], float, np.ndarray | None]:
    p = clip_path(clip_id)
    if not p.exists():
        raise FileNotFoundError(f"demo clip {clip_id} not found at {p} - run scripts/gen_demo_clips.py")
    frames, fps = _read_all(cv2.VideoCapture(str(p)))
    plate_p = CLIPS_DIR / f"clip_{clip_id}_bgplate.png"
    plate = cv2.imread(str(plate_p)) if plate_p.exists() else None
    return frames, fps, plate
