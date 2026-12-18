"""Deterministic actor trajectories + ground truth for the synthetic scenarios (SYNTHETIC DATA)."""

from __future__ import annotations

import string

import numpy as np

from .scene import SIZES, Actor

LANES = {1: (1.75, 1), 2: (5.25, 1), 3: (8.75, -1), 4: (12.25, -1)}  # Y centre, heading
COLORS = [(40, 40, 170), (170, 90, 30), (200, 200, 205), (30, 120, 40), (60, 60, 60), (150, 30, 120),
          (20, 160, 200), (210, 170, 120)]


def rand_plate(rng: np.random.Generator) -> str:
    L = string.ascii_uppercase.replace("I", "").replace("O", "")
    return f"OD{rng.integers(1, 35):02d}{''.join(rng.choice(list(L), 2))}{rng.integers(1000, 9999)}"


def _actor(kind: str, rng, plate: str | None = "auto", color=None, heading: int = 1) -> Actor:
    L, Wd, Hh = SIZES[kind]
    c = color or tuple(int(v) for v in COLORS[int(rng.integers(len(COLORS)))])
    p = rand_plate(rng) if plate in ("auto", None) else plate
    return Actor(kind, c, L, Wd, Hh, plate=None if kind in ("moto", "rider") else p, heading=heading)


def _integrate(t: np.ndarray, x_at_t0: float, t0: float, v_pre: float, v_post) -> np.ndarray:
    """Position along X (heading +) with constant v_pre before t0 and v_post(dt) after."""
    xs = x_at_t0 - v_pre * (t0 - t)
    post = t >= t0
    if post.any():
        tp = t[post] - t0
        dt = np.diff(np.concatenate([[0.0], tp]))
        xs[post] = x_at_t0 + np.cumsum(np.array([v_post(s) for s in tp]) * dt)
    return xs


def cruise(rng, t, kind: str, lane: int, v: float, x_at_0: float, heading=None) -> Actor:
    y, hd = LANES[lane]
    hd = heading or hd
    a = _actor(kind, rng, heading=hd)
    a.xs = x_at_0 + hd * v * t
    a.ys = np.full_like(t, y)
    return a


def background_traffic(rng, t, lanes=(4,), n=2) -> list[Actor]:
    out = []
    for k in range(n):
        lane = int(rng.choice(lanes))
        v = rng.uniform(10, 18)
        x0 = 34 + k * rng.uniform(25, 45) if LANES[lane][1] < 0 else -6 - k * rng.uniform(25, 45)
        out.append(cruise(rng, t, str(rng.choice(["car", "truck", "bus"])), lane, v, x0))
    return out


def rear_end(rng, t, fps, plate, lane=None, night=False):
    lane = lane or int(rng.choice([1, 2]))
    y = LANES[lane][0]
    t0, x_imp = rng.uniform(1.8, 2.4), rng.uniform(13, 18)
    v1, v2 = rng.uniform(18, 22), rng.uniform(4, 7)
    s = _actor("car", rng, plate)
    s.ys = np.full_like(t, y)
    vp0 = v1 * rng.uniform(0.1, 0.16)
    s.xs = _integrate(t, x_imp - s.length / 2, t0, v1, lambda d: vp0 * np.exp(-d / 0.25))
    v_push = v2 + 0.45 * (v1 - v2)
    struck = _actor(str(rng.choice(["truck", "car"])), rng)
    struck.ys = np.full_like(t, y)
    struck.xs = _integrate(t, x_imp + struck.length / 2, t0, v2, lambda d: v_push * max(0.0, 1 - d / 1.1))
    hz = int((t0 + 1.0) * fps)
    s.hazard_from = struck.hazard_from = hz
    dv = max(v1 - vp0 * np.exp(-0.5 / 0.25), v_push * (1 - 0.5 / 1.1) - v2) * 3.6
    truth = dict(is_crash=True, t0_s=t0, delta_v_kmh=round(float(dv), 1), offending_plate=s.plate,
                 ejection=False, rollover=False, impact_x=x_imp, lane=lane)
    return [s, struck], truth


