"""M-07 ANPR - synthetic-plate template OCR (PP-OCRv4 pluggable).

HONEST SCOPE: PaddleOCR / PP-OCRv4 is not installed in this build. This module reads the SYNTHETIC
two-line plates rendered by scripts/gen_demo_clips.py by normalised template matching against glyphs of
the same Hershey font, followed by the deterministic Indian RTO positional FSM corrector
([State:2A][RTO:2D][Series:1-3A] / [Number:4D]). It will NOT read real-world HSRP plates; swap in
PP-OCRv4 via `read_plate_fn` for that. Only the offending (striking) vehicle is ever read.
"""

from __future__ import annotations

import importlib.util
import string
from functools import lru_cache

import cv2
import numpy as np

FONT = cv2.FONT_HERSHEY_SIMPLEX
LETTERS, DIGITS = string.ascii_uppercase, string.digits
ALPHABET = LETTERS + DIGITS
OCR_ENGINE = "synthetic-plate template OCR (PP-OCRv4 pluggable)" + (
    "" if importlib.util.find_spec("paddleocr") is None else " [paddleocr present but not wired]")


def locate_plates(img: np.ndarray, box: tuple[int, int, int, int] | None = None) -> list[tuple]:
    """Bright, low-saturation, text-bearing rectangles (plate candidates) in image coordinates."""
    ox, oy = 0, 0
    if box is not None:
        x, y, w, h = box
        ox, oy = max(0, x - 4), max(0, y - 4)
        img = img[oy:y + h + 4, ox:x + w + 4]
    if img.size == 0:
        return []
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    mask = ((hsv[..., 2] > 165) & (hsv[..., 1] < 60)).astype(np.uint8) * 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    out = []
    for c in cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]:
        x, y, w, h = cv2.boundingRect(c)
        if w < 22 or h < 14 or not (1.2 <= w / h <= 4.0) or cv2.contourArea(c) < 0.7 * w * h:
            continue
        inner = gray[y + 2:y + h - 2, x + 2:x + w - 2]
        dark = float((inner < 110).mean()) if inner.size else 0.0
        if 0.06 <= dark <= 0.5:
            out.append((x + ox, y + oy, w, h))
    return out


@lru_cache(maxsize=64)
def _glyphs(scale: float) -> dict[str, np.ndarray]:
    h = cv2.getTextSize("0", FONT, scale, 1)[0][1]
    out = {}
    for ch in ALPHABET:
        (w, _), _ = cv2.getTextSize(ch, FONT, scale, 1)
        cv = np.full((h + 10, w + 12), 245, np.uint8)
        cv2.putText(cv, ch, (5, 5 + h), FONT, scale, 10, 1, cv2.LINE_AA)
        cols = np.where((cv < 128).any(0))[0]
        x0, x1 = (cols[0], cols[-1]) if len(cols) else (5, 5 + w)
        out[ch] = cv[4:h + 7, max(0, x0 - 1):x1 + 2]
    return out


def _cap_height(scale: float) -> int:
    return cv2.getTextSize("0", FONT, scale, 1)[0][1]


def _decode_line(strip: np.ndarray, scale: float) -> list[dict]:
    g = _glyphs(scale)
    th = max(t.shape[0] for t in g.values())
    pad = np.full((max(strip.shape[0], th) + 4, strip.shape[1] + 8), 245, np.uint8)
    pad[2:2 + strip.shape[0], 4:4 + strip.shape[1]] = strip
    width = pad.shape[1]
    S = np.full((len(ALPHABET), width), -1.0, np.float32)
    for i, ch in enumerate(ALPHABET):
        t = g[ch]
        if t.shape[1] >= width:
            continue
        r = cv2.matchTemplate(pad, t, cv2.TM_CCOEFF_NORMED).max(0)
        S[i, :len(r)] = r
    best, arg = S.max(0), S.argmax(0)
    slots: list[dict] = []
    for x in np.argsort(-best):
        if best[x] < 0.45:
            break
        w = g[ALPHABET[arg[x]]].shape[1]
        if any(min(x + w, s["x"] + s["w"]) - max(x, s["x"]) > 0.3 * min(w, s["w"]) for s in slots):
            continue
        lo, hi = max(0, x - 1), x + 2
        slots.append(dict(x=int(x), w=int(w), scores=S[:, lo:hi].max(1)))
    return sorted(slots, key=lambda s: s["x"])


