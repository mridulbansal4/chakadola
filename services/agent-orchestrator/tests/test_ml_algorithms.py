"""Tests for TASK-44: M-09 survival hazard engine, M-10 Hawkes staging solver, and /api/v1/vision/* proxies."""

from __future__ import annotations

import json
from typing import Any

import httpx
from conftest import T0, FakeServices, new_incident
from fastapi.testclient import TestClient

from chakadola_orchestrator.app import create_app
from chakadola_orchestrator.clock import Clock
from chakadola_orchestrator.config import Settings
from chakadola_orchestrator.downstream import Downstream


def test_m09_survival_curve_schema_and_time_monotonicity(client: TestClient) -> None:
    r = client.post("/api/v1/ml/survival-curve", json={})
    assert r.status_code == 200
    body = r.json()
    assert body["model_id"] == "M-09 CompetingRisksTraumaHazard-v1"
    assert "R-01" in body["honesty_note"]
    assert body["minutes"] == list(range(0, 61, 2))
    assert len(body["minutes"]) == 31

    for name in ("euclidean_double_transfer", "chakadola_direct_tpl", "chakadola_pitstop_8m"):
        curve = body["curves"][name]
        assert len(curve) == 31
        assert curve[0] == 1.0
        assert all(0.01 <= v <= 1.0 for v in curve)
        assert all(curve[i + 1] <= curve[i] for i in range(len(curve) - 1)), f"{name} non-monotone: {curve}"

    syn = body["syndromes"]
    assert {"occult_hemorrhage_prob", "evolving_tbi_prob", "airway_asphyxia_risk", "estimated_shock_index"} <= set(syn)
    assert body["mtp_protocol"]["activate_mtp"] is True
    assert body["mtp_protocol"]["o_neg_prbc_units"] >= 4
    assert body["mtp_protocol"]["ffp_units"] >= 4

    s60 = body["survival_at_60m"]
    assert s60["optimal_pathway"] == "direct_tpl"
    assert s60["chakadola"] > s60["pitstop"] > s60["euclidean"]
    assert s60["absolute_gain"] == round(s60["chakadola"] - s60["euclidean"], 4)


def test_m09_risk_factor_monotonicity_and_mtp_standby(client: TestClient) -> None:
    mild_req = {
        "delta_v_kmh": 18.0,
        "peak_g": 2.1,
        "airway_compromised": False,
        "severe_hemorrhage": False,
        "unconscious_tbi": False,
        "entrapped": False,
        "rider_ejection": False,
        "rollover": False,
    }
    base = client.post("/api/v1/ml/survival-curve", json=mild_req).json()
    assert base["mtp_protocol"]["activate_mtp"] is False
    assert base["mtp_protocol"]["o_neg_prbc_units"] == 0

    # Increasing any single risk factor must never increase 60-min survival or lower shock index
    perturbations: list[dict[str, Any]] = [
        {"delta_v_kmh": 68.0},
        {"peak_g": 19.5},
        {"airway_compromised": True},
        {"severe_hemorrhage": True},
        {"unconscious_tbi": True},
        {"entrapped": True},
        {"rider_ejection": True},
        {"rollover": True},
    ]
    for patch in perturbations:
        worse = client.post("/api/v1/ml/survival-curve", json={**mild_req, **patch}).json()
        assert worse["syndromes"]["estimated_shock_index"] >= base["syndromes"]["estimated_shock_index"], patch
        for lane in ("euclidean", "chakadola", "pitstop"):
            assert worse["survival_at_60m"][lane] <= base["survival_at_60m"][lane], (patch, lane)


def test_m09_airway_pitstop_superiority_when_apex_far(client: TestClient) -> None:
    # R-02: Compromised airway in Platinum-10 with distant Level-1 TPL -> 8-min CHC airway pit-stop wins
    r = client.post(
        "/api/v1/ml/survival-curve",
        json={
            "delta_v_kmh": 46.0,
            "peak_g": 9.2,
            "airway_compromised": True,
            "severe_hemorrhage": False,
            "unconscious_tbi": True,
            "pitstop_eta_min": 8.5,
            "chakadola_eta_min": 32.0,
            "euclidean_eta_min": 14.0,
            "secondary_transfer_min": 44.0,
        },
    )
    assert r.status_code == 200
    body = r.json()
    s60 = body["survival_at_60m"]
    assert s60["optimal_pathway"] == "pitstop_8m"
    assert s60["pitstop"] > s60["chakadola"] > s60["euclidean"]
    assert body["syndromes"]["airway_asphyxia_risk"] >= 0.75


