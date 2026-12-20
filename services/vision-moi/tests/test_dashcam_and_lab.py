"""Tests for M-02b YOLO11n + DashcamCrashNet, GET /clips, GET /clips/{id}/mp4,
POST /inspect (DPDP in-RAM), GET /imu/lab, and SEC-05 / SEC-09 / SEC-11 hardening."""

from __future__ import annotations

import base64
import hashlib
import tempfile

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from vision_moi import app as app_mod
from vision_moi import imu, video_io
from vision_moi.app import app
from vision_moi.synth.render import write_mp4
from vision_moi.synth.scene import draw_bystander, plate_image
from vision_moi.video_io import clip_path

client = TestClient(app)


def test_clips_catalog_endpoint():
    h = client.get("/health").json()
    assert "anpr_engine" in h and "rapidocr" in h["anpr_engine"].lower()
    r = client.get("/clips")
    assert r.status_code == 200
    assert r.headers.get("x-content-type-options") == "nosniff"
    assert r.headers.get("x-frame-options") == "DENY"
    j = r.json()
    assert j["detector_backends"]["yolo"] is True
    assert j["detector_backends"]["active_default"].startswith("yolo11-onnx:")
    assert j["dashcam_model_ready"] is True
    assert [c["clip_id"] for c in j["clips"]] == list("ABCDEF")
    for c in j["clips"]:
        assert c["available"] is True
        assert c["license"] == "CC BY-NC 4.0"
        assert c["lat"] is not None and c["lon"] is not None


def test_sample_clip_mp4_download_and_traversal_guard():
    r = client.get("/clips/C/mp4")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("video/mp4")
    expected = clip_path("C").read_bytes()
    assert len(r.content) == len(expected)
    assert hashlib.sha256(r.content).hexdigest() == hashlib.sha256(expected).hexdigest()

    for bad in ("Z", "AB", "..", "%2e%2e"):
        assert client.get(f"/clips/{bad}/mp4").status_code in (404, 422)


def test_inspect_clip_a_and_normal_clip_f():
    ra = client.post("/inspect", json={"clip_id": "A", "max_frames": 20})
    assert ra.status_code == 200, ra.text
    ja = ra.json()
    assert ja["clip_id"] == "A"
    assert ja["detector_backend"] == "yolo11-onnx:yolo11n.onnx"
    assert "M-02b" in ja["temporal_model"]
    assert ja["dpdp_sec7f_logged"] is True
    assert ja["ejection_flag"] == ja["rider_ejection_flag"]
    assert ja["sha256_digest"] == ja["redacted_frame_sha256"]
    assert isinstance(ja["ens_prob"], float) and ja["oof_fold"] == 1 and isinstance(ja["oof_prob"], float)
    assert set(ja["anpr"].keys()) == {"vrn", "confidence", "crops_considered", "engine", "status"}
    assert ja["width"] == 640 and ja["height"] == 360
    assert isinstance(ja["latency_ms"], float) and ja["latency_ms"] > 0
    assert len(ja["timeline"]) == 20
    assert [k["label"] for k in ja["keyframes"]] == ["T-2.0s", "T0", "T+1.5s", "T+5.0s"]
    all_dets = [d for item in ja["timeline"] for d in item["detections"]]
    assert len(all_dets) > 0
    for d in all_dets:
        x, y, w, h = d["box"]
        assert not (w >= int(0.68 * 640) and (y + h) >= int(0.93 * 360) and y >= int(0.42 * 360))

    rf = client.post("/inspect", json={"clip_id": "F", "max_frames": 16})
    assert rf.status_code == 200, rf.text
    jf = rf.json()
    assert jf["is_crash"] is False
    assert jf["delta_v_kmh"] == 0.0 and jf["peak_g"] == 0.0


