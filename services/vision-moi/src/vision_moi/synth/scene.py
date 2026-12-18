"""Procedural NH-16 roadside-camera scene primitives (SYNTHETIC - stands in for CADP/CCD footage).

World frame: X metres along the carriageway (left->right), Y metres across it (0 = near edge line,
14 = far edge line, 4 x 3.5 m IRC:35 lanes). Image is 640x360. The same 4 lane-marking control
points are published to the analyzer as its IPM calibration (vision_moi/calibration.json).
"""

from __future__ import annotations

from dataclasses import dataclass, field

import cv2
import numpy as np

W, H = 640, 360
FONT = cv2.FONT_HERSHEY_SIMPLEX  # the synthetic plate font; ANPR templates are rendered with it
PLATE_SCALE_PER_PXM = 0.021  # Hershey font scale per (px per metre) at the plate's depth
CAM_Y = -12.0  # camera standoff from near edge (m), used for fog depth

WORLD_PTS = np.float32([[0, 0], [29, 0], [29, 14], [0, 14]])
IMG_PTS = np.float32([[0, 300], [640, 300], [552, 140], [88, 140]])
H_W2I = cv2.getPerspectiveTransform(WORLD_PTS, IMG_PTS)


def w2i(pts: np.ndarray) -> np.ndarray:
    p = np.asarray(pts, np.float64).reshape(-1, 1, 2)
    return cv2.perspectiveTransform(p, H_W2I).reshape(-1, 2)


def px_per_m(x: float, y: float) -> float:
    a, b = w2i(np.array([[x, y], [x + 1.0, y]]))
    return float(np.linalg.norm(b - a))


@dataclass
class Actor:
    kind: str  # car | truck | bus | auto3w | moto | rider | rider_prone
    color: tuple[int, int, int]
    length: float
    width: float
    height: float
    plate: str | None = None
    heading: int = 1  # +1 travels +X, -1 travels -X
    xs: np.ndarray = field(default_factory=lambda: np.zeros(0))
    ys: np.ndarray = field(default_factory=lambda: np.zeros(0))
    roll: np.ndarray | None = None  # degrees, image-plane tumble (rollover)
    lift: np.ndarray | None = None  # metres of vertical offset (pothole bounce / airborne rider)
    hazard_from: int | None = None  # frame index after which hazard lights blink
    visible_from: int = 0
    prone_from: int | None = None  # rider drawn lying down after this frame


SIZES = {
    "car": (4.4, 1.8, 1.5), "truck": (8.5, 2.5, 3.2), "bus": (11.0, 2.6, 3.1),
    "auto3w": (2.9, 1.4, 1.7), "moto": (2.0, 0.7, 1.1), "rider": (0.6, 0.5, 0.9),
}


def make_background(rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray]:
    """Static background + per-pixel ground depth (m) for fog."""
    img = np.zeros((H, W, 3), np.uint8)
    sky = np.linspace(235, 180, 110).astype(np.uint8)
    img[:110] = np.stack([sky, sky - 15, sky - 60], -1)[:, None, :]
    img[100:140] = (60, 105, 70)
    for x in range(0, W, 23):  # tree line
        r = int(rng.integers(10, 22))
        cv2.circle(img, (x + int(rng.integers(-5, 5)), 112), r, (40, 80 + int(rng.integers(0, 30)), 45), -1)
    img[140:] = (70, 120, 80)
    road = w2i(np.array([[-10, 0], [40, 0], [40, 14], [-10, 14]])).astype(np.int32)
    cv2.fillConvexPoly(img, road, (96, 98, 100))
    shoulder = w2i(np.array([[-10, -2.2], [40, -2.2], [40, 0], [-10, 0]])).astype(np.int32)
    cv2.fillConvexPoly(img, shoulder, (110, 125, 135))
    for y in (0.0, 14.0):
        a, b = w2i(np.array([[-10, y], [40, y]])).astype(int)
        cv2.line(img, tuple(a), tuple(b), (235, 235, 235), 2, cv2.LINE_AA)
    for y in (3.5, 7.0, 10.5):
        for x0 in np.arange(-10, 40, 7.5):
            a, b = w2i(np.array([[x0, y], [x0 + 3.0, y]])).astype(int)
            cv2.line(img, tuple(a), tuple(b), (225, 225, 225), 2, cv2.LINE_AA)
    noise = rng.normal(0, 4, img.shape)
    img = np.clip(img + noise, 0, 255).astype(np.uint8)
    # ground depth map via inverse homography (rows above horizon -> far)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    pts = np.stack([xx.ravel(), yy.ravel()], -1).reshape(-1, 1, 2)
    wp = cv2.perspectiveTransform(pts, np.linalg.inv(H_W2I)).reshape(H, W, 2)
    depth = np.hypot(wp[..., 0] - 14.5, wp[..., 1] - CAM_Y)
    depth[yy < 140] = 120.0
    return img, np.clip(depth, 5, 120).astype(np.float32)


