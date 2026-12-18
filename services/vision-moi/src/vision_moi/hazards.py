"""Fire / smoke heuristic around the crash site (HSV colour + temporal behaviour).

Flame: orange/yellow high-saturation pixels that are NEW relative to the pre-impact frame, persistent
(never drop to ~0, unlike blinking hazard lights) yet flickering (unlike a parked orange vehicle).
Smoke: low-saturation grey region that GROWS over the post-impact window.
Heuristic only; validated on synthetic overlays, not on real fires.
"""

from __future__ import annotations

import cv2
import numpy as np


def _roi(frame: np.ndarray, box: tuple[int, int, int, int]) -> np.ndarray:
    x, y, w, h = box
    gx, gy = w // 2, h
    return frame[max(0, y - gy):y + h + gy // 3, max(0, x - gx):x + w + gx]


def fire_smoke(frames: list[np.ndarray], box: tuple[int, int, int, int] | None, f0: int | None,
               fps: float) -> dict:
    if box is None or f0 is None:
        return dict(fire_smoke_flag=False, flame_frac=0.0, smoke_growth=0.0)
    base = _roi(frames[max(0, f0 - int(0.5 * fps))], box)
    hb = cv2.cvtColor(base, cv2.COLOR_BGR2HSV)
    flame_base = (hb[..., 0] >= 5) & (hb[..., 0] <= 25) & (hb[..., 1] > 150) & (hb[..., 2] > 190)
    flame, smoke = [], []
    for i in range(f0 + int(0.5 * fps), len(frames), 2):
        r = _roi(frames[i], box)
        if r.shape != base.shape:
            continue
        hsv = cv2.cvtColor(r, cv2.COLOR_BGR2HSV)
        fl = (hsv[..., 0] >= 5) & (hsv[..., 0] <= 25) & (hsv[..., 1] > 150) & (hsv[..., 2] > 190)
        flame.append(float((fl & ~flame_base).mean()))
        diff = cv2.absdiff(cv2.cvtColor(r, cv2.COLOR_BGR2GRAY), cv2.cvtColor(base, cv2.COLOR_BGR2GRAY))
        sm = (hsv[..., 1] < 35) & (hsv[..., 2] > 110) & (hsv[..., 2] < 235) & (diff > 25)
        smoke.append(float(sm.mean()))
    if len(flame) < 4:
        return dict(fire_smoke_flag=False, flame_frac=0.0, smoke_growth=0.0)
    fa = np.array(flame)
    med = float(np.median(fa))
    flame_flag = med > 0.02 and fa.min() > 0.5 * med and fa.std() > 0.08 * med
    q = max(1, len(smoke) // 4)
    growth = float(np.mean(smoke[-q:]) - np.mean(smoke[:q]))
    return dict(fire_smoke_flag=bool(flame_flag or growth > 0.12), flame_frac=round(med, 4),
                smoke_growth=round(growth, 4))
