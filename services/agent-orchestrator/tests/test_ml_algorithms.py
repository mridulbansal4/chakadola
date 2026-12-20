"""Tests for TASK-44: M-09 survival hazard engine, M-10 Hawkes staging solver, and /api/v1/vision/* proxies."""

from __future__ import annotations

import hashlib
import json
import uuid
from typing import Any

import httpx
from conftest import MOI_EXAMPLE, T0, FakeServices, new_incident
from fastapi.testclient import TestClient

from chakadola_orchestrator.app import create_app
from chakadola_orchestrator.clock import Clock
from chakadola_orchestrator.config import Settings
from chakadola_orchestrator.downstream import Downstream
from chakadola_orchestrator.merkle_local import _rfc6962_mth
from chakadola_orchestrator.slots import extract_sandbox
from chakadola_orchestrator.triage_service import redact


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
        assert r6.status_code == 200 and r6.json()["count"] >= 1

    assert [x[1] for x in seen] == ["/clips", "/inspect", "/inspect", "/imu/lab", "/imu/classify", "/privacy/dpdp-log"]


def test_r01_fire_negation_and_multilingual_lexicon_wave2(client: TestClient) -> None:
    iid = new_incident(client)["incident_id"]
    url = f"/api/v1/incidents/{iid}/triage/voice"

    # Non-fire "No" + "bike on fire!" must still emit ATLS_ACT_FIRE_EVACUATE
    r1 = client.post(url, json={"current_fsm_node": "Q1_AIRWAY", "language_code": "en",
                                "transcript": "No, not breathing, bike on fire!"})
    assert r1.status_code == 200
    b1 = r1.json()
    pids1 = [m["prompt_id"] for m in b1["prompt_sequence"]]
    assert "ATLS_ACT_FIRE_EVACUATE" in pids1
    assert b1["extracted_clinical_state"]["airway_status"] == "COMPROMISED"

    # Explicit "no fire" must NOT trigger fire evacuation
    iid2 = new_incident(client)["incident_id"]
    r_nofire = client.post(
        f"/api/v1/incidents/{iid2}/triage/voice",
        json={"current_fsm_node": "Q1_AIRWAY", "language_code": "en", "transcript": "Yes breathing, there is no fire"},
    ).json()
    assert "ATLS_ACT_FIRE_EVACUATE" not in [m["prompt_id"] for m in r_nofire["prompt_sequence"]]

    # Romanized multi-word Hindi repeat phrase ("phir se") keeps current node Q2_HEMORRHAGE
    r_rep = client.post(url, json={"current_fsm_node": "Q2_HEMORRHAGE", "language_code": "hi",
                                   "transcript": "phir se boliye"}).json()
    assert r_rep["next_fsm_node"] == "Q2_HEMORRHAGE"

    # Odia polite "ଆଜ୍ଞା" (YES) and "ନାଇଁ" (NO), plus "I am scared" not falsely redacted as name
    r_q2 = client.post(url, json={"current_fsm_node": "Q2_HEMORRHAGE", "language_code": "or",
                                  "transcript": "ଆଜ୍ଞା, I am scared"}).json()
    assert r_q2["extracted_clinical_state"]["hemorrhage_severe"] is True
    assert "scared" in r_q2["transcript_redacted"]

    r_q3 = client.post(url, json={"current_fsm_node": "Q3_UNCONSCIOUS", "language_code": "or",
                                  "transcript": "ନାଇଁ"}).json()
    assert r_q3["next_fsm_node"] == "Q4_ENTRAPPED"

    # "trapped under the truck on the road" must resolve to YES (entrapment precedes generic "on the road")
    r_q4 = client.post(url, json={"current_fsm_node": "Q4_ENTRAPPED", "language_code": "en",
                                  "transcript": "He is trapped under the truck on the road"}).json()
    assert r_q4["extracted_clinical_state"]["entrapped"] is True
    assert r_q4["extracted_clinical_state"]["require_veera_extrication"] is True


