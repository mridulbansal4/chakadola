"""M-07 ANPR - real PP-OCRv4 ONNX OCR (RapidOCR) with Indian RTO positional FSM corrector.

Primary engine (when `rapidocr-onnxruntime` is installed): real PP-OCRv4 neural OCR executed on CPU
via `onnxruntime`, followed by the deterministic Indian RTO positional FSM corrector
([State:2A][RTO:2D][Series:1-3A][Number:4D]) resolving common OCR confusions (O/0, I/1, B/8, S/5,
Z/2, G/6) strictly by slot position.

Legacy fallback (only if `rapidocr-onnxruntime` is not installed or explicitly requested via
`engine="template"`): Hershey-font normalised template matching for legacy synthetic test plates.
Only the offending (striking) vehicle is ever read.
"""

from __future__ import annotations

import importlib.util
import re
import string
import threading
from functools import lru_cache

import cv2
import numpy as np

from .tracker import iou

FONT = cv2.FONT_HERSHEY_SIMPLEX
LETTERS, DIGITS = string.ascii_uppercase, string.digits
ALPHABET = LETTERS + DIGITS

_TO_DIGIT = {"O": "0", "Q": "0", "D": "0", "I": "1", "L": "1", "Z": "2", "S": "5", "G": "6", "B": "8", "T": "7"}
_TO_LETTER = {"0": "O", "1": "I", "2": "Z", "5": "S", "6": "G", "8": "B", "4": "A"}
_INDIAN_STATE_CODES = {
    "AN", "AP", "AR", "AS", "BR", "CG", "CH", "DD", "DL", "DN", "GA", "GJ", "HP", "HR", "JH", "JK",
    "KA", "KL", "LA", "LD", "MH", "ML", "MN", "MP", "MZ", "NL", "OD", "OR", "PB", "PY", "RJ", "SK",
    "TN", "TR", "TS", "UK", "UP", "WB",
}

_RAPID_AVAILABLE = importlib.util.find_spec("rapidocr_onnxruntime") is not None
_RAPID_LOCK = threading.Lock()
_RAPID_INSTANCE = None
OCR_ENGINE = (
    "rapidocr-onnxruntime (PP-OCRv4 ONNX) + Indian RTO FSM"
    if _RAPID_AVAILABLE
    else "legacy synthetic-plate template OCR (fallback; install rapidocr-onnxruntime)"
)


def _get_rapid_ocr():
    global _RAPID_INSTANCE
    if not _RAPID_AVAILABLE:
        return None
    if _RAPID_INSTANCE is not None:
        return _RAPID_INSTANCE
    with _RAPID_LOCK:
        if _RAPID_INSTANCE is None:
            from rapidocr_onnxruntime import RapidOCR

            _RAPID_INSTANCE = RapidOCR()
        return _RAPID_INSTANCE


def empty_anpr(status: str = "NOT_RUN_NO_CRASH") -> dict:
    """Uniform ANPR result payload when OCR is skipped or no plate is readable."""
    return dict(
        vrn=None,
        confidence=0.0,
        crops_considered=0,
        engine=OCR_ENGINE,
        status=status,
    )


def _normalize_bh_vrn(cleaned: str) -> tuple[str | None, bool]:
    """Check MoRTH Bharat-series (`BH`) format: [Year:2D][BH:2A][Number:4D][Series:1-2A] (9-10 chars)."""
    if len(cleaned) not in (9, 10):
        return None, False
    # Avoid hijacking standard state plates whose first two chars are already a valid state code (e.g. DL, MH, OD)
    if cleaned[:2] in _INDIAN_STATE_CODES and not cleaned[:2].isdigit():
        return None, False
    bh_tag = _TO_LETTER.get(cleaned[2], cleaned[2]) + _TO_LETTER.get(cleaned[3], cleaned[3])
    if bh_tag != "BH":
        return None, False
    y0 = _TO_DIGIT.get(cleaned[0], cleaned[0])
    y1 = _TO_DIGIT.get(cleaned[1], cleaned[1])
    if y0 not in DIGITS or y1 not in DIGITS:
        return None, False
    num_chars = [_TO_DIGIT.get(ch, ch) for ch in cleaned[4:8]]
    if any(c not in DIGITS for c in num_chars):
        return None, False
    tail_chars = [_TO_LETTER.get(ch, ch) for ch in cleaned[8:]]
    if not tail_chars or any(c not in LETTERS for c in tail_chars):
        return None, False
    return f"{y0}{y1}BH{''.join(num_chars)}{''.join(tail_chars)}", True


