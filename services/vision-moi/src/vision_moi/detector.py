"""M-01 detector backends.

Primary (when weights are present): `YoloOnnxDetector` - real COCO-pretrained Ultralytics YOLO11n
exported to ONNX, executed via `onnxruntime` (no PyTorch dependency). Looks for weights at:
  1. `$VISION_YOLO_ONNX` env override
  2. `data/models/yolo11n.onnx`
  3. `ai/datasets/vision_raw/models/yolo11n.onnx` (fetched by `scripts/fetch_real_vision_data.py`)

Optional: `YoloDetector` - uses `ultralytics` + `data/models/yolo11s.pt` when both are installed.

Fallback: `ClassicalDetector` - global-shift stabilisation (phase correlation) + MOG2 background
subtraction + morphological blob extraction. Class-agnostic ("object") fallback used only when no
YOLO weights are present or when `VISION_DETECTOR=classical` is explicitly requested.
"""

from __future__ import annotations

import importlib.util
import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np

from . import config
from .config import DETECTOR_BACKEND, YOLO_WEIGHTS

# COCO 80-class IDs relevant to road crashes / vulnerable road users
COCO_ROAD_CLASSES: dict[int, str] = {
    0: "person",
    1: "bicycle",
    2: "car",
    3: "motorcycle",
    5: "bus",
    7: "truck",
}


def _is_ego_bonnet(x: float, y: float, w: float, h: float, fw: int, fh: int, cls_name: str) -> bool:
    """Reject dashcam's own hood/dashboard spanning the bottom edge of the windshield."""
    if cls_name not in ("car", "truck", "bus"):
        return False
    return (w / max(1, fw)) >= 0.68 and ((y + h) / max(1, fh)) >= 0.93 and (y / max(1, fh)) >= 0.42


