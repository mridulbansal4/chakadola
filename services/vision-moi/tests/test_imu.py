"""M-03 IMU crash gate - hybrid real STRIDE road-anomaly/driving IMU + synthetic CRASH/PHONE_DROP."""

from __future__ import annotations

import json

import numpy as np

from vision_moi import imu
from vision_moi.config import IMU_MODEL_PATH, MODELS_DIR
from vision_moi.imu_synth import HZ, crash, dataset, phone_drop, pothole


def _req(w: np.ndarray, hz: int = HZ):
    return w[0:3].T.tolist(), w[3:6].T.tolist(), w[6].tolist(), hz


def test_model_artifacts_small_and_documented():
    assert IMU_MODEL_PATH.exists() and IMU_MODEL_PATH.stat().st_size < 100_000
    io = json.loads((MODELS_DIR / "crash_imu_tcn.io.json").read_text())
    assert io["input"]["shape"] == ["batch", 7, 200] and io["opset"] == 17


def test_reported_pothole_fpr_below_1pct():
    m = json.loads((MODELS_DIR / "crash_imu_tcn.metrics.json").read_text())
    fused = m["held_out_synthetic_test"]["model_plus_physics_gate"]
    pot = fused["false_crash_by_class"]["POTHOLE_OR_SPEEDBUMP"]
    assert m["data"]["synthetic"] is False and m["data"]["hybrid_real_and_synthetic"] is True
    assert "STRIDE" in m["honesty_note"] and "SYNTHETIC" in m["honesty_note"]
    prov = m["data"]["class_provenance"]
    assert "REAL" in prov["POTHOLE_OR_SPEEDBUMP"] and "REAL" in prov["NORMAL"]
    assert "SYNTHETIC" in prov["CRASH"] and "SYNTHETIC" in prov["PHONE_DROP"]
    real_stride = m["held_out_real_stride_test"]
    assert real_stride["pothole_or_bump"]["fused_fpr"] < 0.01
    assert real_stride["normal_driving"]["fused_fpr"] < 0.01
    assert real_stride["aggressive_hard_driving_ge_2g"]["fused_fpr"] < 0.01
    assert pot["n"] >= 1000 and pot["fpr"] < 0.01, pot
    assert fused["crash_recall"] > 0.9


def test_fresh_holdout_pothole_fpr_and_recall():
    X, y = dataset(150, seed=777)  # unseen seed, evaluated live through the ONNX runtime path
    pred = []
    for x in X:
        p = imu.model_probs(x)
        pred.append(bool(p[0] >= imu.P_CRASH_MIN and imu.physics_gate(x)["passed"]))
    pred = np.array(pred)
    assert pred[y == 1].mean() < 0.01  # pothole false-crash rate
    assert pred[y == 2].mean() < 0.01 and pred[y == 3].mean() < 0.01
    assert pred[y == 0].mean() > 0.9


def test_classify_end_to_end_and_resampling():
    rng = np.random.default_rng(5)
    r = imu.classify(*_req(crash(rng)))
    assert r["label"] == "CRASH" and r["p_crash"] >= 0.82 and r["gate"]["passed"]
    assert imu.classify(*_req(pothole(rng)))["label"] != "CRASH"
    assert imu.classify(*_req(phone_drop(rng)))["label"] != "CRASH"
    w = crash(np.random.default_rng(9))  # 100 Hz upsampled input still works
    up = np.stack([np.interp(np.arange(400) / 2, np.arange(200), ch) for ch in w])
    assert imu.classify(up[0:3].T.tolist(), up[3:6].T.tolist(), up[6].tolist(), 100)["label"] == "CRASH"


def test_physics_gate_blocks_drop_without_prior_motion():
    g = imu.physics_gate(phone_drop(np.random.default_rng(3)))
    assert g["checks"]["moving_before"] is False and g["passed"] is False