def test_inspect_multipart_upload_enforces_dpdp_in_ram_redaction_and_zero_disk_spill(tmp_path, monkeypatch):
    rng = np.random.default_rng(42)
    frames = []
    face_patch = None
    for _ in range(12):
        img = rng.integers(70, 125, (360, 640, 3), dtype=np.uint8)
        draw_bystander(img, 500, 200, 42, (60, 60, 160))
        p = plate_image("OD02AB9876", 0.45)
        img[70 : 70 + p.shape[0], 110 : 110 + p.shape[1]] = p
        if face_patch is None:
            face_patch = img[175:225, 480:520].copy()
        frames.append(img)
    mp4_path = tmp_path / "privacy_upload.mp4"
    write_mp4(frames, mp4_path, 15.0)
    mp4_bytes = mp4_path.read_bytes()

    # SEC-05: Prove >1 MB Clip B upload + multipart parsing touches ZERO tempfiles on disk
    clip_b_bytes = clip_path("B").read_bytes()
    assert len(clip_b_bytes) > 950_000

    def _forbid_tempfile(*_a, **_kw):
        raise AssertionError("SEC-05 violation: multipart upload attempted to create a disk tempfile")

    monkeypatch.setattr(tempfile, "SpooledTemporaryFile", _forbid_tempfile)
    monkeypatch.setattr(tempfile, "TemporaryFile", _forbid_tempfile)
    monkeypatch.setattr(tempfile, "NamedTemporaryFile", _forbid_tempfile)
    monkeypatch.setattr(tempfile, "mkstemp", _forbid_tempfile)

    rb = client.post(
        "/inspect",
        files={"file": ("clip_B.mp4", clip_b_bytes, "video/mp4")},
        data={"max_frames": "10"},
    )
    assert rb.status_code == 200, rb.text
    assert rb.json()["decode_mode"] == "in_memory_istreamreader"

    r = client.post(
        "/inspect",
        files={"file": ("privacy_upload.mp4", mp4_bytes, "video/mp4")},
        data={"max_frames": "10"},
    )
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["dpdp_sec7f_logged"] is True
    assert j["faces_blurred"] >= 1
    assert len(j["timeline"]) == 10
    for item in [j["timeline"][0], j["keyframes"][1]]:
        raw_jpg = base64.b64decode(item["jpeg_b64"])
        dec_img = cv2.imdecode(np.frombuffer(raw_jpg, dtype=np.uint8), cv2.IMREAD_COLOR)
        assert dec_img is not None and dec_img.shape == (360, 640, 3)
        score = float(cv2.matchTemplate(dec_img, face_patch, cv2.TM_CCOEFF_NORMED).max())
        assert score < 0.68


def test_sec05_bounded_body_and_json_limits(monkeypatch):
    # Tighten MAX_UPLOAD temporarily to verify streaming 413 cutoff without allocating 65 MB in tests
    monkeypatch.setattr(app_mod, "MAX_UPLOAD", 4096)
    big_payload = b"0" * 8192
    r1 = client.post("/inspect", files={"file": ("big.mp4", big_payload, "video/mp4")})
    assert r1.status_code == 413
    r2 = client.post("/analyze", files={"file": ("big.mp4", big_payload, "video/mp4")})
    assert r2.status_code == 413

    # Oversized JSON body (>256 KiB) rejected with 413
    big_json = b'{"clip_id":"A","pad":"' + (b"x" * (300 * 1024)) + b'"}'
    assert client.post("/inspect", content=big_json, headers={"content-type": "application/json"}).status_code == 413


def test_sec05_video_dimension_and_aspect_ratio_guards(monkeypatch):
    class _FakeOversizedCap:
        def get(self, prop):
            if prop == cv2.CAP_PROP_FRAME_WIDTH:
                return 8192.0
            if prop == cv2.CAP_PROP_FRAME_HEIGHT:
                return 4320.0
            return 15.0

        def release(self):
            pass

    with pytest.raises(ValueError, match="exceed maximum"):
        video_io._read_all(_FakeOversizedCap())

    class _FakeTallAspectCap:
        def __init__(self):
            self.n = 0

        def get(self, prop):
            if prop == cv2.CAP_PROP_FRAME_WIDTH:
                return 16.0
            if prop == cv2.CAP_PROP_FRAME_HEIGHT:
                return 2048.0
            if prop == cv2.CAP_PROP_FPS:
                return 15.0
            return 0.0

        def read(self):
            if self.n >= 2:
                return False, None
            self.n += 1
            return True, np.zeros((2048, 16, 3), dtype=np.uint8)

        def release(self):
            pass

    frames, _ = video_io._read_all(_FakeTallAspectCap())
    assert len(frames) == 2
    assert frames[0].shape == (1080, 640, 3)

    # Corrupt bytes must raise ValueError cleanly without spilling to non-/dev/shm disk
    monkeypatch.setattr(video_io.os.path, "isdir", lambda p: False)
    with pytest.raises(ValueError):
        video_io.decode_bytes(b"not-a-valid-mp4")


