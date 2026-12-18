"""M-01 detector backends.

`classical` (default, zero downloads): global-shift stabilisation (phase correlation) + MOG2 background
subtraction + morphological blob extraction. Class-agnostic ("object") - it cannot tell a car from a
cow; that is an honest limitation versus the YOLO11s model described in docs/04-ai/MODELS.md.

`yolo` (optional): used only if `ultralytics` is importable AND data/models/yolo11s.pt exists. We never
download weights. Enable with: `uv pip install ultralytics`, copy yolo11s.pt into data/models/, set
VISION_DETECTOR=yolo.
"""

from __future__ import annotations

import importlib.util
from dataclasses import dataclass

import cv2
import numpy as np

from .config import DETECTOR_BACKEND, YOLO_WEIGHTS


@dataclass
class Det:
    box: tuple[int, int, int, int]  # x, y, w, h
    conf: float
    area: float
    angle_dev: float = 0.0  # min-area-rect deviation from axis alignment (deg, 0..45)
    cls: str = "object"


class ClassicalDetector:
    name = "classical"

    def __init__(self, min_area: int = 150) -> None:
        self.min_area = min_area
        self.bg_gray: np.ndarray | None = None
        self.mog = cv2.createBackgroundSubtractorMOG2(history=500, varThreshold=36, detectShadows=True)
        self.k_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        self.k_close = cv2.getStructuringElement(cv2.MORPH_RECT, (7, 5))
        self.max_shift = 0.0

    def prime(self, frames: list[np.ndarray], plate: np.ndarray | None = None) -> None:
        """Initialise the background from the camera's empty-road reference plate if available, else
        from the temporal median of the first 40% of the clip (slow vehicles may then ghost)."""
        self.bg_source = "reference_plate" if plate is not None else "clip_median_fallback"
        if plate is None:
            n = max(3, int(len(frames) * 0.4))
            plate = np.median(np.stack(frames[:n:max(1, n // 25)]), axis=0).astype(np.uint8)
        bg = plate
        self.bg_gray = cv2.cvtColor(bg, cv2.COLOR_BGR2GRAY).astype(np.float32)
        self._win = cv2.createHanningWindow(self.bg_gray.shape[::-1], cv2.CV_32F)
        for _ in range(5):
            self.mog.apply(bg, learningRate=1.0)

    def stabilise(self, frame: np.ndarray) -> np.ndarray:
        g = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY).astype(np.float32)
        (dx, dy), resp = cv2.phaseCorrelate(self.bg_gray, g, self._win)
        if 0.7 < np.hypot(dx, dy) < 20 and resp > 0.02:
            self.max_shift = max(self.max_shift, float(np.hypot(dx, dy)))
            m = np.float32([[1, 0, -dx], [0, 1, -dy]])
            return cv2.warpAffine(frame, m, frame.shape[1::-1], borderMode=cv2.BORDER_REPLICATE)
        return frame

    def detect(self, frame: np.ndarray) -> tuple[list[Det], np.ndarray]:
        if self.bg_gray is None:
            self.prime([frame])
        frame = self.stabilise(frame)
        fg = self.mog.apply(frame, learningRate=0.001)
        fg = np.where(fg > 200, 255, 0).astype(np.uint8)  # drop MOG2 shadow label (127)
        fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, self.k_open)
        fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, self.k_close)
        contours, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        dets = []
        for c in contours:
            area = cv2.contourArea(c)
            if area < self.min_area:
                continue
            x, y, w, h = cv2.boundingRect(c)
            if h < 8 or w > 8 * h:  # slivers (lane-marking disocclusion, merge seams) are not objects
                continue
            hull = cv2.contourArea(cv2.convexHull(c)) or 1.0
            solidity = area / hull
            conf = float(solidity * (0.55 + 0.45 * min(1.0, area / 1200.0)))
            (_, _), (rw, rh), ang = cv2.minAreaRect(c)
            a = abs(ang) % 90.0
            elong = max(rw, rh) / max(1.0, min(rw, rh))
            dev = float(min(a, 90.0 - a)) if elong >= 1.3 else 0.0  # round blobs have no orientation
            dets.append(Det((x, y, w, h), conf, float(area), dev))
        return dets, frame


class YoloDetector:  # pragma: no cover - optional, requires local weights
    name = "yolo"
    KEEP = {"car", "truck", "bus", "motorcycle", "person", "bicycle"}

    def __init__(self) -> None:
        from ultralytics import YOLO

        self.model = YOLO(str(YOLO_WEIGHTS))
        self.max_shift = 0.0

    def prime(self, frames: list[np.ndarray], plate: np.ndarray | None = None) -> None:
        self.bg_source = "n/a"

    def detect(self, frame: np.ndarray) -> tuple[list[Det], np.ndarray]:
        res = self.model(frame, verbose=False)[0]
        dets = []
        for b in res.boxes:
            name = res.names[int(b.cls)]
            if name not in self.KEEP:
                continue
            x1, y1, x2, y2 = (int(v) for v in b.xyxy[0].tolist())
            dets.append(Det((x1, y1, x2 - x1, y2 - y1), float(b.conf), float((x2 - x1) * (y2 - y1)), 0.0, name))
        return dets, frame


def yolo_available() -> bool:
    return importlib.util.find_spec("ultralytics") is not None and YOLO_WEIGHTS.exists()


def make_detector(backend: str | None = None):
    backend = backend or DETECTOR_BACKEND
    if backend == "yolo" and yolo_available():
        return YoloDetector()
    return ClassicalDetector()