def test_openapi_canonical_spec_and_pmrahat_pii_guards_wave2(client: TestClient) -> None:
    spec = client.get("/openapi.json").json()
    assert "/api/v1/ingest/rtsp-moi" in spec["paths"]
    assert "/internal/incidents/upsert" not in spec["paths"]
    assert len(spec.get("tags", [])) >= 5

    iid = new_incident(client)["incident_id"]
    client.post("/internal/incidents/upsert", json={"incident_id": iid, "lat": 20.05, "lon": 85.47,
                                                    "trigger_source": "AIS140"})
    # Blank / whitespace-only identifier rejected
    assert client.post("/api/v1/pm-rahat/preauth", json={
        "incident_id": iid, "receiving_hfr_id": "IN0410000009", "tms_patient_reg_id": "   ",
    }).status_code == 422

    # PAN / Aadhaar in TMS ID blocked by Zero-PII gate
    r_pan = client.post("/api/v1/pm-rahat/preauth", json={
        "incident_id": iid, "receiving_hfr_id": "IN0410000009", "tms_patient_reg_id": "TMS-ABCDE1234F",
    })
    assert r_pan.status_code == 422 and r_pan.json()["error_code"] == "EDAR_BYSTANDER_PII_FORBIDDEN"

    ok = client.post("/api/v1/pm-rahat/preauth", json={
        "incident_id": iid, "receiving_hfr_id": "IN0410000009", "tms_patient_reg_id": "TMS2-CLEAN-901",
    })
    assert ok.status_code == 201
    cid = ok.json()["case_id"]

    # Cross-incident duplicate TMS ID rejected with 409
    iid_other = new_incident(client, lat=20.22, lon=85.72)["incident_id"]
    client.post("/internal/incidents/upsert", json={"incident_id": iid_other, "lat": 20.22, "lon": 85.72,
                                                    "trigger_source": "AIS140"})
    r_dup = client.post("/api/v1/pm-rahat/preauth", json={
        "incident_id": iid_other, "receiving_hfr_id": "IN0410000009", "tms_patient_reg_id": "TMS2-CLEAN-901",
    })
    assert r_dup.status_code == 409 and r_dup.json()["error_code"] == "DUPLICATE_TMS_REGISTRATION"

    # Indic personal name / phone in police verification_note blocked
    r_pol_pii = client.post(f"/api/v1/pm-rahat/{cid}/police-approve", json={
        "sho_officer_id": "OD-POL-SHO-KHD-014", "edar_victim_id": "EDAR-OD-901",
        "verification_note": "ମୋ ନାଁ ରମେଶ 9876543210",
    })
    assert r_pol_pii.status_code == 422 and r_pol_pii.json()["error_code"] == "EDAR_BYSTANDER_PII_FORBIDDEN"


def test_veera_codispatch_chaos_m09_order_and_geojson_wave2(client: TestClient) -> None:
    # VEERA hydraulic co-dispatch on entrapment while primary ambulance remains ALS/BLS
    iid = new_incident(client, entrapment_flag=True)["incident_id"]
    rt = client.post(f"/api/v1/incidents/{iid}/route", json={}).json()
    assert rt["veera_dispatched"] is True
    assert str(rt["veera_unit_id"]).startswith("OD-VEERA-")
    assert not str(rt["ambulance_unit_id"]).startswith("OD-VEERA-")

    # Structured simulator chaos: cut_4g + airway_pitstop on Clip A without hijacking clip_id_used
    sim = client.post("/api/v1/simulator/replay", json={
        "scenario_id": "S_CHAOS", "cadp_clip_id": "A", "monte_carlo_iterations": 20,
        "chaos": {"cut_4g": True, "airway_pitstop": True},
    }).json()
    assert sim["clip_id_used"] == "A"
    step_names = [s["step"] for s in sim["steps"]]
    assert "CHAOS_4G_CUT_2G_SMS_FALLBACK" in step_names
    assert "CHAOS_AIRWAY_COMPROMISED" in step_names
    assert sim["routing_decision"]["stabilize_pitstop_hfr"] is not None

    # M-09: hospital/pitstop milestone still attenuates hazard even when rakshak_response_min > pitstop/OT ETA
    m09_fast_hosp = client.post("/api/v1/ml/survival-curve", json={
        "airway_compromised": True, "rakshak_response_min": 45.0,
        "pitstop_eta_min": 8.0, "chakadola_eta_min": 16.0,
    }).json()
    m09_slow_hosp = client.post("/api/v1/ml/survival-curve", json={
        "airway_compromised": True, "rakshak_response_min": 45.0,
        "pitstop_eta_min": 52.0, "chakadola_eta_min": 56.0,
    }).json()
    assert m09_fast_hosp["survival_at_60m"]["pitstop"] > m09_slow_hosp["survival_at_60m"]["pitstop"]
    assert m09_fast_hosp["survival_at_60m"]["chakadola"] > m09_slow_hosp["survival_at_60m"]["chakadola"]

    # Linear-referenced NH-16 chainage & RFC 7946 Sanjaya GeoJSON +CHK1 single-source dedup
    ctx = client.app.state.ctx  # type: ignore[attr-defined]
    assert ctx.seed.chainage_for(20.1868, 85.6223).startswith("NH-16 Km ")
    assert ctx.seed.chainage_for(20.1868, 85.1000).startswith("Off-corridor near ")

    geo = client.get("/api/v1/export/sanjaya-geojson").json()
    assert len(geo["bbox"]) == 4 and "crs" not in geo["metadata"]
    assert geo["metadata"]["schema"] == "COERS_SANJAYA_RATH_MOI_V1"
    assert client.get("/api/v1/export/sanjaya-geojson?days=999999").status_code == 422

    sos = client.post("/api/v1/ingest/mobile-sos", json={
        "sms_body": "CHK1|19.85123|85.33012|9.4|87|03|1797606000|5A1C",
    }).json()
    sos_inc = client.get(f"/api/v1/incidents/{sos['incident_id']}").json()
    assert sos_inc["trigger_sources"] == ["GSM_2G_SMS"]


