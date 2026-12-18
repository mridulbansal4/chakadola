"""Train M-03 CrashAudioIMU 1D-TCN on SYNTHETIC IMU+audio traces and export ONNX (opset 17).

Run (from services/vision-moi):  uv run --group train python ../../scripts/train_crash_tcn.py
Outputs: data/models/crash_imu_tcn.onnx (+ .fp32.onnx), crash_imu_tcn.metrics.json, crash_imu_tcn.io.json,
         apps/rakshak-pwa/public/models/crash_imu_tcn.onnx
HONESTY: every metric here is measured on held-out SYNTHETIC traces drawn from the same generator family
(vision_moi/imu_synth.py). It says nothing about real-world crash recall or pothole FPR.
"""

from __future__ import annotations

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
from vision_moi.imu_synth import CLASSES, HZ, N, TRIG, dataset  # noqa: E402

MODELS = ROOT / "data" / "models"
PWA = ROOT / "apps" / "rakshak-pwa" / "public" / "models"
SCALE = [1 / 8.0] * 3 + [1 / 8.0] * 3 + [1.0]  # g/8, (rad/s)/8, audio rms as-is (baked into the graph)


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
        pc = (pred == 0)
        rates = {}
        for c, cname in enumerate(CLASSES[1:], start=1):
            k, n = int(pc[y == c].sum()), int((y == c).sum())
            rates[cname] = dict(false_crash=k, n=n, fpr=round(k / n, 5), fpr_wilson95_upper=round(wilson_upper(k, n), 5))
        out[name] = dict(confusion_matrix_rows_true_cols_pred=confusion(y, pred), labels=CLASSES,
                         crash_recall=round(float(pc[y == 0].mean()), 5),
                         accuracy=round(float((pred == y).mean()), 5), false_crash_by_class=rates)
    return out


def main() -> None:
    torch.manual_seed(0)
    Xtr, ytr = dataset(2000, seed=11)
    Xva, yva = dataset(400, seed=22)
    Xte, yte = dataset(1500, seed=33)  # held-out synthetic test (different seed)
    model = TCN()
    opt = torch.optim.Adam(model.parameters(), lr=3e-3)
    xt, yt = torch.tensor(Xtr), torch.tensor(ytr)
    for ep in range(30):
        model.train()
        perm = torch.randperm(len(xt))
        for i in range(0, len(xt), 128):
            idx = perm[i:i + 128]
            loss = nn.functional.cross_entropy(model(xt[idx]), yt[idx])
            opt.zero_grad()
            loss.backward()
            opt.step()
        model.eval()
        with torch.no_grad():
            acc = (model(torch.tensor(Xva)).argmax(1).numpy() == yva).mean()
        print(f"epoch {ep:02d} loss {loss.item():.4f} val_acc {acc:.4f}")
    MODELS.mkdir(parents=True, exist_ok=True)
    fp32 = MODELS / "crash_imu_tcn.fp32.onnx"
    torch.onnx.export(model, torch.zeros(1, 7, N), str(fp32), opset_version=17, input_names=["imu"],
                      output_names=["logits"], dynamic_axes={"imu": {0: "batch"}, "logits": {0: "batch"}},
                      dynamo=False)
    from onnxruntime.quantization import QuantType, quantize_dynamic

    int8 = MODELS / "crash_imu_tcn.int8.onnx"
    quantize_dynamic(str(fp32), str(int8), weight_type=QuantType.QInt8)

    def run(path: Path) -> np.ndarray:
        s = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])
        lg = s.run(None, {"imu": Xte})[0]
        e = np.exp(lg - lg.max(1, keepdims=True))
        return e / e.sum(1, keepdims=True)

    p32, p8 = run(fp32), run(int8)
    acc32, acc8 = float((p32.argmax(1) == yte).mean()), float((p8.argmax(1) == yte).mean())
    use_int8 = acc8 >= acc32 - 0.005 and int8.stat().st_size < 100_000
    chosen = int8 if use_int8 else fp32
    final = MODELS / "crash_imu_tcn.onnx"
    shutil.copyfile(chosen, final)
    int8.unlink()
    probs = p8 if use_int8 else p32
    metrics = dict(
        model="M-03 CrashAudioIMU 1D-TCN (dilations 1,2,4,8; 24 ch)",
        params=int(sum(p.numel() for p in model.parameters())),
        onnx_bytes=final.stat().st_size, fp32_onnx_bytes=fp32.stat().st_size,
        quantization="int8 dynamic (onnxruntime.quantization)" if use_int8 else "none (int8 degraded accuracy)",
        test_accuracy_fp32=round(acc32, 5), test_accuracy_int8=round(acc8, 5),
        data=dict(synthetic=True, generator="services/vision-moi/src/vision_moi/imu_synth.py",
                  train_per_class=2000, val_per_class=400, test_per_class=1500, seeds=dict(train=11, val=22, test=33),
                  stands_in_for=["Kaggle Crash IMU", "Figshare Sci. Data South-Asian road anomalies (DOI 25460755)",
                                 "MIVIA road audio events"]),
        held_out_synthetic_test=evaluate(probs, Xte, yte),
        honesty_note=("Measured on held-out SYNTHETIC traces from the same generator family as training. "
                      "Real-world crash recall / pothole FPR are UNMEASURED; the 96.4% / 0.07% figures in "
                      "docs/04-ai/MODELS.md are targets, not results of this model."),
    )
    (MODELS / "crash_imu_tcn.metrics.json").write_text(json.dumps(metrics, indent=2))
    io = dict(
        file="crash_imu_tcn.onnx", opset=17, runtime="onnxruntime-web (wasm) / onnxruntime",
        input=dict(name="imu", dtype="float32", shape=["batch", 7, N],
                   channels=["ax_g", "ay_g", "az_g", "gx_rad_s", "gy_rad_s", "gz_rad_s", "audio_rms_0_1"],
                   units="RAW: accelerometer INCLUDING gravity in g (m/s^2 / 9.80665), gyro in rad/s, audio RMS "
                         "of 64 ms frames normalised to [0,1]. Scaling (x/8 for IMU) is baked into the graph.",
                   sample_rate_hz=HZ, window_s=N / HZ, trigger_index=TRIG,
                   windowing="Resample to 50 Hz; when resultant |a| >= 2.4 g, take 1.0 s before and 3.0 s after the "
                             "peak-resultant sample (peak at index 50); edge-pad if needed."),
        output=dict(name="logits", shape=["batch", 4], labels=CLASSES, postprocess="softmax"),
        decision=dict(p_crash_min=P_CRASH_MIN, physics_gate="see services/vision-moi/src/vision_moi/imu.py "
                      "physics_gate(): wake>=2.4g AND pre-impact ride vibration (std diff |a| first 0.5 s >= 0.035 g) "
                      "AND horizontal impulse dv >= 8 km/h AND post-impact stillness (last 1.5 s std|a| < 0.08 g, "
                      "mean|gyro| < 0.3 rad/s)", cancel_window_s=15),
        quantization=metrics["quantization"], fp32_fallback="crash_imu_tcn.fp32.onnx (data/models)",
        synthetic_training_only=True,
    )
    (MODELS / "crash_imu_tcn.io.json").write_text(json.dumps(io, indent=2))
    PWA.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(final, PWA / "crash_imu_tcn.onnx")
    print(json.dumps({k: metrics[k] for k in ("onnx_bytes", "quantization", "test_accuracy_fp32",
                                              "test_accuracy_int8")}, indent=1))
    print(json.dumps(metrics["held_out_synthetic_test"]["model_plus_physics_gate"], indent=1))


if __name__ == "__main__":
    main()