def test_m10_corridor_staging_eta_reduction_and_hawkes_excitation(client: TestClient) -> None:
    r_day = client.post("/api/v1/ml/corridor-staging", json={"condition": "DAY", "hour_ist": 12})
    assert r_day.status_code == 200
    day = r_day.json()
    assert day["model_id"] == "M-10 HawkesCorridorStagingSolver-v1"
    assert len(day["corridor_profile"]) == 25
    assert day["corridor_profile"][0]["km"] == 0
    assert day["corridor_profile"][-1]["km"] == 96
    assert all(0.0 <= p["risk_intensity"] <= 1.0 for p in day["corridor_profile"])
    assert len(day["hotspots"]) >= 3

    # Verify nocturnal glare & monsoon rain boost risk intensity at key blackspots
    rain_night = client.post("/api/v1/ml/corridor-staging", json={"condition": "MONSOON_RAIN", "hour_ist": 22}).json()
    day_by_km = {p["km"]: p["risk_intensity"] for p in day["corridor_profile"]}
    rn_by_km = {p["km"]: p["risk_intensity"] for p in rain_night["corridor_profile"]}
    assert rn_by_km[24] > day_by_km[24]  # Tangi nocturnal truck glare
    assert rn_by_km[52] > day_by_km[52]  # Khordha Bypass monsoon hydroplaning
    assert rn_by_km[88] > day_by_km[88]  # Phulnakhara bridge approach

    # Verify fleet staging reduces ETA and raises Platinum-10 coverage
    summary = rain_night["summary"]
    assert summary["units_repositioned"] >= 4
    assert summary["mean_eta_saved_min"] > 0.0
    assert summary["platinum_10_coverage_staged"] > summary["platinum_10_coverage_baseline"]
    assert len(rain_night["staging_plan"]) >= 8
    for row in rain_night["staging_plan"]:
        assert row["unit_class"] in ("ALS", "VEERA")
        assert row["staged_eta_min"] <= row["baseline_eta_min"]
        assert row["eta_saved_min"] == round(row["baseline_eta_min"] - row["staged_eta_min"], 1)

    # Trigger a live incident near Tangi (km 24..36) and verify Hawkes self-excitation jumps local intensity
    new_incident(client, lat=19.9218, lon=85.3941)
    excited = client.post("/api/v1/ml/corridor-staging", json={"condition": "MONSOON_RAIN", "hour_ist": 22}).json()
    ex_by_km = {p["km"]: p["risk_intensity"] for p in excited["corridor_profile"]}
    assert ex_by_km[24] > rn_by_km[24]
    assert any("Hawkes" in h["primary_hazard"] for h in excited["hotspots"])


def test_vision_gateway_offline_fallbacks(client: TestClient, fakes: FakeServices) -> None:
    fakes.down.add("vision")
    new_incident(client)  # populates ctx.repo.dpdp_logs for /api/v1/vision/dpdp-log fallback

    clips_r = client.get("/api/v1/vision/clips")
    assert clips_r.status_code == 200
    assert clips_r.headers["x-chakadola-source"] == "orchestrator_seed_fallback"
    assert [c["clip_id"] for c in clips_r.json()["clips"]] == ["A", "B", "C", "D", "E", "F"]

    # JSON inspect on crash Clip A and hard-negative Clip F
    insp_a = client.post("/api/v1/vision/inspect", json={"clip_id": "A", "max_frames": 10})
    assert insp_a.status_code == 200
    ja = insp_a.json()
    assert ja["is_crash"] is True and ja["dpdp_sec7f_logged"] is True
    assert len(ja["timeline"]) == 10 and len(ja["keyframes"]) == 4
    assert [k["label"] for k in ja["keyframes"]] == ["T-2.0s", "T0", "T+1.5s", "T+5.0s"]

    insp_f = client.post("/api/v1/vision/inspect", json={"clip_id": "F", "max_frames": 8}).json()
    assert insp_f["is_crash"] is False and insp_f["delta_v_kmh"] == 0.0

    # Invalid clip_id rejected with 422 problem+json
    bad_clip = client.post("/api/v1/vision/inspect", json={"clip_id": "Z"})
    assert bad_clip.status_code == 422

    # Multipart .mp4 upload fallback
    mp4_stub = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom" + b"\xab" * 128
    up = client.post("/api/v1/vision/inspect", files={"file": ("dashcam_test.mp4", mp4_stub, "video/mp4")})
    assert up.status_code == 200
    assert up.json()["dpdp_sec7f_logged"] is True and len(up.json()["keyframes"]) == 4

    empty_up = client.post("/api/v1/vision/inspect", files={"file": ("empty.mp4", b"", "video/mp4")})
    assert empty_up.status_code == 422

    # IMU lab & IMU classify fallbacks
    lab = client.get("/api/v1/vision/imu-lab")
    assert lab.status_code == 200
    presets = {p["id"]: p for p in lab.json()["presets"]}
    assert presets["crash_2w"]["label"] == "CRASH" and presets["crash_2w"]["physics_gate"]["passed"] is True
    assert presets["stride_pothole"]["label"] != "CRASH"
    assert presets["stride_pothole"]["physics_gate"]["passed"] is False
    assert presets["phone_drop"]["label"] == "PHONE_DROP"

    cls_res = client.post(
        "/api/v1/vision/imu-classify",
        json={
            "accel": presets["crash_2w"]["accel"],
            "gyro": presets["crash_2w"]["gyro"],
            "audio_rms": presets["crash_2w"]["audio_rms"],
            "sample_hz": 50.0,
        },
    )
    assert cls_res.status_code == 200 and cls_res.json()["label"] == "CRASH"

    bad_imu = client.post("/api/v1/vision/imu-classify", json={"accel": [[0, 0, 1]], "gyro": [[0, 0, 0]]})
    assert bad_imu.status_code == 422

    # SEC-05: sample_hz < 10.0 allocation bomb rejected
    low_hz = client.post(
        "/api/v1/vision/imu-classify",
        json={"accel": [[0, 0, 1]] * 6, "gyro": [[0, 0, 0]] * 6, "sample_hz": 1e-9},
    )
    assert low_hz.status_code == 422

    # P1-04: sample .mp4 endpoint serves video/mp4 for A..F and rejects invalid clip IDs
    mp4_c = client.get("/api/v1/vision/clips/C/mp4")
    assert mp4_c.status_code == 200 and mp4_c.headers["content-type"].startswith("video/mp4")
    assert len(mp4_c.content) > 16
    assert client.get("/api/v1/vision/clips/Z/mp4").status_code == 400

    # DPDP log fallback serializes datetime fields cleanly
    dpdp = client.get("/api/v1/vision/dpdp-log")
    assert dpdp.status_code == 200
    assert dpdp.json()["count"] >= 1
    assert dpdp.json()["records"][0]["legal_basis"] == "DPDP_SEC_7F_MEDICAL_EMERGENCY"