def normalize_indian_vrn(raw_text: str) -> tuple[str | None, bool]:
    """Apply deterministic Indian RTO positional FSM corrector to raw OCR text.

    Accepts both standard state plates [State:2A][RTO:2D][Series:1-3A][Number:4D] (9-11 chars)
    and MoRTH Bharat-series (`BH`) plates [Year:2D][BH:2A][Number:4D][Series:1-2A] (9-10 chars).
    Returns (corrected_vrn, is_known_state_code) or (None, False) if structure cannot match.
    """
    cleaned = re.sub(r"[^A-Z0-9]", "", raw_text.upper())
    # Drop leading 'IND' hologram sticker if OCR merged it
    if cleaned.startswith("IND") and len(cleaned) >= 12:
        cleaned = cleaned[3:]
    if not (9 <= len(cleaned) <= 11):
        return None, False

    bh_vrn, bh_ok = _normalize_bh_vrn(cleaned)
    if bh_vrn is not None:
        return bh_vrn, bh_ok

    series_len = len(cleaned) - 8
    if not (1 <= series_len <= 3):
        return None, False

    chars = list(cleaned)
    out = []
    for i, ch in enumerate(chars):
        if i < 2 or (4 <= i < 4 + series_len):
            mapped = _TO_LETTER.get(ch, ch)
            if mapped not in LETTERS:
                return None, False
            out.append(mapped)
        else:
            mapped = _TO_DIGIT.get(ch, ch)
            if mapped not in DIGITS:
                return None, False
            out.append(mapped)
    vrn = "".join(out)
    return vrn, vrn[:2] in _INDIAN_STATE_CODES


