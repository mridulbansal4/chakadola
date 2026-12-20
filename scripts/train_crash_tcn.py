"""Train M-03 CrashAudioIMU 1D-TCN on REAL STRIDE IMU data + physics-synthetic crash/drop traces
and export INT8-quantized ONNX (opset 17).

Run (from services/vision-moi):
    uv run --group train python ../../scripts/train_crash_tcn.py

Prerequisites (gitignored raw datasets):
    python scripts/fetch_real_imu_data.py

Outputs:
    data/models/crash_imu_tcn.onnx (+ .fp32.onnx)
    data/models/crash_imu_tcn.metrics.json
    data/models/crash_imu_tcn.io.json
    apps/rakshak-pwa/public/models/crash_imu_tcn.onnx
    apps/rakshak-pwa/public/models/crash_imu_tcn.io.json

HONESTY:
    - POTHOLE_OR_SPEEDBUMP: REAL South-Asian recordings from STRIDE (Figshare DOI 10.6084/m9.figshare.25460755.v4,
      9 Bump + 8 Pothole sessions, TotalAcceleration incl. gravity + Gyroscope, resampled to 50 Hz) + physics-based
      augmentation for class balance & high-g (>3 g) coverage.
    - NORMAL: REAL South-Asian driving recordings from STRIDE (6 Driving Behaviour sessions: Aggressive/Standard/Slow,
      resampled to 50 Hz) + physics-based walking/table-set-down augmentation.
    - PHONE_DROP & CRASH: physics-based synthesis (vision_moi/imu_synth.py) because no openly licensed real
      smartphone 6-axis crash / drop-on-ground corpus is bundled.
    - Audio channel (audio_rms_0_1) is zero-filled on real IMU-only recordings and randomly masked to 0 on 50% of
      synthetic training samples so the TCN cannot cheat on the audio channel.
    - Strict trip/session split is used for STRIDE train/val/test evaluation (zero session overlap).
    - warstad11/pothole (CC BY-NC 4.0, Austin TX) is evaluated strictly as an external cross-continent benchmark
      with nominal +1g gravity added to its linear acceleration stream (explicitly flagged).
"""

from __future__ import annotations

import csv
import json
import shutil
import sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch
from torch import nn

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "vision-moi" / "src"))
from vision_moi.imu import P_CRASH_MIN, physics_gate  # noqa: E402
from vision_moi.imu_synth import CLASSES, HZ, TRIG, N, dataset  # noqa: E402

MODELS = ROOT / "data" / "models"
PWA = ROOT / "apps" / "rakshak-pwa" / "public" / "models"
RAW_IMU = ROOT / "ai" / "datasets" / "imu_raw"
STRIDE_ROOT = RAW_IMU / "stride" / "Road Data"
WARSTAD_ROOT = RAW_IMU / "warstad_pothole"

G_MS2 = 9.80665
SCALE = [1 / 8.0] * 3 + [1 / 8.0] * 3 + [1.0]  # g/8, (rad/s)/8, audio rms as-is (baked into graph)

# Strict session-level splits (zero overlap between train / val / test trips)
ANOMALY_TRAIN = [
    "1. Bump", "2. Bump", "3. Bump", "4. Bump", "5. Bump", "6. Bump",
    "10. Pothole", "11. Pothole", "12. Pothole", "13. Pothole", "14. Pothole",
]
ANOMALY_VAL = ["7. Bump", "15. Pothole"]
ANOMALY_TEST = ["8. Bump", "9. Bump", "16. Pothole", "17. Pothole"]

DRIVE_TRAIN = ["1. Aggressive", "3. Standard", "5. Slow"]
DRIVE_VAL = ["4. Standard"]
DRIVE_TEST = ["2. Aggressive", "6. Slow"]


