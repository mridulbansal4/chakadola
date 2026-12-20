"""F-14 in-RAM privacy redaction (DPDP Act 2023 Sec 7(f) emergency processing).

Faces (OpenCV Haar frontal-face cascade + a YCrCb skin-ellipse detector for the synthetic bystander
faces) and every NON-offending licence plate are Gaussian-blurred (sigma = 25, PRIVACY.md) in RAM
before any byte is hashed, encoded or written. A fail-closed verification pass re-runs the face
detector at a permissive threshold and re-blurs anything that survives.
"""

from __future__ import annotations

import hashlib
import threading
import time
import uuid
from pathlib import Path

import cv2
import numpy as np

from .anpr import locate_plates
from .tracker import iou

SIGMA = 25.0
_CASCADE_XML = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
_TLS = threading.local()  # One CascadeClassifier per worker thread (zero lock contention)
_LOCK = threading.Lock()  # Guards DPDP_LOG audit ring mutations/reads
DPDP_LOG: list[dict] = []
DPDP_PURGE_TTL_SECONDS = 30 * 86400  # E-13 statutory +30d auto-purge window


def _get_cascade() -> cv2.CascadeClassifier:
    casc = getattr(_TLS, "cascade", None)
    if casc is None:
        casc = cv2.CascadeClassifier(_CASCADE_XML)
        _TLS.cascade = casc
    return casc


def _haar(gray: np.ndarray, neighbours: int) -> list[tuple]:
    r = _get_cascade().detectMultiScale(gray, scaleFactor=1.1, minNeighbors=neighbours, minSize=(18, 18))
    return [tuple(int(v) for v in b) for b in r]


def _skin_faces(img: np.ndarray) -> list[tuple]:
    ycc = cv2.cvtColor(img, cv2.COLOR_BGR2YCrCb)
    m = cv2.inRange(ycc, (40, 140, 85), (255, 180, 125))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    out = []
    for c in cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]:
        x, y, w, h = cv2.boundingRect(c)
        area = cv2.contourArea(c)
        if area < 250 or not (0.9 <= h / max(1, w) <= 2.4):
            continue
        dark = float((cv2.cvtColor(img[y:y + h, x:x + w], cv2.COLOR_BGR2GRAY) < 90).mean())
        if area / (cv2.contourArea(cv2.convexHull(c)) or 1) > 0.75 and 0.02 <= dark <= 0.35:
            out.append((x, y, w, h))  # skin ellipse with eye/brow/mouth features
    return out


def _nms(boxes: list[tuple], thr: float = 0.2) -> list[tuple]:
    keep: list[tuple] = []
    for b in sorted(boxes, key=lambda b: -b[2] * b[3]):
        if all(iou(b, k) < thr for k in keep):
            keep.append(b)
    return keep


def detect_faces(img: np.ndarray, permissive: bool = False) -> list[tuple]:
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    if gray.mean() < 70:  # low light: local contrast boost before Haar
        gray = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8)).apply(gray)
    return _nms(_haar(gray, 2 if permissive else 3) + _skin_faces(img))


def _blur(out: np.ndarray, box: tuple, grow: float) -> None:
    x, y, w, h = box
    gx, gy = int(w * grow), int(h * grow)
    x0, y0 = max(0, x - gx), max(0, y - gy)
    x1, y1 = min(out.shape[1], x + w + gx), min(out.shape[0], y + h + gy)
    if x1 > x0 and y1 > y0:
        roi = out[y0:y1, x0:x1]
        out[y0:y1, x0:x1] = cv2.GaussianBlur(roi, (0, 0), SIGMA, borderType=cv2.BORDER_REPLICATE)


def redact_with_boxes(
    img: np.ndarray, offending_plate: tuple | None = None
) -> tuple[np.ndarray, dict, list[dict]]:
    """Return redacted COPY of `img`, summary counts, and redaction bounding boxes."""
    out = img.copy()
    faces = detect_faces(img)
    plates = [p for p in locate_plates(img) if offending_plate is None or iou(p, offending_plate) < 0.3]
    zones: list[dict] = []
    for f in faces:
        _blur(out, f, 0.25)
        zones.append({"kind": "face", "box": [int(v) for v in f]})
    for p in plates:
        _blur(out, p, 0.15)
        zones.append({"kind": "plate", "box": [int(v) for v in p]})
    residual = [f for f in detect_faces(out, permissive=True) if all(iou(f, g) < 0.3 for g in faces)]
    for f in residual:  # fail-closed: anything still face-like gets a larger mask
        _blur(out, f, 0.6)
        zones.append({"kind": "face", "box": [int(v) for v in f]})
    info = dict(
        faces_blurred=len(faces) + len(residual),
        plates_blurred=len(plates),
        failclosed_reblurs=len(residual),
        offending_plate_kept=offending_plate is not None,
    )
    return out, info, zones


def redact(img: np.ndarray, offending_plate: tuple | None = None) -> tuple[np.ndarray, dict]:
    """Return a redacted COPY of `img` (input untouched) and counts."""
    out, info, _ = redact_with_boxes(img, offending_plate)
    return out, info


def encode_and_hash(img: np.ndarray) -> tuple[bytes, str]:
    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 90])
    if not ok:
        raise RuntimeError("JPEG encode failed")
    data = buf.tobytes()
    return data, hashlib.sha256(data).hexdigest()


def save_redacted(data: bytes, digest: str, runtime_dir: Path) -> str:
    """Only ever called with ALREADY-REDACTED bytes."""
    d = runtime_dir / "evidence"
    d.mkdir(parents=True, exist_ok=True)
    p = d / f"{digest}.jpg"
    p.write_bytes(data)
    return str(p)


def log_dpdp(
    source: str,
    faces: int,
    plates: int,
    digest: str,
    incident_id: str | None = None,
) -> dict:
    now_epoch = time.time()
    invoked_utc = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(now_epoch))
    purge_utc = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(now_epoch + DPDP_PURGE_TTL_SECONDS))
    resolved_incident_id = incident_id or str(
        uuid.uuid5(uuid.NAMESPACE_URL, f"chakadola:vision-dpdp:{source}:{digest}")
    )
    rec = dict(
        log_id=str(uuid.uuid4()),
        incident_id=resolved_incident_id,
        invoked_at=invoked_utc,
        ts_utc=invoked_utc,
        auto_purge_scheduled_at=purge_utc,
        legal_basis="DPDP_SEC_7F_MEDICAL_EMERGENCY",
        legal_basis_code="DPDP_SEC_7F_MEDICAL_EMERGENCY",
        legal_basis_label="DPDP Act 2023 Sec 7(f)",
        abdm_consent_artefact_id=None,
        purpose="medical emergency response to a road crash",
        source=source,
        faces_blurred=int(faces),
        plates_blurred=int(plates),
        redacted_sha256=digest,
        raw_frames_persisted=False,
    )
    with _LOCK:
        DPDP_LOG.append(rec)
        del DPDP_LOG[:-500]  # bounded in-memory audit ring
    return rec


def get_dpdp_records(limit: int = 50) -> tuple[list[dict], int]:
    with _LOCK:
        return list(DPDP_LOG[-limit:]), len(DPDP_LOG)