def draw_face(img: np.ndarray, cx: int, cy: int, fw: int, skin=(120, 150, 200)) -> None:
    """Synthetic bystander face (Haar-detectable pattern) - exercises F-14 face blur."""
    fh = int(fw * 1.25)
    cv2.ellipse(img, (cx, cy), (fw // 2, fh // 2), 0, 0, 360, skin, -1, cv2.LINE_AA)
    cv2.ellipse(img, (cx, cy - fh // 2 + fh // 8), (fw // 2 + 1, fh // 5), 0, 180, 360, (30, 30, 40), -1)
    ex, ey = fw // 5, cy - fh // 10
    for s in (-1, 1):
        cv2.ellipse(img, (cx + s * ex, ey), (max(2, fw // 9), max(1, fw // 16)), 0, 0, 360, (40, 40, 50), -1)
        cv2.line(img, (cx + s * ex - fw // 8, ey - fw // 7), (cx + s * ex + fw // 8, ey - fw // 7),
                 (40, 40, 60), max(1, fw // 20))
    dark = tuple(int(c * 0.75) for c in skin)
    cv2.line(img, (cx, ey + 2), (cx, cy + fh // 8), dark, max(1, fw // 18))
    cv2.ellipse(img, (cx, cy + fh // 4), (fw // 6, max(1, fw // 18)), 0, 0, 360, (60, 60, 140), -1)


def draw_bystander(img: np.ndarray, cx: int, cy: int, fw: int, shirt) -> None:
    cv2.ellipse(img, (cx, cy + int(fw * 1.6)), (int(fw * 1.1), int(fw * 0.9)), 0, 180, 360, shirt, -1)
    cv2.rectangle(img, (cx - fw // 6, cy + fw // 2), (cx + fw // 6, cy + int(fw * 0.9)), (110, 140, 190), -1)
    draw_face(img, cx, cy, fw)


def plate_image(text: str, scale: float, lit: bool = True) -> np.ndarray:
    """Two-line Indian HSRP-style plate (line1 = state+RTO+series, line2 = 4 digits)."""
    l1, l2 = text[:-4], text[-4:]
    (w1, h1), _ = cv2.getTextSize(l1, FONT, scale, 1)
    pad = max(2, int(round(scale * 6)))
    lh = h1 + pad
    pw, ph = w1 + 2 * pad, 2 * lh + pad
    bg, fg = ((245, 245, 245), (10, 10, 10)) if lit else ((40, 40, 40), (12, 12, 12))
    p = np.full((ph, pw, 3), bg, np.uint8)
    cv2.putText(p, l1, (pad, pad + h1), FONT, scale, fg, 1, cv2.LINE_AA)
    (w2, _), _ = cv2.getTextSize(l2, FONT, scale, 1)
    cv2.putText(p, l2, ((pw - w2) // 2, pad + lh + h1), FONT, scale, fg, 1, cv2.LINE_AA)
    cv2.rectangle(p, (0, 0), (pw - 1, ph - 1), (20, 20, 20), 1)
    return p


def _rot(pts: np.ndarray, c: np.ndarray, deg: float) -> np.ndarray:
    t = np.deg2rad(deg)
    r = np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])
    return (pts - c) @ r.T + c


def vehicle_polys(a: Actor, i: int) -> tuple[list[tuple[np.ndarray, tuple]], np.ndarray, float]:
    """Return [(polygon, color)], anchor (side-face centre) and px/m for actor at frame i."""
    x, y = float(a.xs[i]), float(a.ys[i])
    s = px_per_m(x, y)
    lift = float(a.lift[i]) * s if a.lift is not None else 0.0
    if a.kind == "rider" and a.prone_from is not None and i >= a.prone_from:
        L, Wd, Hh = 1.7, 0.6, 0.35
    else:
        L, Wd, Hh = a.length, a.width, a.height
    fp = w2i(np.array([[x - L / 2, y - Wd / 2], [x + L / 2, y - Wd / 2],
                       [x + L / 2, y + Wd / 2], [x - L / 2, y + Wd / 2]]))
    fp[:, 1] -= lift
    up = np.array([0.0, -Hh * s])
    side = np.array([fp[0], fp[1], fp[1] + up, fp[0] + up])
    top = np.array([fp[0] + up, fp[1] + up, fp[2] + up, fp[3] + up])
    c = side.mean(0)
    roll = float(a.roll[i]) if a.roll is not None else 0.0
    col = np.array(a.color, float)
    top_col = tuple(int(v) for v in (col if abs(roll) % 360 < 100 or abs(roll) % 360 > 260 else col * 0.35))
    side_col = tuple(int(v) for v in col * 0.72)
    polys = [(fp.copy(), (55, 58, 60))]  # contact shadow
    polys += [(_rot(top, c, roll), top_col), (_rot(side, c, roll), side_col)]
    if a.kind in ("car", "bus", "truck", "auto3w"):
        win = np.array([side[0] + (side[1] - side[0]) * 0.2 + up * 0.55, side[1] - (side[1] - side[0]) * 0.15
                        + up * 0.55, side[1] - (side[1] - side[0]) * 0.15 + up * 0.9,
                        side[0] + (side[1] - side[0]) * 0.2 + up * 0.9])
        polys.append((_rot(win, c, roll), (70, 60, 50)))
    return polys, _rot(c[None], c, roll)[0], s


def draw_actor(img: np.ndarray, depth: np.ndarray, a: Actor, i: int, night: bool, fps: float,
               lights: list) -> None:
    if i < a.visible_from:
        return
    polys, anchor, s = vehicle_polys(a, i)
    dist = float(np.hypot(a.xs[i] - 14.5, a.ys[i] - CAM_Y))
    for poly, color in polys:
        p = poly.astype(np.int32)
        cv2.fillConvexPoly(img, p, color, cv2.LINE_AA)
        cv2.fillConvexPoly(depth, p, dist)
    if a.kind == "rider" and (a.prone_from is None or i < a.prone_from):
        hc = (polys[1][0][:, 0].mean(), polys[1][0][:, 1].min() - 0.15 * s)
        cv2.circle(img, (int(hc[0]), int(hc[1])), max(2, int(0.14 * s)), (30, 30, 30), -1)  # helmet
    roll = float(a.roll[i]) if a.roll is not None else 0.0
    if a.plate and abs(roll) < 12:
        scale = PLATE_SCALE_PER_PXM * s
        p = plate_image(a.plate, scale, lit=not night)
        ph, pw = p.shape[:2]
        x0, y0 = int(anchor[0] - pw / 2), int(anchor[1] - ph / 2 + 0.25 * a.height * s)
        if 0 <= x0 and x0 + pw < W and 0 <= y0 and y0 + ph < H:
            img[y0:y0 + ph, x0:x0 + pw] = p
    side = polys[2][0]
    front, rear = (side[1], side[0]) if a.heading > 0 else (side[0], side[1])
    if a.kind not in ("rider",):
        if night:
            lights.append((tuple(int(v) for v in front - [0, 0.35 * a.height * s]), "head", s))
            lights.append((tuple(int(v) for v in rear - [0, 0.45 * a.height * s]), "tail", s))
        if a.hazard_from is not None and i >= a.hazard_from and int(i / fps * 3) % 2 == 0:
            for pt in (front, rear):
                lights.append((tuple(int(v) for v in pt - [0, 0.4 * a.height * s]), "hazard", s))