class TCN(nn.Module):
    def __init__(self, ch: int = 24, dil=(1, 2, 4, 8)) -> None:
        super().__init__()
        self.register_buffer("scale", torch.tensor(SCALE).view(1, 7, 1))
        self.inp = nn.Conv1d(7, ch, 5, padding=2)
        self.blocks = nn.ModuleList(nn.Conv1d(ch, ch, 5, dilation=d, padding=2 * d) for d in dil)
        self.head = nn.Linear(2 * ch, len(CLASSES))

    def forward(self, x):
        h = torch.relu(self.inp(x * self.scale))
        for b in self.blocks:
            h = h + torch.relu(b(h))
        return self.head(torch.cat([h.mean(-1), h.amax(-1)], 1))


def load_stride_session(session_dir: Path) -> np.ndarray:
    """Load STRIDE TotalAcceleration.csv (m/s^2 incl. gravity) + Gyroscope.csv (rad/s) resampled to 50 Hz.

    Returns array [T, 7] with columns [ax_g, ay_g, az_g, gx_rad_s, gy_rad_s, gz_rad_s, 0.0].
    """
    ta_path = session_dir / "TotalAcceleration.csv"
    gy_path = session_dir / "Gyroscope.csv"
    with ta_path.open(encoding="utf-8") as f:
        ta_rows = list(csv.DictReader(f))
    with gy_path.open(encoding="utf-8") as f:
        gy_rows = list(csv.DictReader(f))

    ta_t = np.array([float(r["seconds_elapsed"]) for r in ta_rows], dtype=np.float64)
    ta_a = np.array([[float(r["x"]), float(r["y"]), float(r["z"])] for r in ta_rows], dtype=np.float64) / G_MS2

    gy_t = np.array([float(r["seconds_elapsed"]) for r in gy_rows], dtype=np.float64)
    gy_g = np.array([[float(r["x"]), float(r["y"]), float(r["z"])] for r in gy_rows], dtype=np.float64)

    t0 = max(ta_t[0], gy_t[0])
    t1 = min(ta_t[-1], gy_t[-1])
    t_dst = np.arange(t0, t1, 1.0 / HZ)
    a50 = np.stack([np.interp(t_dst, ta_t, ta_a[:, i]) for i in range(3)], axis=1)
    g50 = np.stack([np.interp(t_dst, gy_t, gy_g[:, i]) for i in range(3)], axis=1)
    aud = np.zeros((len(t_dst), 1), dtype=np.float64)
    return np.concatenate([a50, g50, aud], axis=1).astype(np.float32)


def extract_windows(seq: np.ndarray, mode: str, stride: int = 100, peak_min_g: float = 0.0) -> list[np.ndarray]:
    """Extract [7, 200] windows (peak-aligned at TRIG=50 for anomaly/event modes)."""
    mag = np.linalg.norm(seq[:, :3], axis=1)
    windows: list[np.ndarray] = []
    if len(seq) < 20:
        return windows

    if mode == "anomaly":
        # Always include the global peak of the session (edge-padded if short)
        if len(seq) <= N + 50:
            pk = int(np.argmax(mag))
            idx = np.clip(np.arange(pk - TRIG, pk - TRIG + N), 0, len(seq) - 1)
            windows.append(seq[idx].T.copy())
        else:
            # Find local maxima separated by >= 1.5 s (75 samples) above 1.25 g
            taken: list[int] = []
            order = np.argsort(mag)[::-1]
            for pk in order:
                if mag[pk] < 1.25:
                    break
                if any(abs(int(pk) - prev) < 75 for prev in taken):
                    continue
                taken.append(int(pk))
                idx = np.clip(np.arange(int(pk) - TRIG, int(pk) - TRIG + N), 0, len(seq) - 1)
                windows.append(seq[idx].T.copy())
                if len(windows) >= 24:
                    break
    else:
        # Sliding driving windows; align peak at TRIG if peak_min_g > 0
        for start in range(0, max(1, len(seq) - N + 1), stride):
            chunk = seq[start : start + N]
            if len(chunk) < N:
                idx = np.clip(np.arange(start, start + N), 0, len(seq) - 1)
                chunk = seq[idx]
            cmag = np.linalg.norm(chunk[:, :3], axis=1)
            if cmag.max() < peak_min_g:
                continue
            if peak_min_g >= 1.5:
                # Re-center window around its peak for realistic trigger alignment
                pk = start + int(np.argmax(cmag))
                idx = np.clip(np.arange(pk - TRIG, pk - TRIG + N), 0, len(seq) - 1)
                chunk = seq[idx]
            windows.append(chunk.T.copy())
    return windows