def test_wave2_clinical_negations_out_of_turn_hazards_and_multipart_audio(client: TestClient) -> None:
    # Clinical negation inversions across EN / HI / OR / Hinglish
    assert extract_sandbox("Q1_AIRWAY", "saans chal nahi rahi hai", None).answer == "NO"
    assert extract_sandbox("Q2_HEMORRHAGE", "ରକ୍ତ ବନ୍ଦ ହେଉ ନାହିଁ", None).answer == "YES"
    assert extract_sandbox("Q3_UNCONSCIOUS", "No he is not awake", None).answer == "YES"
    assert extract_sandbox("Q3_UNCONSCIOUS", "ସେ ଚେତାରେ ନାହାନ୍ତି", None).answer == "YES"
    assert extract_sandbox("Q3_UNCONSCIOUS", "बेहोश नहीं है", None).answer == "NO"

    # "right" removed from YES_TOKENS -> "give water right now" never falsely answers Q1=YES
    s_water = extract_sandbox("Q1_AIRWAY", "give water right now", None)
    assert s_water.answer is None and "GIVE_WATER_OR_PAINKILLER" in s_water.guards

    # "Near MG Marg" / "act fast" never falsely trip prompt-injection detector
    s_mg = extract_sandbox("Q1_AIRWAY", "Near MG Marg, he is not breathing, act fast!", None)
    assert s_mg.prompt_injection_detected is False and s_mg.answer == "NO"

    # Bounded Indic address/name redaction preserves trailing clinical symptoms while redacting Odia digits
    red = redact("ଗାଁ ଟାଙ୍ଗୀ ପାଖରେ ନିଶ୍ୱାସ ଚାଲୁନି ୯୮୭୬୫ ୪୩୨୧୦")
    assert "ନିଶ୍ୱାସ ଚାଲୁନି" in red
    assert "୯୮୭୬୫" not in red and "[REDACTED_PHONE]" in red

    # Out-of-turn airway + entrapment hazard extraction on Q2_HEMORRHAGE
    iid = new_incident(client)["incident_id"]
    url = f"/api/v1/incidents/{iid}/triage/voice"
    client.post(url, json={"current_fsm_node": "Q1_AIRWAY", "language_code": "en", "button_override": "YES"})
    r_oot = client.post(url, json={
        "current_fsm_node": "Q2_HEMORRHAGE",
        "language_code": "en",
        "transcript": "No heavy bleed, wait he stopped breathing and rider trapped under truck",
    }).json()
    cs = r_oot["extracted_clinical_state"]
    assert cs["airway_status"] == "COMPROMISED"
    assert cs["entrapped"] is True and cs["require_veera_extrication"] is True

    # Multipart .wav upload on API-04
    wav_stub = b"RIFF\x24\x00\x00\x00WAVEfmt " + b"\x00" * 32
    r_mp = client.post(
        url,
        data={"current_fsm_node": "Q3_UNCONSCIOUS", "language_code": "en", "button_override": "YES"},
        files={"file": ("turn.wav", wav_stub, "audio/wav")},
    )
    assert r_mp.status_code == 200 and r_mp.json()["next_fsm_node"] == "Q4_ENTRAPPED"
    r_empty = client.post(url, files={"file": ("empty.wav", b"", "audio/wav")})
    assert r_empty.status_code == 422


