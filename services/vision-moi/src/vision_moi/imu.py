"""M-03 crash gate: tiny dilated 1D-TCN (ONNX, onnxruntime only) fused with a deterministic physics gate.

Final CRASH requires BOTH  P(CRASH) >= 0.82  AND the physics gate (MODELS.md section 3.3, R-08):
wake (peak resultant >= 2.4 g) AND moving-before (ride vibration in the pre-impact second) AND
velocity collapse (horizontal impulse delta-v >= 8 km/h followed by post-impact stillness).
"""

from __future__ import annotations

import time
from functools import lru_cache

import numpy as np

from .config import IMU_MODEL_PATH
from .imu_synth import CLASSES, HZ, TRIG, N

P_CRASH_MIN = 0.82
WAKE_G = 2.4
MAX_IMU_SAMPLES = 12_000
MIN_SAMPLE_HZ = 10.0
MAX_SAMPLE_HZ = 2000.0


def preprocess(accel, gyro, audio_rms, sample_hz: float) -> np.ndarray:
    """Resample to 50 Hz and cut a 4 s window with the peak resultant at sample 50. Returns [7, 200]."""
    hz_val = float(sample_hz)
    if not np.isfinite(hz_val) or not (MIN_SAMPLE_HZ <= hz_val <= MAX_SAMPLE_HZ):
        raise ValueError(f"sample_hz must be finite and within [{MIN_SAMPLE_HZ}, {MAX_SAMPLE_HZ}]")
    a = np.asarray(accel, np.float64)
    g = np.asarray(gyro, np.float64)
    if a.ndim != 2 or a.shape[1] != 3 or g.ndim != 2 or g.shape[1] != 3:
        raise ValueError("accel and gyro must have shape [N, 3]")
    if len(a) > MAX_IMU_SAMPLES or len(g) > MAX_IMU_SAMPLES:
        raise ValueError(f"IMU sequence exceeds {MAX_IMU_SAMPLES} sample limit")
    if not (np.all(np.isfinite(a)) and np.all(np.isfinite(g))):
        raise ValueError("IMU samples must be finite numbers (no NaN/Inf)")
    n = min(len(a), len(g))
    if n < 4:
        raise ValueError("need at least 4 IMU samples")
    a, g = a[:n], g[:n]
    t_src = np.arange(n) / hz_val
    t_dst = np.arange(0, t_src[-1] + 1e-9, 1.0 / HZ)
    rs = lambda arr: np.stack([np.interp(t_dst, t_src, arr[:, i]) for i in range(arr.shape[1])], 1)  # noqa: E731
    a50, g50 = rs(a), rs(g)
    if audio_rms is not None and len(audio_rms) >= 2:
        au = np.asarray(audio_rms, np.float64).reshape(-1)
        if len(au) > MAX_IMU_SAMPLES or not np.all(np.isfinite(au)):
            raise ValueError("audio_rms must be finite and <= 12,000 samples")
        aud = np.interp(t_dst, np.linspace(0, t_src[-1], len(au)), au)
    elif audio_rms is not None and len(audio_rms) == 1:
        au0 = float(audio_rms[0])
        if not np.isfinite(au0):
            raise ValueError("audio_rms must be finite")
        aud = np.full(len(t_dst), au0, dtype=np.float64)
    else:
        aud = np.zeros(len(t_dst))
    x = np.concatenate([a50, g50, aud[:, None]], 1)
    trig = int(np.argmax(np.linalg.norm(a50, axis=1)))
    raw_idx = np.arange(trig - TRIG, trig - TRIG + N)
    if len(x) > 1:
        # Symmetric reflection folding preserves pre-impact vibration & post-event variance on short/edge buffers
        period = 2 * (len(x) - 1)
        folded = np.mod(raw_idx, period)
        idx = np.where(folded < len(x), folded, period - folded)
    else:
        idx = np.zeros(N, dtype=int)
    return x[idx].T.astype(np.float32)


def physics_gate(w: np.ndarray) -> dict:
    acc, gyr = w[0:3].T, w[3:6].T
    mag = np.linalg.norm(acc, axis=1)
    gv = acc[: TRIG // 2].mean(0)
    gv = gv / np.linalg.norm(gv) if np.linalg.norm(gv) > 0.5 else np.array([0, 0, 1.0])
    ride = float(np.std(np.diff(mag[: TRIG // 2])))  # first 0.5 s: before any free fall
    imp = acc[TRIG - 3:TRIG + 10]
    a_h = imp - np.outer(imp @ gv, gv)
    impulse_dv_kmh = float(np.linalg.norm(a_h, axis=1).sum() / HZ * 9.81 * 3.6)
    post = slice(N - 75, N)
    post_std = float(np.std(mag[post]))
    post_gyro = float(np.abs(gyr[post]).mean())
    feats = dict(peak_resultant_g=round(float(mag.max()), 2), pre_ride_vibration_g=round(ride, 4),
                 horizontal_impulse_dv_kmh=round(impulse_dv_kmh, 1), post_motion_std_g=round(post_std, 4),
                 post_gyro_rad_s=round(post_gyro, 3))
    checks = dict(wake=feats["peak_resultant_g"] >= WAKE_G, moving_before=ride >= 0.035,
                  velocity_collapse=impulse_dv_kmh >= 8.0 and post_std < 0.08 and post_gyro < 0.3)
    return dict(passed=bool(all(checks.values())), checks=checks, features=feats)


@lru_cache(maxsize=1)
def _session():
    import onnxruntime as ort

    if not IMU_MODEL_PATH.exists():
        return None
    so = ort.SessionOptions()
    so.intra_op_num_threads = 1
    so.inter_op_num_threads = 1
    return ort.InferenceSession(str(IMU_MODEL_PATH), so, providers=["CPUExecutionProvider"])


def model_probs(w: np.ndarray) -> np.ndarray | None:
    s = _session()
    if s is None:
        return None
    logits = s.run(None, {s.get_inputs()[0].name: w[None].astype(np.float32)})[0][0]
    e = np.exp(logits - logits.max())
    return e / e.sum()


def classify(accel, gyro, audio_rms, sample_hz: float) -> dict:
    t0 = time.perf_counter()
    w = preprocess(accel, gyro, audio_rms, sample_hz)
    t1 = time.perf_counter()
    p = model_probs(w)
    t2 = time.perf_counter()
    gate = physics_gate(w)
    if p is None:  # model file missing: physics-only fallback, flagged
        model_label, p = None, np.array([1.0 if gate["passed"] else 0.0, 0, 0, 0 if gate["passed"] else 1.0])
    else:
        model_label = CLASSES[int(np.argmax(p))]
    crash = bool(p[0] >= P_CRASH_MIN and gate["passed"])
    label = "CRASH" if crash else CLASSES[1 + int(np.argmax(p[1:]))]
    return dict(label=label, p_crash=round(float(p[0]), 4),
                probs={c: round(float(v), 4) for c, v in zip(CLASSES, p, strict=True)},
                model_label=model_label, gate=gate, p_crash_threshold=P_CRASH_MIN,
                model="crash_imu_tcn.onnx" if model_label else "MISSING - physics-only fallback",
                latency_ms=dict(preprocess=round((t1 - t0) * 1000, 3), model=round((t2 - t1) * 1000, 3),
                                total=round((time.perf_counter() - t0) * 1000, 3)),
                synthetic_validation_note=(
                    "Hybrid training: real STRIDE road-anomaly/driving IMU + synthetic CRASH/PHONE_DROP traces."
                ))