def load_stride_split(anomaly_names: list[str], drive_names: list[str], drive_stride: int = 100):
    pothole_w: list[np.ndarray] = []
    normal_w: list[np.ndarray] = []
    for name in anomaly_names:
        seq = load_stride_session(STRIDE_ROOT / "Road Anomalies" / name)
        pothole_w.extend(extract_windows(seq, mode="anomaly"))
    for name in drive_names:
        seq = load_stride_session(STRIDE_ROOT / "Driving Behaviour" / name)
        normal_w.extend(extract_windows(seq, mode="drive", stride=drive_stride))
    return (
        np.stack(pothole_w).astype(np.float32),
        np.stack(normal_w).astype(np.float32),
    )


def load_warstad_benchmark() -> tuple[np.ndarray, np.ndarray, list[str]]:
    """Load warstad11/pothole labeled events (LINEAR accel + nominal +1g on z)."""
    if not (WARSTAD_ROOT / "labels.csv").exists():
        return np.zeros((0, 7, N), np.float32), np.zeros((0,), np.int64), []
    drives: dict[str, tuple[np.ndarray, np.ndarray]] = {}
    for d in sorted(p for p in WARSTAD_ROOT.iterdir() if p.is_dir()):
        scsv = d / "sensor.csv"
        if not scsv.exists():
            continue
        with scsv.open(encoding="utf-8") as f:
            rows = list(csv.DictReader(f))
        t = np.array([float(r["seconds_elapsed"]) for r in rows], dtype=np.float64)
        a = (
            np.array(
                [[float(r["accel_x"]), float(r["accel_y"]), float(r["accel_z"])] for r in rows],
                dtype=np.float64,
            )
            / G_MS2
        )
        a[:, 2] += 1.0  # nominal gravity added because warstad11/pothole provides linear accel only
        g = np.array([[float(r["gyro_x"]), float(r["gyro_y"]), float(r["gyro_z"])] for r in rows], dtype=np.float64)
        t_dst = np.arange(t[0], t[-1], 1.0 / HZ)
        a50 = np.stack([np.interp(t_dst, t, a[:, i]) for i in range(3)], axis=1)
        g50 = np.stack([np.interp(t_dst, t, g[:, i]) for i in range(3)], axis=1)
        aud = np.zeros((len(t_dst), 1), dtype=np.float64)
        drives[d.name] = (t_dst, np.concatenate([a50, g50, aud], axis=1).astype(np.float32))

    X_list, y_list, labels_str = [], [], []
    with (WARSTAD_ROOT / "labels.csv").open(encoding="utf-8") as f:
        for row in csv.DictReader(f):
            lbl = row["label"]
            if lbl not in ("pothole", "not_pothole"):
                continue
            dname = row["drive_id"]
            if dname not in drives:
                continue
            t_dst, seq = drives[dname]
            tc = float(row["t_center_s"])
            center = int(np.searchsorted(t_dst, tc))
            lo, hi = max(0, center - 100), min(len(seq), center + 100)
            if hi <= lo:
                continue
            mag = np.linalg.norm(seq[lo:hi, :3], axis=1)
            pk = lo + int(np.argmax(mag))
            idx = np.clip(np.arange(pk - TRIG, pk - TRIG + N), 0, len(seq) - 1)
            X_list.append(seq[idx].T.copy())
            y_list.append(1 if lbl == "pothole" else 3)
            labels_str.append(lbl)
    return np.stack(X_list).astype(np.float32), np.array(y_list, dtype=np.int64), labels_str