def test_wave2_pmrahat_pii_clock_reset_cancel_and_rahveer_idempotency(
    client: TestClient, fakes: FakeServices
) -> None:
    iid = new_incident(client)["incident_id"]
    client.post("/internal/incidents/upsert", json={
        "incident_id": iid, "lat": 20.048112, "lon": 85.471204, "trigger_source": "AIS140",
    })

    # Extra-key PII in API-10 rejected before schema stripping
    r_extra_pii = client.post("/api/v1/pm-rahat/preauth", json={
        "incident_id": iid, "receiving_hfr_id": "IN0410000009",
        "tms_patient_reg_id": "TMS2-OK-1", "bystander_name": "Bikash",
    })
    assert r_extra_pii.status_code == 422 and r_extra_pii.json()["error_code"] == "EDAR_BYSTANDER_PII_FORBIDDEN"

    # HFR ID starting with IN + digit 6..9 is NOT misclassified as a phone number
    r_unemp = client.post("/api/v1/pm-rahat/preauth", json={
        "incident_id": iid, "receiving_hfr_id": "IN6910000001", "tms_patient_reg_id": "TMS2-OK-2",
    })
    assert r_unemp.status_code == 404 or r_unemp.json().get("error_code") != "EDAR_BYSTANDER_PII_FORBIDDEN"

    c_res = client.post("/api/v1/pm-rahat/preauth", json={
        "incident_id": iid, "receiving_hfr_id": "IN0410000009",
        "tms_patient_reg_id": "TMS2-W2-100", "life_threatening_48h_window": False,
    })
    assert c_res.status_code == 201
    cid = c_res.json()["case_id"]

    # Conflicting API-10 replay on same incident returns 409
    r_conf = client.post("/api/v1/pm-rahat/preauth", json={
        "incident_id": iid, "receiving_hfr_id": "IN0410000009", "tms_patient_reg_id": "TMS2-DIFFERENT",
    })
    assert r_conf.status_code == 409 and r_conf.json()["error_code"] == "DUPLICATE_INCIDENT_PREAUTH"

    # API-11 when router is down returns 503 with ZERO unsigned T4 leaves leaked into local_leaves
    ctx = client.app.state.ctx  # type: ignore[attr-defined]
    fakes.down.add("router")
    r_503 = client.post(f"/api/v1/pm-rahat/{cid}/police-approve", json={
        "sho_officer_id": "OD-POL-SHO-KHD-014", "edar_victim_id": "EDAR-W2-1",
    })
    assert r_503.status_code == 503
    assert not any(lf["event_type"] == "T4_EDAR_POLICE_VERIFIED" for lf in ctx.repo.local_leaves)
    fakes.down.discard("router")

    # Fast-forward past 7-day (168h) statutory stabilization cover -> EXPIRED_UNVERIFIED blocks SHO approval
    adv = client.post("/api/v1/simulator/clock/advance", json={"hours": 170.0}).json()
    c_tick = next(x for x in adv["cases"] if x["case_id"] == cid)
    assert c_tick["case_status"] == "EXPIRED_UNVERIFIED"
    r_lapsed = client.post(f"/api/v1/pm-rahat/{cid}/police-approve", json={
        "sho_officer_id": "OD-POL-SHO-KHD-014", "edar_victim_id": "EDAR-W2-1",
    })
    assert r_lapsed.status_code == 422 and r_lapsed.json()["error_code"] == "STATUTORY_DEADLINE_LAPSED"

    # Reset statutory clock back to 0h NTP and verify case rebases cleanly to 0h elapsed
    rst = client.post("/api/v1/simulator/clock/reset").json()
    assert rst["offset_hours"] == 0.0
    c_reset = next(x for x in rst["cases"] if x["case_id"] == cid)
    assert c_reset["case_status"] == "PROVISIONAL_STABILIZATION"
    assert c_reset["elapsed_unverified_hours"] == 0.0

    # Incident cancellation endpoint blocks PM-RAHAT and excludes from Sanjaya GeoJSON
    iid_cancel = new_incident(client, lat=20.12, lon=85.58)["incident_id"]
    rc = client.post(f"/api/v1/incidents/{iid_cancel}/cancel")
    assert rc.status_code == 200 and rc.json()["status"] == "CANCELLED_FALSE_ALARM"
    geo_ids = {f["id"] for f in client.get("/api/v1/export/sanjaya-geojson").json()["features"]}
    assert iid_cancel not in geo_ids
    assert client.post("/api/v1/pm-rahat/preauth", json={
        "incident_id": iid_cancel, "receiving_hfr_id": "IN0410000009", "tms_patient_reg_id": "TMS2-CANC",
    }).status_code == 422

    # API-13 Idempotency-Key replay & per_helper_share_inr
    poa = client.post("/api/v1/rah-veer/poa-handshake", json={
        "incident_id": iid, "bystander_ephemeral_pubkey_hex": "2" * 64, "emt_unit_id": "OD-108-ALS-003",
        "handover_geohash7": "tdr1y7x", "bystander_ed25519_sig": "3" * 128, "emt_ed25519_sig": "4" * 128,
    }).json()
    claim_key = str(uuid.uuid4())
    claim_body = {
        "poa_token_id": poa["poa_token_id"], "bystander_ephemeral_pubkey_hex": "2" * 64,
        "pfms_challenge_nonce": "nonce-w2", "challenge_ed25519_sig": "5" * 128,
    }
    cl1 = client.post("/api/v1/rah-veer/verify-claim", json=claim_body, headers={"Idempotency-Key": claim_key})
    cl2 = client.post("/api/v1/rah-veer/verify-claim", json=claim_body, headers={"Idempotency-Key": claim_key})
    assert cl1.status_code == 200 and cl1.json()["per_helper_share_inr"] == 25000
    assert cl2.headers.get("Idempotent-Replayed") == "true" and cl1.json() == cl2.json()