def _parse_rapidocr_result(result) -> tuple[str | None, float]:
    if not result:
        return None, 0.0
    # Sort detected text boxes top-to-bottom, then left-to-right for 2-line plates
    items = sorted(result, key=lambda r: (min(pt[1] for pt in r[0]) // 20, min(pt[0] for pt in r[0])))
    joined = "".join(str(r[1]) for r in items)
    mean_conf = float(np.mean([float(r[2]) for r in items]))
    vrn, known_state = normalize_indian_vrn(joined)
    if vrn is None:
        return None, 0.0
    adj_conf = mean_conf if known_state else mean_conf * 0.85
    return vrn, round(float(adj_conf), 4)


def read_plate_rapidocr(crop: np.ndarray) -> tuple[str | None, float]:
    """Read a real or synthetic plate crop using PP-OCRv4 ONNX (RapidOCR)."""
    ocr = _get_rapid_ocr()
    if ocr is None or crop.size == 0:
        return None, 0.0
    # Upscale small crops so PP-OCRv4 detector/recogniser can read characters cleanly
    h, w = crop.shape[:2]
    if h < 64:
        scale = 64.0 / max(1, h)
        img = cv2.resize(crop, (max(1, int(w * scale)), 64), interpolation=cv2.INTER_CUBIC)
    else:
        img = crop
    with _RAPID_LOCK:
        result, _ = ocr(img)
    vrn, conf = _parse_rapidocr_result(result)
    if vrn is not None:
        return vrn, conf
    # White/yellow text on dark-green EV plate may invert contrast for PP-OCRv4; retry inverted crop
    if img.ndim == 3:
        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
        green_frac = float(((hsv[..., 0] >= 38) & (hsv[..., 0] <= 86) & (hsv[..., 1] >= 100)).mean())
        if green_frac >= 0.25:
            with _RAPID_LOCK:
                inv_res, _ = ocr(255 - img)
            return _parse_rapidocr_result(inv_res)
    return None, 0.0


def locate_plates(img: np.ndarray, box: tuple[int, int, int, int] | None = None) -> list[tuple]:
    """Locate Indian HSRP plate candidates (white private, yellow commercial, green EV) in image coords."""
    ox, oy = 0, 0
    if box is not None:
        x, y, w, h = box
        ox, oy = max(0, x - 4), max(0, y - 4)
        img = img[oy : y + h + 4, ox : x + w + 4]
    if img.size == 0:
        return []
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # 1. White private HSRP (black glyphs on low-saturation bright background)
    m_white = ((hsv[..., 2] > 165) & (hsv[..., 1] < 60)).astype(np.uint8) * 255
    m_white = cv2.morphologyEx(m_white, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))

    # 2. Yellow commercial HSRP — trucks, taxis, autos (black glyphs on vivid yellow background)
    m_yellow = (
        (hsv[..., 0] >= 14) & (hsv[..., 0] <= 36) & (hsv[..., 1] >= 75) & (hsv[..., 2] >= 135)
    ).astype(np.uint8) * 255
    m_yellow = cv2.morphologyEx(m_yellow, cv2.MORPH_CLOSE, np.ones((5, 3), np.uint8))

    # 3. Green EV HSRP (white or yellow glyphs on saturated green plate background)
    green_bg = (hsv[..., 0] >= 38) & (hsv[..., 0] <= 86) & (hsv[..., 1] >= 115) & (hsv[..., 2] >= 85)
    bright_glyph = (hsv[..., 2] > 180) & (
        (hsv[..., 1] < 65) | ((hsv[..., 0] >= 14) & (hsv[..., 0] <= 36) & (hsv[..., 1] >= 80))
    )
    m_green = cv2.morphologyEx((green_bg.astype(np.uint8) * 255), cv2.MORPH_CLOSE, np.ones((7, 5), np.uint8))

    candidates: list[tuple[int, int, int, int]] = []
    for mask, kind in ((m_white, "white"), (m_yellow, "yellow"), (m_green, "green")):
        for c in cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]:
            x, y, w, h = cv2.boundingRect(c)
            min_fill = 0.68 if kind == "green" else 0.65
            if w < 22 or h < 14 or not (1.2 <= w / h <= 5.2) or cv2.contourArea(c) < min_fill * w * h:
                continue
            inner = gray[y + 2 : y + h - 2, x + 2 : x + w - 2]
            if inner.size == 0:
                continue
            if kind == "white":
                dark = float((inner < 110).mean())
                ok_contrast = 0.05 <= dark <= 0.55
            elif kind == "yellow":
                dark = float((inner < 115).mean())
                ok_contrast = (0.05 <= dark <= 0.55) and float(inner.std()) >= 20.0
            else:
                g_frac = float(green_bg[y + 2 : y + h - 2, x + 2 : x + w - 2].mean())
                b_frac = float(bright_glyph[y + 2 : y + h - 2, x + 2 : x + w - 2].mean())
                ok_contrast = g_frac >= 0.35 and (0.05 <= b_frac <= 0.55) and float(inner.std()) >= 24.0
            if ok_contrast:
                candidates.append((x + ox, y + oy, w, h))

    # Deduplicate overlapping boxes across masks (preferring larger plate envelope)
    out: list[tuple] = []
    for b in sorted(candidates, key=lambda b: -(b[2] * b[3])):
        if all(iou(b, k) < 0.35 for k in out):
            out.append(b)
    return out


# ---- Legacy Hershey template OCR (fallback only) ----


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
        out[ch] = cv[4 : h + 7, max(0, x0 - 1) : x1 + 2]
    return out


def _cap_height(scale: float) -> int:
    return cv2.getTextSize("0", FONT, scale, 1)[0][1]


def _decode_line(strip: np.ndarray, scale: float) -> list[dict]:
    g = _glyphs(scale)
    th = max(t.shape[0] for t in g.values())
    pad = np.full((max(strip.shape[0], th) + 4, strip.shape[1] + 8), 245, np.uint8)
    pad[2 : 2 + strip.shape[0], 4 : 4 + strip.shape[1]] = strip
    width = pad.shape[1]
    S = np.full((len(ALPHABET), width), -1.0, np.float32)
    for i, ch in enumerate(ALPHABET):
        t = g[ch]
        if t.shape[1] >= width:
            continue
        r = cv2.matchTemplate(pad, t, cv2.TM_CCOEFF_NORMED).max(0)
        S[i, : len(r)] = r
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
    vrn = "".join(chars)
    if vrn[:2] not in _INDIAN_STATE_CODES:
        return None
    return vrn, float(np.mean(scores))