def _pick(slot: dict, allowed: str) -> tuple[str, float]:
    idx = [ALPHABET.index(c) for c in allowed]
    j = idx[int(np.argmax(slot["scores"][idx]))]
    return ALPHABET[j], float(slot["scores"][j])


def _fsm(line1: list[dict], line2: list[dict]) -> tuple[str, float] | None:
    """Indian RTO positional corrector: resolves O/0, I/1, B/8, S/5, Z/2 by position."""
    line1 = [s for s in line1 if s["scores"].max() >= 0.65]
    if len(line1) > 7:  # drop weakest spurious slots (plate-border / edge fragments)
        line1 = sorted(sorted(line1, key=lambda s: -s["scores"].max())[:7], key=lambda s: s["x"])
    line2 = sorted(sorted(line2, key=lambda s: -s["scores"].max())[:4], key=lambda s: s["x"])
    if not (5 <= len(line1) <= 7 and len(line2) == 4):
        return None
    classes = [LETTERS, LETTERS, DIGITS, DIGITS] + [LETTERS] * (len(line1) - 4) + [DIGITS] * 4
    chars, scores = [], []
    for slot, allowed in zip(line1 + line2, classes, strict=True):
        c, sc = _pick(slot, allowed)
        chars.append(c)
        scores.append(sc)
    return "".join(chars), float(np.mean(scores))


def read_plate(crop: np.ndarray) -> tuple[str | None, float]:
    gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY) if crop.ndim == 3 else crop
    gray = gray[2:-2, 2:-2]  # drop plate border
    if gray.size == 0:
        return None, 0.0
    lo_v, hi_v = np.percentile(gray, 5), np.percentile(gray, 90)
    if hi_v - lo_v < 40:
        return None, 0.0
    rc = (gray < (lo_v + hi_v) / 2).sum(1)
    n = len(rc)
    band = np.arange(int(0.3 * n), max(int(0.3 * n) + 1, int(0.7 * n)))
    split = int(band[np.argmin(rc[band])])
    groups = []
    for rows in (np.arange(0, split), np.arange(split + 1, n)):
        ink_rows = rows[rc[rows] >= 2]
        if len(ink_rows) < 4:
            return None, 0.0
        groups.append(np.arange(ink_rows[0], ink_rows[-1] + 1))
    best: tuple[str | None, float] = (None, 0.0)
    for scale in np.arange(0.20, 0.80, 0.01):
        hh = _cap_height(float(scale))
        if abs(hh - len(groups[0])) > 2 and abs(hh - len(groups[1])) > 2:
            continue
        lines = [_decode_line(gray[max(0, g[0] - 1):g[-1] + 2], round(float(scale), 3)) for g in groups]
        res = _fsm(lines[0], lines[1])
        if res and res[1] > best[1]:
            best = res
    return best


def sharpness(img: np.ndarray) -> float:
    return float(cv2.Laplacian(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), cv2.CV_64F).var())


def anpr_for_track(frames: list[np.ndarray], obs: list[tuple[int, tuple]], min_conf: float = 0.82) -> dict:
    """Read the plate of ONE (offending) track: top-3 sharpest plate crops, majority vote."""
    crops = []
    for f, box in obs:
        for px, py, pw, ph in locate_plates(frames[f], box)[:1]:
            c = frames[f][py:py + ph, px:px + pw]
            crops.append((sharpness(c), c))
    crops.sort(key=lambda t: -t[0])
    votes: dict[str, list[float]] = {}
    for _, c in crops[:3]:
        text, conf = read_plate(c)
        if text:
            votes.setdefault(text, []).append(conf)
    if not votes:
        return dict(vrn=None, confidence=0.0, crops_considered=len(crops), engine=OCR_ENGINE,
                    status="HIT_AND_RUN_UNKNOWN_VRN")
    text, confs = max(votes.items(), key=lambda kv: (len(kv[1]), np.mean(kv[1])))
    conf = float(np.mean(confs)) * len(confs) / max(1, min(3, len(crops)))
    ok = conf >= min_conf
    return dict(vrn=text if ok else None, confidence=round(conf, 3), crops_considered=len(crops),
                engine=OCR_ENGINE, status="READ" if ok else "HIT_AND_RUN_UNKNOWN_VRN")