def find_yolo_onnx() -> Path | None:
    env_p = os.environ.get("VISION_YOLO_ONNX")
    candidates = []
    if env_p:
        candidates.append(Path(env_p))
    candidates.extend(
        [
            config.MODELS_DIR / "yolo11n.onnx",
            config.MODELS_DIR / "yolo11s.onnx",
            config.REPO_ROOT / "ai" / "datasets" / "vision_raw" / "models" / "yolo11n.onnx",
            config.REPO_ROOT / "ai" / "datasets" / "vision_raw" / "models" / "yolo11s.onnx",
        ]
    )
    for p in candidates:
        if p.is_file() and p.stat().st_size > 1_000_000:
            return p
    return None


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
            plate = np.median(np.stack(frames[: n : max(1, n // 25)]), axis=0).astype(np.uint8)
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
        fg = (fg > 200).astype(np.uint8) * 255  # drop MOG2 shadow label (127) without int64 intermediate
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


@lru_cache(maxsize=2)
def _onnx_session(weights_path: str):
    import onnxruntime as ort

    so = ort.SessionOptions()
    so.intra_op_num_threads = min(4, os.cpu_count() or 2)
    so.inter_op_num_threads = 1
    return ort.InferenceSession(weights_path, so, providers=["CPUExecutionProvider"])


class YoloOnnxDetector:
    """Real pretrained Ultralytics YOLO11n/s ONNX detector executed via onnxruntime."""

    name = "yolo11-onnx"

    def __init__(self, weights: Path, conf_thr: float = 0.28, iou_thr: float = 0.45, imgsz: int = 640) -> None:
        self.weights = Path(weights)
        self.conf_thr = conf_thr
        self.iou_thr = iou_thr
        self.imgsz = imgsz
        self.session = _onnx_session(str(self.weights.resolve()))
        self.input_name = self.session.get_inputs()[0].name
        self.bg_source = "clip_median_fallback"
        self.max_shift = 0.0
        self.name = f"yolo11-onnx:{self.weights.name}"

    def prime(self, frames: list[np.ndarray], plate: np.ndarray | None = None) -> None:
        self.bg_source = "reference_plate" if plate is not None else "clip_median_fallback"

    def _letterbox(self, frame: np.ndarray) -> tuple[np.ndarray, float, float, float]:
        h, w = frame.shape[:2]
        scale = min(self.imgsz / w, self.imgsz / h)
        nw, nh = int(round(w * scale)), int(round(h * scale))
        resized = cv2.resize(frame, (nw, nh), interpolation=cv2.INTER_LINEAR)
        canvas = np.full((self.imgsz, self.imgsz, 3), 114, dtype=np.uint8)
        pad_x = (self.imgsz - nw) / 2.0
        pad_y = (self.imgsz - nh) / 2.0
        top, left = int(round(pad_y)), int(round(pad_x))
        canvas[top : top + nh, left : left + nw] = resized
        blob = cv2.cvtColor(canvas, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
        blob = np.transpose(blob, (2, 0, 1))[None, ...]
        return blob, scale, pad_x, pad_y

    def detect(self, frame: np.ndarray) -> tuple[list[Det], np.ndarray]:
        fh, fw = frame.shape[:2]
        blob, scale, pad_x, pad_y = self._letterbox(frame)
        raw = self.session.run(None, {self.input_name: blob})[0]
        preds = np.squeeze(raw, axis=0)
        if preds.ndim != 2:
            return [], frame
        # Ultralytics YOLOv8/11 ONNX shape is (84, 8400); transpose to (8400, 84)
        if preds.shape[0] < preds.shape[1]:
            preds = preds.T
        boxes_cxcywh = preds[:, :4]
        scores_mat = preds[:, 4:]
        cls_ids = np.argmax(scores_mat, axis=1)
        confs = scores_mat[np.arange(len(cls_ids)), cls_ids]

        keep_mask = confs >= self.conf_thr
        if not np.any(keep_mask):
            return [], frame

        boxes_cxcywh = boxes_cxcywh[keep_mask]
        cls_ids = cls_ids[keep_mask]
        confs = confs[keep_mask]

        xywh_list: list[list[float]] = []
        kept_conf: list[float] = []
        kept_cls: list[int] = []
        for (cx, cy, bw, bh), sc, cid in zip(boxes_cxcywh, confs, cls_ids, strict=False):
            cid_i = int(cid)
            if cid_i not in COCO_ROAD_CLASSES:
                continue
            x1 = (cx - bw / 2.0 - pad_x) / scale
            y1 = (cy - bh / 2.0 - pad_y) / scale
            w = bw / scale
            h = bh / scale
            x1 = max(0.0, min(float(fw - 1), x1))
            y1 = max(0.0, min(float(fh - 1), y1))
            w = max(1.0, min(float(fw) - x1, w))
            h = max(1.0, min(float(fh) - y1, h))
            if _is_ego_bonnet(x1, y1, w, h, fw, fh, COCO_ROAD_CLASSES[cid_i]):
                continue
            xywh_list.append([x1, y1, w, h])
            kept_conf.append(float(sc))
            kept_cls.append(cid_i)

        if not xywh_list:
            return [], frame

        idxs = cv2.dnn.NMSBoxes(xywh_list, kept_conf, self.conf_thr, self.iou_thr)
        if len(idxs) == 0:
            return [], frame
        dets: list[Det] = []
        for i in np.array(idxs).flatten().tolist():
            x, y, w, h = xywh_list[i]
            dets.append(
                Det(
                    (int(round(x)), int(round(y)), int(round(w)), int(round(h))),
                    kept_conf[i],
                    float(w * h),
                    0.0,
                    COCO_ROAD_CLASSES[kept_cls[i]],
                )
            )
        return dets, frame


class YoloDetector:  # pragma: no cover - optional, requires ultralytics + local .pt weights
    name = "yolo"
    KEEP = {"car", "truck", "bus", "motorcycle", "person", "bicycle"}

    def __init__(self) -> None:
        from ultralytics import YOLO

        self.model = YOLO(str(YOLO_WEIGHTS))
        self.max_shift = 0.0

    def prime(self, frames: list[np.ndarray], plate: np.ndarray | None = None) -> None:
        self.bg_source = "reference_plate" if plate is not None else "clip_median_fallback"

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


def yolo_onnx_available() -> bool:
    return importlib.util.find_spec("onnxruntime") is not None and find_yolo_onnx() is not None


def yolo_available() -> bool:
    return yolo_onnx_available() or (importlib.util.find_spec("ultralytics") is not None and YOLO_WEIGHTS.exists())


def make_detector(backend: str | None = None):
    if backend is not None and not isinstance(backend, str):
        raise ValueError("detector backend must be one of 'auto', 'yolo', or 'classical'")
    raw = backend if (backend is not None and backend.strip() != "") else (DETECTOR_BACKEND or "auto")
    req = raw.strip().lower()
    if req not in ("auto", "yolo", "classical", "yolo11-onnx", "onnx"):
        raise ValueError(f"unsupported detector backend {backend!r}; expected 'auto', 'yolo', or 'classical'")
    if req == "classical":
        return ClassicalDetector()
    onnx_path = find_yolo_onnx()
    if onnx_path is not None and importlib.util.find_spec("onnxruntime") is not None:
        return YoloOnnxDetector(onnx_path)
    if importlib.util.find_spec("ultralytics") is not None and YOLO_WEIGHTS.exists():
        return YoloDetector()
    if req in ("yolo", "yolo11-onnx", "onnx"):
        raise ValueError("YOLO weights/runtime unavailable on this host")
    return ClassicalDetector()