def read_plate_template(crop: np.ndarray) -> tuple[str | None, float]:
    """Legacy Hershey-font template matcher (synthetic fallback only)."""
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
        lines = [_decode_line(gray[max(0, g[0] - 1) : g[-1] + 2], round(float(scale), 3)) for g in groups]
        res = _fsm(lines[0], lines[1])
        if res and res[1] > best[1]:
            best = res
    return best


def read_plate(crop: np.ndarray, engine: str = "auto") -> tuple[str | None, float]:
    """Read plate crop using RapidOCR (PP-OCRv4 ONNX) when available; never fall back to Hershey templates in auto."""
    if engine == "template":
        return read_plate_template(crop)
    if _RAPID_AVAILABLE and engine in ("auto", "rapidocr"):
        return read_plate_rapidocr(crop)
    if engine == "rapidocr":
        return None, 0.0
    return read_plate_template(crop)


def sharpness(img: np.ndarray) -> float:
    return float(cv2.Laplacian(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), cv2.CV_64F).var())


def anpr_for_track_with_boxes(
    frames: list[np.ndarray],
    obs: list[tuple[int, tuple]],
    min_conf: float = 0.82,
    engine: str = "auto",
) -> tuple[dict, list[tuple[int, tuple[int, int, int, int], tuple[int, int, int, int]]]]:
    """Read the plate of ONE (offending) track: top-3 sharpest plate crops, majority vote + verified boxes."""
    crops: list[tuple[float, np.ndarray, int, tuple[int, int, int, int], tuple[int, int, int, int]]] = []
    for f, box in obs:
        for p_box in locate_plates(frames[f], box)[:1]:
            px, py, pw, ph = p_box
            c = frames[f][py : py + ph, px : px + pw]
            if c.size > 0:
                crops.append((sharpness(c), c, int(f), p_box, box))
    crops.sort(key=lambda t: -t[0])
    votes: dict[str, list[float]] = {}
    matched_by_vrn: dict[str, list[tuple[int, tuple[int, int, int, int], tuple[int, int, int, int]]]] = {}
    for _, c, f_idx, p_box, v_box in crops[:3]:
        text, conf = read_plate(c, engine=engine)
        if text:
            votes.setdefault(text, []).append(conf)
            matched_by_vrn.setdefault(text, []).append((f_idx, p_box, v_box))
    used_engine = (
        "legacy synthetic-plate template OCR (fallback)" if engine == "template" else OCR_ENGINE
    )
    if not votes:
        return (
            dict(
                vrn=None,
                confidence=0.0,
                crops_considered=len(crops),
                engine=used_engine,
                status="HIT_AND_RUN_UNKNOWN_VRN",
            ),
            [],
        )
    text, confs = max(votes.items(), key=lambda kv: (len(kv[1]), float(np.mean(kv[1]))))
    mean_conf = float(np.mean(confs))
    n_votes = len(confs)
    if n_votes >= 2:
        conf = mean_conf
        ok = mean_conf >= min_conf
    else:
        req_single = min_conf if len(crops) == 1 else max(min_conf, 0.90)
        conf = mean_conf if mean_conf >= req_single else mean_conf * (1.0 / max(1, min(3, len(crops))))
        ok = mean_conf >= req_single
    return (
        dict(
            vrn=text if ok else None,
            confidence=round(conf, 3),
            crops_considered=len(crops),
            engine=used_engine,
            status="READ" if ok else "HIT_AND_RUN_UNKNOWN_VRN",
        ),
        matched_by_vrn.get(text, []) if ok else [],
    )


def anpr_for_track(
    frames: list[np.ndarray],
    obs: list[tuple[int, tuple]],
    min_conf: float = 0.82,
    engine: str = "auto",
) -> dict:
    """Read the plate of ONE (offending) track: top-3 sharpest plate crops, majority vote."""
    res, _ = anpr_for_track_with_boxes(frames, obs, min_conf=min_conf, engine=engine)
    return res
