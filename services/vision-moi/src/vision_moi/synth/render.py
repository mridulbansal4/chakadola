"""Render a synthetic clip (frames + ground truth) for a scenario x condition x seed.

SYNTHETIC: these clips stand in for CADP / CarCrashDataset / UVH-26 footage that requires manual
academic access. Nothing rendered here is real-world evidence of accuracy.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import cv2
import numpy as np

from .scenarios import SCENARIOS, background_traffic
from .scene import H, W, draw_actor, draw_bystander, make_background

CONDITIONS = ("DAY", "NIGHT_GLARE", "MONSOON_RAIN", "DENSE_FOG")


@dataclass
class ClipSpec:
    clip_id: str
    scenario: str
    condition: str = "DAY"
    seed: int = 0
    fps: float = 15.0
    duration_s: float = 8.0
    plate: str | None = None  # offending-vehicle plate (None -> random)
    bystanders: list[tuple[int, int, int]] = field(default_factory=lambda: [(596, 300, 34)])
    glare: float = 1.0  # NIGHT_GLARE bloom strength multiplier
    fog_visibility_m: float = 22.0  # DENSE_FOG meteorological visibility
    rain_density: int = 380
    bg_traffic: int = 2


def _bloom(canvas: np.ndarray, pt, radius: float, color, gain: float) -> None:
    r = max(2, int(radius))
    x0, y0, x1, y1 = pt[0] - 3 * r, pt[1] - 3 * r, pt[0] + 3 * r + 1, pt[1] + 3 * r + 1
    yy, xx = np.mgrid[y0:y1, x0:x1]
    g = np.exp(-((xx - pt[0]) ** 2 + (yy - pt[1]) ** 2) / (2.0 * r * r)) * gain
    cx0, cy0, cx1, cy1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
    if cx0 >= cx1 or cy0 >= cy1:
        return
    sub = g[cy0 - y0:cy1 - y0, cx0 - x0:cx1 - x0, None] * np.array(color, np.float32)[None, None]
    canvas[cy0:cy1, cx0:cx1] += sub


def _apply_condition(img, depth, lights, spec: ClipSpec, rng, i: int) -> np.ndarray:
    f = img.astype(np.float32)
    c = spec.condition
    if c == "NIGHT_GLARE":
        f *= 0.2
        add = np.zeros_like(f)
        for pt, kind, s in lights:
            if kind == "head":
                _bloom(add, pt, 0.45 * s * spec.glare, (255, 250, 235), 1.4)
                _bloom(add, pt, 1.6 * s * spec.glare, (200, 210, 230), 0.35 * spec.glare)
            elif kind == "tail":
                _bloom(add, pt, 0.18 * s, (40, 40, 255), 0.9)
            else:
                _bloom(add, pt, 0.3 * s, (0, 170, 255), 1.1)
        f += add * 255.0 / 255.0
        f += rng.normal(0, 6, f.shape)
    elif c == "MONSOON_RAIN":
        gray = f.mean(-1, keepdims=True)
        f = 0.6 * f + 0.4 * gray
        f = f * 0.68 + 22
        road = (depth < 60)[..., None]  # wet-road reflections of objects above
        shifted = np.roll(f, 10, axis=0)
        f = np.where(road, f * 0.85 + cv2.GaussianBlur(shifted, (0, 0), 2) * 0.15, f)
        streaks = np.zeros(f.shape[:2], np.float32)
        for _ in range(spec.rain_density):
            x, y = int(rng.integers(0, W)), int(rng.integers(0, H))
            ln = int(rng.integers(7, 16))
            cv2.line(streaks, (x, y), (x + ln // 4, y + ln), 1.0, 1)
        f += streaks[..., None] * 55
        f += rng.normal(0, 5, f.shape)
    elif c == "DENSE_FOG":
        beta = 3.0 / spec.fog_visibility_m  # Koschmieder: contrast 5% at visibility
        t = np.exp(-beta * depth)[..., None]
        f = f * t + 205.0 * (1 - t)
        f += rng.normal(0, 3, f.shape)
    else:
        f += rng.normal(0, 3, f.shape)
    return np.clip(f, 0, 255).astype(np.uint8)


def render(spec: ClipSpec) -> tuple[list[np.ndarray], dict]:
    rng = np.random.default_rng(spec.seed)
    n = int(round(spec.duration_s * spec.fps))
    t = np.arange(n) / spec.fps
    bg, depth0 = make_background(rng)
    night = spec.condition == "NIGHT_GLARE"
    actors, truth = SCENARIOS[spec.scenario](rng, t, spec.fps, spec.plate, night=night)
    if spec.scenario not in ("dense_traffic",):
        actors += background_traffic(rng, t, lanes=(4,), n=spec.bg_traffic)
    shake = np.zeros((n, 2))
    if truth.get("shake_t0") is not None:
        d = np.clip(t - truth["shake_t0"], 0, None)
        amp = np.where(t >= truth["shake_t0"], 6.0 * np.exp(-d / 0.4), 0.0)
        shake = rng.normal(0, 1, (n, 2)) * amp[:, None]
    frames = []
    for i in range(n):
        img, depth = bg.copy(), depth0.copy()
        lights: list = []
        for a in sorted(actors, key=lambda a: -float(a.ys[i])):
            draw_actor(img, depth, a, i, night, spec.fps, lights)
        for k, (cx, cy, fw) in enumerate(spec.bystanders):
            draw_bystander(img, cx, cy, fw, ((60, 60, 160), (150, 80, 40), (40, 130, 60))[k % 3])
            depth[max(0, cy - fw): min(H, cy + 3 * fw), max(0, cx - fw * 2): min(W, cx + fw * 2)] = 6.0
        out = _apply_condition(img, depth, lights, spec, rng, i)
        if np.abs(shake[i]).sum() > 0.1:
            m = np.float32([[1, 0, shake[i, 0]], [0, 1, shake[i, 1]]])
            out = cv2.warpAffine(out, m, (W, H), borderMode=cv2.BORDER_REPLICATE)
        frames.append(out)
    if truth["is_crash"]:
        truth["delta_v_kmh"] = _measured_protocol_dv(actors[0], t, truth["t0_s"], spec.fps)
    truth.update(bg_plate=_bg_plate(spec, bg, depth0))
    truth.update(clip_id=spec.clip_id, scenario=spec.scenario, condition=spec.condition, seed=spec.seed,
                 fps=spec.fps, n_frames=n, n_faces=len(spec.bystanders), synthetic=True)
    return frames, truth


def _measured_protocol_dv(a, t: np.ndarray, t0: float, fps: float) -> float:
    """Ground-truth delta-v under the same protocol M-02 uses: pre-impact speed minus speed 0.55 s after
    the onset (first instant below 80% of pre-impact speed) - see kinematics.py."""
    v = np.hypot(np.gradient(a.xs) * fps, np.gradient(a.ys) * fps)
    pre = float(np.interp(t0 - 0.3, t, v))
    onset_idx = np.where((t >= t0 - 0.5) & (v < 0.8 * pre))[0]
    onset = float(t[onset_idx[0]]) if len(onset_idx) else t0
    return round((pre - float(np.interp(onset + 0.55, t, v))) * 3.6, 1)


def _bg_plate(spec: ClipSpec, bg: np.ndarray, depth0: np.ndarray) -> np.ndarray:
    """Empty-road reference plate under the same condition (what an always-on edge box learns over
    minutes of footage before the incident). Median of 7 actor-free renders removes rain/noise."""
    rng = np.random.default_rng(spec.seed + 7919)
    outs = []
    for _ in range(7):
        img, depth = bg.copy(), depth0.copy()
        for k, (cx, cy, fw) in enumerate(spec.bystanders):
            draw_bystander(img, cx, cy, fw, ((60, 60, 160), (150, 80, 40), (40, 130, 60))[k % 3])
            depth[max(0, cy - fw): min(H, cy + 3 * fw), max(0, cx - fw * 2): min(W, cx + fw * 2)] = 6.0
        outs.append(_apply_condition(img, depth, [], spec, rng, 0))
    return np.median(np.stack(outs), axis=0).astype(np.uint8)


def write_mp4(frames: list[np.ndarray], path: Path, fps: float) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    vw = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"mp4v"), fps, (W, H))
    if not vw.isOpened():
        raise RuntimeError(f"cannot open VideoWriter for {path}")
    for f in frames:
        vw.write(f)
    vw.release()
