"""Physically-motivated SYNTHETIC smartphone IMU + audio-RMS traces for M-03 (stands in for Kaggle Crash
IMU / Figshare South-Asian road-anomaly / MIVIA audio, which require manual download).

Window: 4.0 s @ 50 Hz = 200 samples, wake trigger (peak resultant g) at sample 50 (1 s pre, 3 s post).
Channels: ax, ay, az [g, specific force incl. gravity], gx, gy, gz [rad/s], audio_rms [0..1].
Vehicle frame x=forward, y=left, z=up; a random phone orientation is applied per sample.
"""

from __future__ import annotations

import numpy as np

HZ, N, TRIG = 50, 200, 50
CLASSES = ["CRASH", "POTHOLE_OR_SPEEDBUMP", "PHONE_DROP", "NORMAL"]
T = np.arange(N) / HZ


def _rot(rng) -> np.ndarray:
    q = rng.normal(size=4)
    q /= np.linalg.norm(q)
    w, x, y, z = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def _ride(rng, amp: float) -> np.ndarray:
    """Road/engine vibration: sum of 4-18 Hz harmonics + broadband noise (vehicle frame, g)."""
    out = np.zeros((N, 3))
    for _ in range(4):
        f, ph = rng.uniform(4, 18), rng.uniform(0, 2 * np.pi)
        out += np.outer(np.sin(2 * np.pi * f * T + ph), rng.uniform(0.2, 1.0, 3) * [0.4, 0.4, 1.0])
    return amp * (out / 2.0 + rng.normal(0, 0.3, (N, 3)))