def test_sec05_imu_sample_hz_and_nan_guards():
    valid_4 = [[0.0, 0.0, 1.0]] * 4
    zero_4 = [[0.0, 0.0, 0.0]] * 4

    # Near-zero sample_hz allocation bomb blocked at both Pydantic (422) and imu.preprocess (ValueError)
    assert client.post("/imu/classify", json={"accel": valid_4, "gyro": zero_4, "sample_hz": 1e-9}).status_code == 422
    assert client.post("/imu/classify", json={"accel": valid_4, "gyro": zero_4, "sample_hz": 5.0}).status_code == 422
    with pytest.raises(ValueError, match="sample_hz"):
        imu.preprocess(valid_4, zero_4, None, 1e-9)

    # Non-finite NaN / Inf values rejected
    with pytest.raises(ValueError, match="finite"):
        imu.preprocess([[float("nan"), 0.0, 1.0]] * 4, zero_4, None, 50.0)

    # Wrong axis count rejected
    assert client.post("/imu/classify", json={"accel": [[0.0, 1.0]] * 4, "gyro": zero_4}).status_code == 422


def test_inspect_rejects_invalid_requests():
    assert client.post("/inspect", json={"clip_id": "Z"}).status_code == 422
    assert client.post("/inspect", content=b"bad", headers={"content-type": "application/json"}).status_code == 422
    assert client.post("/analyze", files={"file": ("clip_f.mp4", clip_path("F").read_bytes(), "video/mp4")}).json()[
        "is_crash"
    ] is False


def test_imu_lab_endpoint():
    r = client.get("/imu/lab")
    assert r.status_code == 200, r.text
    j = r.json()
    assert "held_out_real_stride_test" in j["metrics"]
    assert "oof_overall" in j["dashcam_metrics"]
    assert j["dashcam_metrics"]["oof_overall"]["recall"] > 0.0
    presets = {p["id"]: p for p in j["presets"]}
    assert set(presets) == {"crash_2w", "stride_pothole", "stride_aggressive_2g", "phone_drop"}
    assert presets["crash_2w"]["label"] == "CRASH"
    assert presets["crash_2w"]["physics_gate"]["passed"] is True
    assert presets["stride_pothole"]["label"] != "CRASH"
    assert presets["stride_aggressive_2g"]["label"] != "CRASH"
    assert presets["stride_aggressive_2g"]["physics_gate"]["passed"] is False
    assert presets["phone_drop"]["label"] == "PHONE_DROP"
    for p in presets.values():
        assert len(p["accel"]) == 200 and len(p["gyro"]) == 200 and len(p["audio_rms"]) == 200
        assert isinstance(p["latency_ms"], float)


def test_task90_e13_dpdp_fields_and_imu_reflection_padding():
    from vision_moi.imu_synth import crash, pothole
    from vision_moi.pipeline import analyze

    # Non-16:9 (640x480) frame normalization + E-02/E-13 contract fields
    frames_43 = [np.full((480, 640, 3), 100, dtype=np.uint8) for _ in range(12)]
    out = analyze(frames_43, 15.0, backend="classical", save=False)
    assert out["frames"] == 12
    assert out["ejection_flag"] == out["rider_ejection_flag"]
    assert out["sha256_digest"] == out["redacted_frame_sha256"]

    dpdp = client.get("/privacy/dpdp-log").json()["records"][-1]
    assert dpdp["legal_basis_code"] == "DPDP_SEC_7F_MEDICAL_EMERGENCY"
    assert "log_id" in dpdp and "invoked_at" in dpdp and "auto_purge_scheduled_at" in dpdp

    # Early-peaking crash (trigger at sample 15 < 26) must preserve pre-impact ride vibration via reflection
    w_cr = crash(np.random.default_rng(77))
    early_cr = w_cr[:, 35:]  # peak shifts from 50 -> 15
    w_prep = imu.preprocess(early_cr[0:3].T, early_cr[3:6].T, early_cr[6], 50.0)
    gate_cr = imu.physics_gate(w_prep)
    assert gate_cr["checks"]["moving_before"] is True

    # Short bumpy pothole cut off at 80 samples must preserve post_motion_std_g > 0 instead of flatlining x[-1]
    w_pot = pothole(np.random.default_rng(88))
    short_pot = w_pot[:, :80]
    w_pot_prep = imu.preprocess(short_pot[0:3].T, short_pot[3:6].T, short_pot[6], 50.0)
    gate_pot = imu.physics_gate(w_pot_prep)
    assert gate_pot["features"]["post_motion_std_g"] > 0.01