def test_vision_gateway_live_8083_proxy_and_multipart_stream() -> None:
    assert Downstream.VISION_INSPECT_TIMEOUT_S >= 25.0
    seen: list[tuple[str, str, str, int]] = []

    def handler(req: httpx.Request) -> httpx.Response:
        ctype = req.headers.get("content-type", "")
        seen.append((req.method, req.url.path, ctype, len(req.content)))
        if req.url.path == "/clips":
            return httpx.Response(200, json={"clips": [{"clip_id": "A"}], "dashcam_model_ready": True})
        if req.url.path == "/inspect":
            mode = "multipart" if ctype.startswith("multipart/form-data") else "json"
            cid = "UPLOAD" if mode == "multipart" else json.loads(req.content)["clip_id"]
            return httpx.Response(
                200,
                json={
                    "clip_id": cid,
                    "mode": mode,
                    "detector_backend": "yolo11-onnx:yolo11n.onnx",
                    "dpdp_sec7f_logged": True,
                    "timeline": [{"idx": 0, "t_s": 0.0}],
                    "keyframes": [{"label": "T0", "t_s": 1.2}],
                },
            )
        if req.url.path == "/imu/lab":
            return httpx.Response(200, json={"metrics": {"onnx_bytes": 22604}, "presets": []})
        if req.url.path == "/imu/classify":
            return httpx.Response(200, json={"label": "POTHOLE_OR_SPEEDBUMP", "p_crash": 0.01})
        if req.url.path == "/privacy/dpdp-log":
            return httpx.Response(200, json={"records": [{"id": "dpdp-1"}], "count": 1})
        return httpx.Response(404)

    app = create_app(Settings(), transport=httpx.MockTransport(handler), clock=Clock(fixed=T0))
    with TestClient(app) as c:
        r1 = c.get("/api/v1/vision/clips")
        assert r1.status_code == 200 and r1.headers["x-chakadola-source"] == "vision_moi_service"
        assert r1.json()["dashcam_model_ready"] is True

        r2 = c.post("/api/v1/vision/inspect", json={"clip_id": "B", "max_frames": 28})
        assert r2.status_code == 200 and r2.headers["x-chakadola-source"] == "vision_moi_service"
        assert r2.json()["detector_backend"] == "yolo11-onnx:yolo11n.onnx" and r2.json()["clip_id"] == "B"

        raw_mp4 = b"\x00\x00\x00\x18ftypmp42" + b"\x11" * 256
        r3 = c.post("/api/v1/vision/inspect", files={"file": ("clip.mp4", raw_mp4, "video/mp4")})
        assert r3.status_code == 200 and r3.json()["mode"] == "multipart"

        r4 = c.get("/api/v1/vision/imu-lab")
        assert r4.status_code == 200 and r4.json()["metrics"]["onnx_bytes"] == 22604

        r5 = c.post("/api/v1/vision/imu-classify", json={"accel": [[0, 0, 1]] * 8, "gyro": [[0, 0, 0]] * 8})
        assert r5.status_code == 200 and r5.json()["label"] == "POTHOLE_OR_SPEEDBUMP"

        r6 = c.get("/api/v1/vision/dpdp-log")
        assert r6.status_code == 200 and r6.json()["count"] == 1

    assert [x[1] for x in seen] == ["/clips", "/inspect", "/inspect", "/imu/lab", "/imu/classify", "/privacy/dpdp-log"]