def ejection(rng, t, fps, plate, lane=1, night=False):
    y = LANES[lane][0]
    t0, x_imp = rng.uniform(1.9, 2.3), rng.uniform(11, 14)
    v1, v2 = rng.uniform(17, 20), rng.uniform(6, 8)
    car = _actor("car", rng, plate)
    car.ys = np.full_like(t, y)
    vp0 = v1 * 0.12
    car.xs = _integrate(t, x_imp - car.length / 2, t0, v1, lambda d: vp0 * np.exp(-d / 0.3))
    moto = _actor("moto", rng, color=(30, 30, 140))
    moto.ys = np.full_like(t, y)
    vm = v2 + 0.5 * (v1 - v2)
    moto.xs = _integrate(t, x_imp + moto.length / 2, t0, v2, lambda d: vm * max(0.0, 1 - d / 0.6))
    rider = _actor("rider", rng, color=(150, 110, 40))
    eject_fwd, eject_lat = rng.uniform(4.4, 5.4), rng.uniform(2.2, 2.6)
    tf = 0.7
    def rider_v(d):  # forward relative to bike start, decaying slide
        return (eject_fwd * 2 / tf) * max(0.0, 1 - d / tf)
    rider.xs = _integrate(t, x_imp + moto.length / 2, t0, v2, rider_v)
    frac = np.clip((t - t0) / 0.45, 0, 1)
    rider.ys = y - eject_lat * (1 - (1 - frac) ** 2)
    rider.lift = np.where(t < t0, 0.55, 0.55 + 0.6 * np.sin(np.pi * frac) - 0.55 * frac)
    rider.prone_from = int((t0 + 0.45) * fps) + 1
    car.hazard_from = int((t0 + 1.0) * fps)
    sep = float(np.hypot(rider.xs[-1] - moto.xs[-1], rider.ys[-1] - moto.ys[-1]))
    dv = (v1 - vp0 * np.exp(-0.5 / 0.3)) * 3.6
    truth = dict(is_crash=True, t0_s=t0, delta_v_kmh=round(float(dv), 1), offending_plate=car.plate,
                 ejection=True, ejection_distance_m=round(sep, 2), rollover=False, impact_x=x_imp, lane=lane)
    return [car, moto, rider], truth


def rollover(rng, t, fps, plate, lane=2, night=False):
    y = LANES[lane][0]
    t0, x_imp, v = rng.uniform(1.8, 2.3), rng.uniform(12, 17), rng.uniform(19, 22)
    car = _actor("car", rng, plate)
    car.xs = _integrate(t, x_imp, t0, v, lambda d: v * max(0.0, 1 - d / 1.4))
    frac = np.clip((t - t0) / 1.0, 0, 1)
    car.roll = 180.0 * (3 * frac**2 - 2 * frac**3)
    car.ys = y + 0.9 * frac
    car.hazard_from = None
    dv = (v - v * (1 - 0.5 / 1.4)) * 3.6
    truth = dict(is_crash=True, t0_s=t0, delta_v_kmh=round(float(dv), 1), offending_plate=car.plate,
                 ejection=False, rollover=True, impact_x=x_imp, lane=lane)
    return [car], truth


def pothole(rng, t, fps, plate, lane=1, night=False):
    t0, x_p = rng.uniform(1.8, 2.6), rng.uniform(10, 16)
    v = rng.uniform(12, 15)
    truck = _actor(str(rng.choice(["truck", "bus"])), rng, plate)
    truck.ys = np.full_like(t, LANES[lane][0])
    truck.xs = _integrate(t, x_p, t0, v, lambda d: v * (1 - 0.15 * np.exp(-d / 0.5)))
    d = np.clip(t - t0, 0, None)
    truck.lift = np.where(t >= t0, 0.28 * np.exp(-d / 0.3) * np.sin(2 * np.pi * 2.5 * d), 0.0)
    car = cruise(rng, t, "car", 2, rng.uniform(15, 19), -20)
    truth = dict(is_crash=False, t0_s=t0, delta_v_kmh=0.0, offending_plate=None, ejection=False,
                 rollover=False, shake_t0=t0, lane=lane)
    return [truck, car], truth


def dense_traffic(rng, t, fps, plate, night=False):
    actors = []
    for lane in (1, 2, 3, 4):
        v = rng.uniform(4.5, 10.0)
        hd = LANES[lane][1]
        x = -4.0 if hd > 0 else 33.0
        phase = rng.uniform(0, 6)
        for _ in range(int(rng.integers(4, 6))):
            kind = str(rng.choice(["moto", "auto3w", "car", "car", "truck"]))
            a = cruise(rng, t, kind, lane, v, x)
            a.xs = a.xs + hd * 0.25 * v * np.sin(2 * np.pi * 0.15 * t + phase)
            actors.append(a)
            x -= hd * (a.length + rng.uniform(4.0, 7.0))
    truth = dict(is_crash=False, t0_s=None, delta_v_kmh=0.0, offending_plate=None, ejection=False,
                 rollover=False)
    return actors, truth


SCENARIOS = {"rear_end": rear_end, "ejection": ejection, "rollover": rollover, "pothole": pothole,
             "dense_traffic": dense_traffic}