def test_task96_problem_details_nan_detector_channels_and_memoization():
    import time
    from datetime import datetime

    from vision_moi.pipeline import analyze

    # 1. Raw NaN / Infinity in /imu/classify JSON -> 422 RFC 9457 ProblemDetails (never 500!)
    nan_raw = b'{"accel":[[NaN,0,1],[0,0,1],[0,0,1],[0,0,1]],"gyro":[[0,0,0],[0,0,0],[0,0,0],[0,0,0]]}'
    r_nan = client.post("/imu/classify", content=nan_raw, headers={"content-type": "application/json"})
    assert r_nan.status_code == 422
    assert r_nan.headers["content-type"].startswith("application/problem+json")
    prob = r_nan.json()
    assert prob["status"] == 422 and prob["error_code"] == "VALIDATION_FAILED" and "type" in prob

    # 2. Non-string or unknown detector -> 422 RFC 9457 ProblemDetails (never 500!)
    for bad_det in (123, ["yolo"], "yolo11x_bogus"):
        r_a = client.post("/analyze", json={"clip_id": "C", "detector": bad_det})
        assert r_a.status_code == 422
        assert r_a.headers["content-type"].startswith("application/problem+json")
        r_i = client.post("/inspect", json={"clip_id": "C", "detector": bad_det})
        assert r_i.status_code == 422
        assert r_i.headers["content-type"].startswith("application/problem+json")

    # 3. 1-channel grayscale & 4-channel BGRA frame normalization + len<2 / fps<=0 guards
    gray_frames = [np.full((360, 640), 110, dtype=np.uint8) for _ in range(10)]
    bgra_frames = [np.full((360, 640, 4), 110, dtype=np.uint8) for _ in range(10)]
    assert analyze(gray_frames, 15.0, backend="classical", save=False)["frames"] == 10
    assert analyze(bgra_frames, 15.0, backend="classical", save=False)["frames"] == 10
    with pytest.raises(ValueError, match="at least 2"):
        analyze([gray_frames[0]], 15.0, backend="classical", save=False)
    with pytest.raises(ValueError, match="fps"):
        analyze(gray_frames, 0.0, backend="classical", save=False)
    with pytest.raises(ValueError, match="fps"):
        analyze(gray_frames, float("nan"), backend="classical", save=False)

    # 4. Bundled clip repeat memoization (<100ms) + fresh E-13 DPDP log entry with +30d purge
    client.post("/inspect", json={"clip_id": "A", "max_frames": 20})
    before_total = client.get("/privacy/dpdp-log").json()["total_logged"]
    t0 = time.perf_counter()
    r_warm = client.post("/inspect", json={"clip_id": "A", "max_frames": 20})
    warm_ms = (time.perf_counter() - t0) * 1000
    assert r_warm.status_code == 200
    assert r_warm.json()["cache_hit"] is True
    assert r_warm.json()["impact_t_s"] is not None and r_warm.json()["impact_t_s"] >= 1.5
    assert warm_ms < 100.0
    dpdp_after = client.get("/privacy/dpdp-log").json()
    assert dpdp_after["total_logged"] == before_total + 1
    latest = dpdp_after["records"][-1]
    assert latest["legal_basis"] == "DPDP_SEC_7F_MEDICAL_EMERGENCY"
    inv_dt = datetime.fromisoformat(latest["invoked_at"].replace("Z", "+00:00"))
    pur_dt = datetime.fromisoformat(latest["auto_purge_scheduled_at"].replace("Z", "+00:00"))
    assert abs((pur_dt - inv_dt).total_seconds() - 30 * 86400) < 5

    # 5. Uploaded bundled MP4 resolves 5-fold OOF metadata via SHA-256
    r_up = client.post(
        "/inspect",
        files={"file": ("clip_B.mp4", clip_path("B").read_bytes(), "video/mp4")},
        data={"max_frames": "12"},
    )
    assert r_up.status_code == 200
    j_up = r_up.json()
    assert j_up["oof_fold"] == 3 and isinstance(j_up["oof_prob"], float)