def augment_real(X: np.ndarray, rng: np.random.Generator, target_n: int) -> np.ndarray:
    """Random 3D rotation + slight gain/noise jitter preserving real waveform physics."""
    out = []
    for _ in range(target_n):
        w = X[int(rng.integers(0, len(X)))].copy()
        # Random SO(3) rotation on both accel and gyro (phone mounting orientation invariance)
        q = rng.normal(size=4)
        q /= np.linalg.norm(q)
        qw, qx, qy, qz = q
        R = np.array([
            [1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qz * qw), 2 * (qx * qz + qy * qw)],
            [2 * (qx * qy + qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qx * qw)],
            [2 * (qx * qz - qy * qw), 2 * (qy * qz + qx * qw), 1 - 2 * (qx * qx + qy * qy)],
        ], dtype=np.float32)
        w[:3] = R @ w[:3]
        w[3:6] = R @ w[3:6]
        w[:6] += rng.normal(0, 0.015, w[:6].shape).astype(np.float32)
        w[6] = 0.0
        out.append(w)
    return np.stack(out)


def confusion(y, p) -> list[list[int]]:
    m = np.zeros((4, 4), int)
    for a, b in zip(y, p, strict=True):
        m[a, b] += 1
    return m.tolist()


def wilson_upper(k: int, n: int, z: float = 1.96) -> float:
    if n == 0:
        return 1.0
    ph = k / n
    d = 1 + z * z / n
    return float((ph + z * z / (2 * n) + z * np.sqrt(ph * (1 - ph) / n + z * z / (4 * n * n))) / d)


def evaluate(probs: np.ndarray, X: np.ndarray, y: np.ndarray) -> dict:
    model_pred = probs.argmax(1)
    gates = np.array([physics_gate(x)["passed"] for x in X])
    fused = np.where((probs[:, 0] >= P_CRASH_MIN) & gates, 0, 1 + probs[:, 1:].argmax(1))
    out = {}
    for name, pred in (("model_only_argmax", model_pred), ("model_plus_physics_gate", fused)):
        pc = pred == 0
        rates = {}
        for c, cname in enumerate(CLASSES[1:], start=1):
            mask = y == c
            n = int(mask.sum())
            if n == 0:
                continue
            k = int(pc[mask].sum())
            rates[cname] = dict(
                false_crash=k,
                n=n,
                fpr=round(k / n, 5),
                fpr_wilson95_upper=round(wilson_upper(k, n), 5),
            )
        entry = dict(
            confusion_matrix_rows_true_cols_pred=confusion(y, pred),
            labels=CLASSES,
            accuracy=round(float((pred == y).mean()), 5),
            false_crash_by_class=rates,
        )
        if (y == 0).sum() > 0:
            entry["crash_recall"] = round(float(pc[y == 0].mean()), 5)
        out[name] = entry
    return out


def eval_real_fpr(probs: np.ndarray, X: np.ndarray, label_name: str) -> dict:
    """Summarize false-crash rate on a homogeneous real negative class."""
    model_pc = probs.argmax(1) == 0
    model_p82 = probs[:, 0] >= P_CRASH_MIN
    gates = np.array([physics_gate(x)["passed"] for x in X])
    fused_pc = model_p82 & gates
    n = len(X)
    return {
        "class": label_name,
        "n_windows": n,
        "peak_g_max": round(float(np.linalg.norm(X[:, :3], axis=1).max()), 3),
        "peak_g_p95": round(float(np.percentile(np.linalg.norm(X[:, :3], axis=1).max(axis=1), 95)), 3),
        "model_argmax_false_crash": int(model_pc.sum()),
        "model_argmax_fpr": round(float(model_pc.mean()), 5) if n else 0.0,
        "model_p82_false_crash": int(model_p82.sum()),
        "physics_gate_passed": int(gates.sum()),
        "fused_false_crash": int(fused_pc.sum()),
        "fused_fpr": round(float(fused_pc.mean()), 5) if n else 0.0,
        "fused_fpr_wilson95_upper": round(wilson_upper(int(fused_pc.sum()), n), 5) if n else 1.0,
    }


