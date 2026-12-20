"""ByteTrack-style two-stage IoU tracker with a constant-velocity Kalman filter per track."""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from .detector import Det


class KalmanCV:
    """Constant-velocity Kalman filter on a 2-D point: state [x, y, vx, vy]."""

    def __init__(self, x: float, y: float, dt: float, q: float = 30.0, r: float = 4.0) -> None:
        self.s = np.array([x, y, 0.0, 0.0])
        self.P = np.diag([r, r, 400.0, 400.0])
        self.F = np.eye(4)
        self.F[0, 2] = self.F[1, 3] = dt
        g = np.array([[dt * dt / 2, 0], [0, dt * dt / 2], [dt, 0], [0, dt]])
        self.Q = g @ g.T * q
        self.Hm = np.eye(2, 4)
        self.R = np.eye(2) * r

    def predict(self) -> np.ndarray:
        self.s = self.F @ self.s
        self.P = self.F @ self.P @ self.F.T + self.Q
        return self.s[:2]

    def update(self, x: float, y: float) -> None:
        z = np.array([x, y])
        S = self.Hm @ self.P @ self.Hm.T + self.R
        K = self.P @ self.Hm.T @ np.linalg.inv(S)
        self.s = self.s + K @ (z - self.Hm @ self.s)
        self.P = (np.eye(4) - K @ self.Hm) @ self.P


@dataclass
class Obs:
    frame: int
    box: tuple[int, int, int, int]
    area: float
    angle_dev: float
    conf: float
    cls: str = "object"


@dataclass
class Track:
    tid: int
    kf: KalmanCV
    box: tuple[int, int, int, int]
    obs: list[Obs] = field(default_factory=list)
    misses: int = 0
    cls: str = "object"

    def predicted_box(self) -> tuple[float, float, float, float]:
        x, y, w, h = self.box
        cx, cy = self.kf.s[:2]
        return cx - w / 2, cy - h / 2, w, h


def iou(a, b) -> float:
    ax, ay, aw, ah = a
    bx, by, bw, bh = b
    ix = max(0.0, min(ax + aw, bx + bw) - max(ax, bx))
    iy = max(0.0, min(ay + ah, by + bh) - max(ay, by))
    inter = ix * iy
    return inter / (aw * ah + bw * bh - inter + 1e-9)


def _greedy(tracks: list[Track], dets: list[Det], thr: float) -> tuple[list, list, list]:
    if not tracks or not dets:
        return [], list(range(len(tracks))), list(range(len(dets)))
    m = np.array([[iou(t.predicted_box(), d.box) for d in dets] for t in tracks])
    pairs, ut, ud = [], set(range(len(tracks))), set(range(len(dets)))
    for flat in np.argsort(-m, axis=None):
        i, j = divmod(int(flat), len(dets))
        if m[i, j] < thr:
            break
        if i in ut and j in ud:
            pairs.append((i, j))
            ut.discard(i)
            ud.discard(j)
    return pairs, sorted(ut), sorted(ud)


class ByteTrackLite:
    def __init__(self, fps: float, high: float = 0.5, birth: float = 0.45, max_age: int = 15) -> None:
        self.dt, self.high, self.birth, self.max_age = 1.0 / fps, high, birth, max_age
        self.active: list[Track] = []
        self.all: list[Track] = []
        self._next = 1

    def _assign(self, t: Track, d: Det, f: int) -> None:
        x, y, w, h = d.box
        t.kf.update(x + w / 2, y + h / 2)
        t.box, t.misses = d.box, 0
        if d.cls != "object":
            t.cls = d.cls
        t.obs.append(Obs(f, d.box, d.area, d.angle_dev, d.conf, d.cls))

    def step(self, f: int, dets: list[Det]) -> list[Track]:
        for t in self.active:
            t.kf.predict()
        hi = [d for d in dets if d.conf >= self.high]
        lo = [d for d in dets if d.conf < self.high]
        pairs, ut, ud = _greedy(self.active, hi, 0.15)  # stage 1: confident detections
        for i, j in pairs:
            self._assign(self.active[i], hi[j], f)
        rest = [self.active[i] for i in ut]
        pairs2, ut2, ud2 = _greedy(rest, lo, 0.3)  # stage 2: low-confidence rescue (ByteTrack)
        for i, j in pairs2:
            self._assign(rest[i], lo[j], f)
        for i in ut2:
            rest[i].misses += 1
        for j in ud:
            d = hi[j]
            if d.conf < self.birth:
                continue
            x, y, w, h = d.box
            t = Track(self._next, KalmanCV(x + w / 2, y + h / 2, self.dt), d.box, cls=d.cls)
            t.obs.append(Obs(f, d.box, d.area, d.angle_dev, d.conf, d.cls))
            self._next += 1
            self.active.append(t)
            self.all.append(t)
        # births from low-confidence blobs that are not near any track (e.g. a small ejected rider)
        for d in (lo[j] for j in ud2):
            if d.conf >= 0.4 and all(iou(t.predicted_box(), d.box) < 0.05 for t in self.active):
                x, y, w, h = d.box
                t = Track(self._next, KalmanCV(x + w / 2, y + h / 2, self.dt), d.box, cls=d.cls)
                t.obs.append(Obs(f, d.box, d.area, d.angle_dev, d.conf, d.cls))
                self._next += 1
                self.active.append(t)
                self.all.append(t)
        self.active = [t for t in self.active if t.misses <= self.max_age]
        return self.active
