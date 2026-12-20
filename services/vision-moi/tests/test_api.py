from __future__ import annotations

import json

import numpy as np
from fastapi.testclient import TestClient

from vision_moi import config
from vision_moi import eval as strat_eval
from vision_moi.app import app
from vision_moi.imu_synth import crash, pothole
from vision_moi.video_io import clip_path

client = TestClient(app)


def test_health():
    r = client.get("/health").json()
    assert r["status"] == "ok" and r["imu_model"] is True and r["demo_clips"] == list("ABCDEF")


def test_analyze_clip_id_b():
    r = client.post("/analyze", json={"clip_id": "B"})
    assert r.status_code == 200
    j = r.json()
    assert isinstance(j["is_crash"], bool) and j["condition"] == "DAY"
    assert j["detector_backend"] == "classical" or j["detector_backend"].startswith("yolo")
    assert j["faces_plates_redacted_in_ram"] is True and len(j["redacted_frame_sha256"]) == 64
    assert j["latency_ms"]["total_ms"] > 0 and j["request_latency_ms"] > 0


def test_analyze_rejects_bad_input():
    assert client.post("/analyze", json={"clip_id": "Z"}).status_code == 422
    assert client.post("/analyze", content=b"nope", headers={"content-type": "application/json"}).status_code == 422


def test_analyze_multipart_upload_in_memory():
    data = clip_path("F").read_bytes()
    r = client.post("/analyze", files={"file": ("clip.mp4", data, "video/mp4")})
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["is_crash"] is False and j["decode_mode"] == "in_memory_istreamreader"
    assert j["background_source"] == "clip_median_fallback"


def test_imu_classify_endpoint():
    rng = np.random.default_rng(1)
    for w, want in ((crash(rng), "CRASH"), (pothole(rng), "POTHOLE_OR_SPEEDBUMP")):
        body = dict(accel=w[0:3].T.tolist(), gyro=w[3:6].T.tolist(), audio_rms=w[6].tolist(), sample_hz=50)
        j = client.post("/imu/classify", json=body).json()
        assert j["label"] == want and set(j["probs"]) == {"CRASH", "POTHOLE_OR_SPEEDBUMP", "PHONE_DROP", "NORMAL"}
        assert "p_crash" in j and j["latency_ms"]["total"] > 0
    assert client.post("/imu/classify", json={"accel": [[0, 0, 1]], "gyro": [[0, 0, 0]]}).status_code == 422


def test_eval_stratified(monkeypatch, tmp_path):
    if not config.STRAT_JSON.exists():  # keep the unit test fast: serve a tiny precomputed result
        fake = tmp_path / "s.json"
        fake.write_text(json.dumps({"synthetic": False, "strata": {"DAY": {}}, "per_clip": {}}))
        monkeypatch.setattr(strat_eval.config, "STRAT_JSON", fake)
    j = client.get("/eval/stratified").json()
    assert j["synthetic"] is False and "DAY" in j["strata"] and "per_clip" not in j


def test_dpdp_log_endpoint():
    client.post("/analyze", json={"clip_id": "E"})
    j = client.get("/privacy/dpdp-log").json()
    assert j["count"] >= 1 and j["count"] == len(j["records"])
    assert j["records"][-1]["legal_basis"] == "DPDP_SEC_7F_MEDICAL_EMERGENCY"
    assert j["records"][-1]["legal_basis_label"] == "DPDP Act 2023 Sec 7(f)"