def _pulse(center: int, width: int) -> np.ndarray:
    p = np.zeros(N)
    lo, hi = max(0, center - width // 2), min(N, center + width - width // 2)
    p[lo:hi] = np.sin(np.linspace(0, np.pi, hi - lo + 2)[1:-1])
    return p


def _finish(acc_v, gyro_v, audio, rng, R=None, R_post=None, change_at=None):
    R = _rot(rng) if R is None else R
    g = np.array([0, 0, 1.0])
    acc = (acc_v + g) @ R.T
    gyr = gyro_v @ R.T
    if R_post is not None:  # phone re-oriented (fell in cabin / on the floor)
        acc[change_at:] = (acc_v[change_at:] + g) @ R_post.T
        gyr[change_at:] = gyro_v[change_at:] @ R_post.T
    acc += rng.normal(0, 0.01, acc.shape)
    gyr += rng.normal(0, 0.01, gyr.shape)
    return np.concatenate([acc, gyr, np.clip(audio, 0, 1)[:, None]], 1).T.astype(np.float32)


def crash(rng) -> np.ndarray:
    acc, gyr = _ride(rng, rng.uniform(0.05, 0.25)), rng.normal(0, 0.05, (N, 3))
    peak = rng.uniform(6.5, 25.0)
    width = int(rng.integers(3, 8))  # 60-150 ms impulse
    ang = rng.uniform(0, 2 * np.pi) if rng.random() < 0.35 else np.pi + rng.normal(0, 0.4)  # mostly frontal
    pulse = _pulse(TRIG, width)
    acc[:, 0] += peak * np.cos(ang) * pulse
    acc[:, 1] += peak * np.sin(ang) * pulse
    acc[:, 2] += rng.uniform(0.5, 5.0) * rng.choice([-1, 1]) * _pulse(TRIG + 1, width)
    gyr += np.outer(_pulse(TRIG + 2, width + 4), rng.normal(0, 1, 3)) * rng.uniform(3, 15)
    slide = int(rng.uniform(0, 1.0) * HZ)  # post-impact slide / tumble before rest
    end = TRIG + width + slide
    acc[TRIG + width:end] = rng.normal(0, rng.uniform(0.1, 0.6), (end - TRIG - width, 3))
    if rng.random() < 0.3:  # rollover: sustained rotation
        gyr[TRIG:end + 10] += rng.normal(0, 1, 3) * rng.uniform(2, 6)
    idle = rng.uniform(0.003, 0.04)  # velocity collapse: ride vibration stops, maybe engine idle
    acc[end:] = idle * rng.normal(0, 1, (N - end, 3))
    gyr[end:] = rng.normal(0, 0.02, (N - end, 3))
    audio = rng.uniform(0.05, 0.3) + rng.normal(0, 0.02, N)
    audio[TRIG:] = rng.uniform(0.6, 1.0) * np.exp(-np.arange(N - TRIG) / (rng.uniform(0.2, 0.6) * HZ))
    audio[TRIG:] += rng.uniform(0.02, 0.15)
    R = _rot(rng)
    return _finish(acc, gyr, audio, rng, R, _rot(rng) if rng.random() < 0.5 else None, end)


def pothole(rng) -> np.ndarray:
    acc, gyr = _ride(rng, rng.uniform(0.05, 0.3)), rng.normal(0, 0.05, (N, 3))
    width = int(rng.integers(2, 6))
    acc[:, 2] += rng.uniform(3.0, 9.0) * _pulse(TRIG, width)
    hz_peak = rng.uniform(0.5, 5.5)  # hard negatives: sizeable horizontal component too
    ang = rng.uniform(0, 2 * np.pi)
    acc[:, 0] += hz_peak * np.cos(ang) * _pulse(TRIG + 1, width)
    acc[:, 1] += hz_peak * np.sin(ang) * _pulse(TRIG + 1, width)
    if rng.random() < 0.5:  # rear axle second hit ~0.2-0.4 s later
        acc[:, 2] += rng.uniform(1.5, 5.0) * _pulse(TRIG + int(rng.integers(10, 20)), width)
    d = np.clip(T - TRIG / HZ, 0, None)
    acc[:, 2] += (T >= TRIG / HZ) * rng.uniform(0.3, 1.2) * np.exp(-d / 0.4) * np.sin(2 * np.pi * rng.uniform(1, 3) * d)
    gyr[:, 1] += rng.uniform(1, 4) * _pulse(TRIG + 1, width + 3)
    audio = rng.uniform(0.05, 0.3) + rng.normal(0, 0.02, N)
    audio += rng.uniform(0.3, 0.7) * _pulse(TRIG, int(rng.integers(3, 6)))
    return _finish(acc, gyr, audio, rng)


def phone_drop(rng) -> np.ndarray:
    acc = rng.normal(0, rng.uniform(0.005, 0.02), (N, 3))  # hand tremor, no vehicle vibration
    gyr = rng.normal(0, 0.05, (N, 3))
    ff = int(rng.uniform(0.25, 0.45) * HZ)
    acc[TRIG - ff:TRIG] = -np.array([0, 0, 1.0]) + rng.normal(0, 0.03, (ff, 3))  # free fall: ~0 g
    gyr[TRIG - ff:TRIG] += rng.normal(0, 1, 3) * rng.uniform(2, 10)
    width = int(rng.integers(1, 3))
    dirv = rng.normal(size=3)
    dirv /= np.linalg.norm(dirv)
    acc += np.outer(_pulse(TRIG, width + 1), dirv) * rng.uniform(5, 20)
    for b in range(int(rng.integers(0, 3))):  # bounces
        acc += np.outer(_pulse(TRIG + 6 + 7 * b, 2), rng.normal(size=3)) * rng.uniform(1, 4)
    acc[TRIG + 25:] = rng.normal(0, 0.004, (N - TRIG - 25, 3))
    gyr[TRIG + 25:] = rng.normal(0, 0.01, (N - TRIG - 25, 3))
    audio = rng.uniform(0.02, 0.2) + rng.normal(0, 0.02, N)
    audio += rng.uniform(0.3, 0.8) * _pulse(TRIG, 2)
    return _finish(acc, gyr, audio, rng, _rot(rng), _rot(rng), TRIG)


def normal(rng) -> np.ndarray:
    kind = rng.integers(0, 3)
    if kind == 0:  # driving incl. harsh braking + small bumps (sub-wake to ~3 g)
        acc, gyr = _ride(rng, rng.uniform(0.05, 0.3)), rng.normal(0, 0.08, (N, 3))
        acc[:, 0] -= rng.uniform(0, 0.9) * _pulse(int(rng.integers(20, 180)), int(rng.integers(30, 90)))
        acc[:, 2] += rng.uniform(0.5, 2.5) * _pulse(TRIG, int(rng.integers(2, 6)))
    elif kind == 1:  # walking / running with phone
        f = rng.uniform(1.6, 3.0)
        acc = np.outer(np.abs(np.sin(np.pi * f * T)) ** 3, [0.2, 0.1, 1.0]) * rng.uniform(0.6, 1.8)
        acc += rng.normal(0, 0.05, (N, 3))
        gyr = rng.normal(0, 0.3, (N, 3))
    else:  # phone set down hard on a table
        acc = rng.normal(0, 0.01, (N, 3))
        acc[:, 2] += rng.uniform(1.0, 3.0) * _pulse(TRIG, 2)
        gyr = rng.normal(0, 0.05, (N, 3))
    audio = rng.uniform(0.02, 0.35) + rng.normal(0, 0.03, N)
    return _finish(acc, gyr, audio, rng)


GENS = [crash, pothole, phone_drop, normal]


def dataset(n_per_class: int, seed: int) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    X, y = [], []
    for c, gen in enumerate(GENS):
        for _ in range(n_per_class):
            X.append(gen(rng))
            y.append(c)
    return np.stack(X), np.array(y)