def main() -> None:
    if not STRIDE_ROOT.exists():
        raise FileNotFoundError(f"STRIDE dataset missing at {STRIDE_ROOT}. Run scripts/fetch_real_imu_data.py first.")

    torch.manual_seed(0)
    torch.set_num_threads(2)
    rng = np.random.default_rng(11)

    print("[data] Loading STRIDE real IMU sessions (strict trip split)...")
    pot_tr_raw, nor_tr_raw = load_stride_split(ANOMALY_TRAIN, DRIVE_TRAIN, drive_stride=100)
    pot_va_raw, nor_va_raw = load_stride_split(ANOMALY_VAL, DRIVE_VAL, drive_stride=100)
    pot_te_raw, nor_te_raw = load_stride_split(ANOMALY_TEST, DRIVE_TEST, drive_stride=100)
    # Aggressive driving high-g subset (peak >= 2.0 g) from strictly held-out 2. Aggressive
    agg_seq = load_stride_session(STRIDE_ROOT / "Driving Behaviour" / "2. Aggressive")
    agg_hard_te = np.stack(extract_windows(agg_seq, mode="drive", stride=50, peak_min_g=2.0)).astype(np.float32)

    print(
        f"  STRIDE train: pothole/bump={len(pot_tr_raw)}, normal_drive={len(nor_tr_raw)}\n"
        f"  STRIDE val:   pothole/bump={len(pot_va_raw)}, normal_drive={len(nor_va_raw)}\n"
        f"  STRIDE test:  pothole/bump={len(pot_te_raw)}, normal_drive={len(nor_te_raw)}, "
        f"aggressive_hard>=2g={len(agg_hard_te)}"
    )

    # Synthetic traces for classes without open real smartphone 6-axis recordings + high-g coverage
    X_syn_tr, y_syn_tr = dataset(1200, seed=11)
    # Mask audio to 0 on 50% of synthetic training traces so model cannot cheat on audio_rms==0
    audio_mask = rng.random(len(X_syn_tr)) < 0.5
    X_syn_tr = X_syn_tr.copy()
    X_syn_tr[audio_mask, 6, :] = 0.0

    # Balance with rotated real STRIDE recordings
    pot_real_aug = augment_real(pot_tr_raw, rng, 1000)
    nor_real_aug = augment_real(nor_tr_raw, rng, 1000)

    Xtr = np.concatenate([X_syn_tr, pot_real_aug, nor_real_aug], axis=0).astype(np.float32)
    ytr = np.concatenate([
        y_syn_tr,
        np.ones(len(pot_real_aug), dtype=np.int64),
        np.full(len(nor_real_aug), 3, dtype=np.int64),
    ])

    Xva_syn, yva_syn = dataset(300, seed=22)
    Xva = np.concatenate([Xva_syn, pot_va_raw, nor_va_raw], axis=0).astype(np.float32)
    yva = np.concatenate([
        yva_syn,
        np.ones(len(pot_va_raw), dtype=np.int64),
        np.full(len(nor_va_raw), 3, dtype=np.int64),
    ])

    Xte_syn, yte_syn = dataset(1500, seed=33)  # held-out synthetic test (different seed)

    model = TCN()
    opt = torch.optim.Adam(model.parameters(), lr=3e-3)
    xt, yt = torch.tensor(Xtr), torch.tensor(ytr)
    for ep in range(30):
        model.train()
        perm = torch.randperm(len(xt))
        for i in range(0, len(xt), 128):
            idx = perm[i : i + 128]
            loss = nn.functional.cross_entropy(model(xt[idx]), yt[idx])
            opt.zero_grad()
            loss.backward()
            opt.step()
        model.eval()
        with torch.no_grad():
            acc = (model(torch.tensor(Xva)).argmax(1).numpy() == yva).mean()
        if ep % 5 == 0 or ep == 29:
            print(f"epoch {ep:02d} loss {loss.item():.4f} val_acc {acc:.4f}")

    MODELS.mkdir(parents=True, exist_ok=True)
    fp32 = MODELS / "crash_imu_tcn.fp32.onnx"
    torch.onnx.export(
        model,
        torch.zeros(1, 7, N),
        str(fp32),
        opset_version=17,
        input_names=["imu"],
        output_names=["logits"],
        dynamic_axes={"imu": {0: "batch"}, "logits": {0: "batch"}},
        dynamo=False,
    )
    from onnxruntime.quantization import QuantType, quantize_dynamic

    int8 = MODELS / "crash_imu_tcn.int8.onnx"
    quantize_dynamic(str(fp32), str(int8), weight_type=QuantType.QInt8)

    def run_probs(path: Path, X_in: np.ndarray) -> np.ndarray:
        s = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])
        lg = s.run(None, {"imu": X_in})[0]
        e = np.exp(lg - lg.max(1, keepdims=True))
        return e / e.sum(1, keepdims=True)

    p32_syn, p8_syn = run_probs(fp32, Xte_syn), run_probs(int8, Xte_syn)
    acc32 = float((p32_syn.argmax(1) == yte_syn).mean())
    acc8 = float((p8_syn.argmax(1) == yte_syn).mean())
    use_int8 = acc8 >= acc32 - 0.01 and int8.stat().st_size <= 85_000
    chosen = int8 if use_int8 else fp32
    final = MODELS / "crash_imu_tcn.onnx"
    shutil.copyfile(chosen, final)
    int8.unlink()

    probs_syn = p8_syn if use_int8 else p32_syn
    probs_pot_te = run_probs(final, pot_te_raw)
    probs_nor_te = run_probs(final, nor_te_raw)
    probs_agg_te = run_probs(final, agg_hard_te)

    # Also evaluate synthetic with audio zeroed out (IMU-only stress test)
    Xte_syn_noaud = Xte_syn.copy()
    Xte_syn_noaud[:, 6, :] = 0.0
    probs_syn_noaud = run_probs(final, Xte_syn_noaud)

    # Secondary cross-continent benchmark: warstad11/pothole
    X_war, y_war, _ = load_warstad_benchmark()
    warstad_summary: dict = {"available": len(X_war) > 0}
    if len(X_war) > 0:
        p_war = run_probs(final, X_war)
        war_pot = X_war[y_war == 1]
        war_neg = X_war[y_war == 3]
        warstad_summary.update({
            "source": "https://github.com/warstad11/pothole",
            "license": "CC BY-NC 4.0 (sensor data & labels)",
            "note": "Linear acceleration only (gravity removed); nominal +1.0 g added to z-axis for evaluation.",
            "pothole": eval_real_fpr(p_war[y_war == 1], war_pot, "pothole"),
            "not_pothole": eval_real_fpr(p_war[y_war == 3], war_neg, "not_pothole"),
        })

    # Combined real STRIDE test summary
    X_real_all = np.concatenate([pot_te_raw, nor_te_raw], axis=0)
    y_real_all = np.concatenate([
        np.ones(len(pot_te_raw), dtype=np.int64),
        np.full(len(nor_te_raw), 3, dtype=np.int64),
    ])
    probs_real_all = np.concatenate([probs_pot_te, probs_nor_te], axis=0)

    metrics = {
        "model": "M-03 CrashAudioIMU 1D-TCN (dilations 1,2,4,8; 24 ch)",
        "params": int(sum(p.numel() for p in model.parameters())),
        "onnx_bytes": final.stat().st_size,
        "fp32_onnx_bytes": fp32.stat().st_size,
        "quantization": "int8 dynamic (onnxruntime.quantization)" if use_int8 else "none (int8 degraded accuracy)",
        "test_accuracy_fp32": round(acc32, 5),
        "test_accuracy_int8": round(acc8, 5),
        "data": {
            "synthetic": False,
            "hybrid_real_and_synthetic": True,
            "audio_dropout_prob_on_synth_train": 0.5,
            "real_datasets": [
                {
                    "name": "STRIDE (Sensor Technologies for Road Insights and Driving Evaluation)",
                    "doi": "10.6084/m9.figshare.25460755.v4",
                    "split": {
                        "anomaly_train_sessions": ANOMALY_TRAIN,
                        "anomaly_val_sessions": ANOMALY_VAL,
                        "anomaly_test_sessions": ANOMALY_TEST,
                        "drive_train_sessions": DRIVE_TRAIN,
                        "drive_val_sessions": DRIVE_VAL,
                        "drive_test_sessions": DRIVE_TEST,
                    },
                    "windows": {
                        "train_pothole_or_bump_raw": int(len(pot_tr_raw)),
                        "train_pothole_or_bump_rotated_aug": int(len(pot_real_aug)),
                        "train_normal_drive_raw": int(len(nor_tr_raw)),
                        "train_normal_drive_rotated_aug": int(len(nor_real_aug)),
                        "val_pothole_or_bump": int(len(pot_va_raw)),
                        "val_normal_drive": int(len(nor_va_raw)),
                        "test_pothole_or_bump": int(len(pot_te_raw)),
                        "test_normal_drive": int(len(nor_te_raw)),
                        "test_aggressive_hard_ge_2g": int(len(agg_hard_te)),
                    },
                },
                {
                    "name": "warstad11/pothole (Real-World Pothole Drives, Austin TX)",
                    "url": "https://github.com/warstad11/pothole",
                    "license": "CC BY-NC 4.0",
                    "role": "external evaluation benchmark only (zero training use)",
                },
            ],
            "class_provenance": {
                "CRASH": (
                    "SYNTHETIC physics-based (vision_moi/imu_synth.py) — "
                    "no open real 6-axis smartphone crash corpus bundled"
                ),
                "POTHOLE_OR_SPEEDBUMP": (
                    "REAL (STRIDE Road Anomalies, SO(3) rotated aug) + "
                    "SYNTHETIC physics-based high-g coverage"
                ),
                "PHONE_DROP": (
                    "SYNTHETIC physics-based (vision_moi/imu_synth.py) — "
                    "no open real 6-axis smartphone drop corpus bundled"
                ),
                "NORMAL": (
                    "REAL (STRIDE Driving Behaviour, SO(3) rotated aug) + "
                    "SYNTHETIC physics-based walking/table-set-down"
                ),
            },
            "synth_train_per_class": 1200,
            "synth_val_per_class": 300,
            "synth_test_per_class": 1500,
            "seeds": {"train": 11, "val": 22, "test": 33},
        },
        "held_out_real_stride_test": {
            "pothole_or_bump": eval_real_fpr(probs_pot_te, pot_te_raw, "POTHOLE_OR_SPEEDBUMP"),
            "normal_driving": eval_real_fpr(probs_nor_te, nor_te_raw, "NORMAL"),
            "aggressive_hard_driving_ge_2g": eval_real_fpr(probs_agg_te, agg_hard_te, "NORMAL_AGGRESSIVE_GE_2G"),
            "combined_detail": evaluate(probs_real_all, X_real_all, y_real_all),
        },
        "warstad_cross_continent_benchmark": warstad_summary,
        "held_out_synthetic_test": evaluate(probs_syn, Xte_syn, yte_syn),
        "held_out_synthetic_no_audio_test": evaluate(probs_syn_noaud, Xte_syn_noaud, yte_syn),
        "honesty_note": (
            "HYBRID training: POTHOLE_OR_SPEEDBUMP and NORMAL include REAL South-Asian smartphone IMU recordings "
            "from STRIDE (DOI 10.6084/m9.figshare.25460755.v4) evaluated on strictly held-out trips (zero session "
            "overlap), and warstad11/pothole (CC BY-NC 4.0) is used as a separate cross-continent benchmark. "
            "CRASH and PHONE_DROP are SYNTHETIC physics-based traces (vision_moi/imu_synth.py) because no openly "
            "licensed real 6-axis smartphone vehicle-crash or phone-drop dataset is bundled. Real-world CRASH "
            "recall therefore remains UNMEASURED on actual collisions."
        ),
    }

    (MODELS / "crash_imu_tcn.metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    io = {
        "file": "crash_imu_tcn.onnx",
        "opset": 17,
        "runtime": "onnxruntime-web (wasm) / onnxruntime",
        "input": {
            "name": "imu",
            "dtype": "float32",
            "shape": ["batch", 7, N],
            "channels": ["ax_g", "ay_g", "az_g", "gx_rad_s", "gy_rad_s", "gz_rad_s", "audio_rms_0_1"],
            "units": (
                "RAW: accelerometer INCLUDING gravity in g (m/s^2 / 9.80665), gyro in rad/s, audio RMS "
                "of 64 ms frames normalised to [0,1]. Scaling (x/8 for IMU) is baked into the graph."
            ),
            "sample_rate_hz": HZ,
            "window_s": N / HZ,
            "trigger_index": TRIG,
            "windowing": (
                "Resample to 50 Hz; when resultant |a| >= 2.4 g, take 1.0 s before and 3.0 s after the "
                "peak-resultant sample (peak at index 50); edge-pad if needed."
            ),
        },
        "output": {
            "name": "logits",
            "shape": ["batch", 4],
            "labels": CLASSES,
            "postprocess": "softmax",
        },
        "decision": {
            "p_crash_min": P_CRASH_MIN,
            "physics_gate": (
                "see services/vision-moi/src/vision_moi/imu.py physics_gate(): wake>=2.4g AND pre-impact ride "
                "vibration (std diff |a| first 0.5 s >= 0.035 g) AND horizontal impulse dv >= 8 km/h AND "
                "post-impact stillness (last 1.5 s std|a| < 0.08 g, mean|gyro| < 0.3 rad/s)"
            ),
            "cancel_window_s": 15,
        },
        "quantization": metrics["quantization"],
        "fp32_fallback": "crash_imu_tcn.fp32.onnx (data/models)",
        "synthetic_training_only": False,
        "training_data_mode": "hybrid_real_stride_plus_synthetic_crash_drop",
    }
    (MODELS / "crash_imu_tcn.io.json").write_text(json.dumps(io, indent=2), encoding="utf-8")

    PWA.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(final, PWA / "crash_imu_tcn.onnx")
    shutil.copyfile(MODELS / "crash_imu_tcn.io.json", PWA / "crash_imu_tcn.io.json")

    print("\n=== SUMMARY ===")
    print(json.dumps({
        "onnx_bytes": metrics["onnx_bytes"],
        "fp32_onnx_bytes": metrics["fp32_onnx_bytes"],
        "quantization": metrics["quantization"],
        "synth_acc_fp32": metrics["test_accuracy_fp32"],
        "synth_acc_int8": metrics["test_accuracy_int8"],
    }, indent=2))
    print("REAL STRIDE HELD-OUT:", json.dumps(metrics["held_out_real_stride_test"]["pothole_or_bump"], indent=2))
    print("REAL STRIDE NORMAL:", json.dumps(metrics["held_out_real_stride_test"]["normal_driving"], indent=2))
    print(
        "REAL STRIDE AGG>=2G:",
        json.dumps(metrics["held_out_real_stride_test"]["aggressive_hard_driving_ge_2g"], indent=2),
    )
    print(
        "SYNTH FUSED:",
        json.dumps(metrics["held_out_synthetic_test"]["model_plus_physics_gate"]["crash_recall"], indent=2),
    )


if __name__ == "__main__":
    main()