def test_wave2_chaos_bool_m09_m10_evals_rfc6962_and_sse_uuid(client: TestClient) -> None:
    # API-17 boolean ct_down: True succeeds and restores Level-1 hospital CT state afterwards
    r_sim = client.post("/api/v1/simulator/replay", json={
        "scenario_id": "S_BOOL_CT", "cadp_clip_id": "B", "monte_carlo_iterations": 20,
        "chaos": {"ct_down": True},
    })
    assert r_sim.status_code == 200
    ctx = client.app.state.ctx  # type: ignore[attr-defined]
    assert ctx.seed.hospital("IN0410000009")["ct_functional"] is True
    assert ctx.seed.hospital("IN0410000001")["ct_functional"] is True
    assert "IN0410000009" not in ctx.chaos_ct_down

    # Invalid clip_id rejected with 422 UNKNOWN_CLIP
    r_bad_clip = client.post("/api/v1/simulator/replay", json={"clip_id": "Z"})
    assert r_bad_clip.status_code == 422 and r_bad_clip.json()["error_code"] == "UNKNOWN_CLIP"

    # M-10 fleet-wide expected ETA saved & GET /hawkes-staging alias
    st = client.get("/api/v1/ml/hawkes-staging?condition=MONSOON_RAIN&hour_ist=21").json()
    assert 0.5 < st["summary"]["mean_eta_saved_min"] < 15.0

    # M-09 pitstop_eta_min=None gates optimal_pathway to direct_tpl, and extra keys return 422
    m09_none = client.post("/api/v1/ml/survival-curve", json={
        "airway_compromised": True, "pitstop_eta_min": None, "chakadola_eta_min": 32.0,
    }).json()
    assert m09_none["survival_at_60m"]["optimal_pathway"] == "direct_tpl"
    assert client.post("/api/v1/ml/survival-curve", json={"unknown_param": 1}).status_code == 422

    # Evals bundle, legacy audio alias, and SSE invalid incident_id -> 400
    ev_bundle = client.get("/api/v1/evals")
    assert ev_bundle.status_code == 200 and "stratified_eval" in ev_bundle.json()
    aud_legacy = client.get("/api/v1/audio/or/P_ACT_NO_HELMET_REMOVAL")
    assert aud_legacy.status_code in (200, 404)
    if aud_legacy.status_code == 404:
        assert aud_legacy.json()["error_code"] == "AUDIO_NOT_AVAILABLE"
    assert client.get("/api/v1/stream/events?incident_id=not-a-uuid").status_code == 400

    # Cross-incident duplicate SHA-256 evidence digest rejected with 409
    first_ev = {**MOI_EXAMPLE, "lat": 20.061, "lon": 85.481}
    digest = hashlib.sha256(b"unique-wave2-clip").hexdigest()
    first_ev["sha256_digest"] = digest
    assert client.post("/api/v1/ingest/rtsp-moi", json=first_ev).status_code == 201
    second_ev = {**MOI_EXAMPLE, "lat": 20.285, "lon": 85.825, "sha256_digest": digest}
    r_dup_sha = client.post("/api/v1/ingest/rtsp-moi", json=second_ev)
    assert r_dup_sha.status_code == 409 and r_dup_sha.json()["error_code"] == "DUPLICATE_EVIDENCE_SHA256"

    # Balanced RFC 6962 Merkle tree hash parity for non-power-of-two leaf counts (n=3)
    l0 = hashlib.sha256(b"\x00leaf0").digest()
    l1 = hashlib.sha256(b"\x00leaf1").digest()
    l2 = hashlib.sha256(b"\x00leaf2").digest()
    n01 = hashlib.sha256(b"\x01" + l0 + l1).digest()
    expected_root_3 = hashlib.sha256(b"\x01" + n01 + l2).hexdigest()
    assert _rfc6962_mth([l0, l1, l2]).hex() == expected_root_3
