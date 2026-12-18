"""All 18 openapi routes + helper reads through the :8080 gateway with fake downstreams (schema-validated)."""

from __future__ import annotations

import uuid

from conftest import MOI_EXAMPLE, FakeServices, new_incident
from fastapi.testclient import TestClient
from schema_util import path_schema, validate


def test_health(client: TestClient) -> None:
    h = client.get("/health").json()
    assert h["dpi_adapter_mode"] == "sandbox_local" and h["persistence"] == "memory"
    assert h["downstream"] == {"ingestor": "ok", "router": "ok", "vision": "ok"}
    assert h["atls_catalog"]["clinical_review_status"] == "PENDING_CLINICIAN_AND_NATIVE_SPEAKER_REVIEW"


def test_api01_rtsp_moi(client: TestClient, fakes: FakeServices) -> None:
    out = new_incident(client)
    validate(out, "IngestIncidentResponse")
    assert out["merkle_source"] == "router_crypto_ed25519" and out["predicted_iss_tier"] == "SEVERE_16_24"
    inc = client.get(f"/api/v1/incidents/{out['incident_id']}").json()
    validate({k: inc[k] for k in inc if k not in ("evidence", "latest_triage", "latest_route", "pm_rahat_case_id",
                                                     "dpdp_log", "er_brief")}, "CrashIncident")
    assert inc["dpdp_log"]["legal_basis"] == "DPDP_SEC_7F_MEDICAL_EMERGENCY"
    assert "OD02BX4819" not in client.get(f"/api/v1/incidents/{out['incident_id']}").text  # VRN never exposed
    assert any(e and e["type"] == "incident.detected" for e in fakes.events)
    bad = client.post("/api/v1/ingest/rtsp-moi", json={**MOI_EXAMPLE, "faces_plates_redacted_in_ram": False})
    assert bad.status_code == 422 and bad.headers["content-type"].startswith("application/problem+json")


def test_api01_idempotency(client: TestClient) -> None:
    key = str(uuid.uuid4())
    a = client.post("/api/v1/ingest/rtsp-moi", json=MOI_EXAMPLE, headers={"Idempotency-Key": key})
    b = client.post("/api/v1/ingest/rtsp-moi", json=MOI_EXAMPLE, headers={"Idempotency-Key": key})
    assert a.json() == b.json() and b.headers.get("Idempotent-Replayed") == "true"


def test_api02_api03_proxy(client: TestClient) -> None:
    r = client.post("/api/v1/ingest/ais140", json={"source_gateway": "X", "raw_ascii_frame": "$,EPB"})
    assert r.status_code == 202
    validate(r.json(), "AIS140IngestResponse")
    r = client.post("/api/v1/ingest/mobile-sos", json={"transport_channel": "HTTPS_PWA", "lat": 20.05, "lon": 85.47,
                                                       "peak_g": 9.1, "tcn_crash_confidence": 0.94,
                                                       "cancel_window_15s_elapsed": True})
    assert r.status_code == 201
    body = r.json()
    validate(body, "MobileSOSResponse")
    assert body["initial_atls_opus_prompt_id"] == "ATLS_START_SCENE_SAFETY"  # non-catalog id rewritten (R-01)
    assert client.get(f"/api/v1/incidents/{body['incident_id']}").status_code == 200


def test_api04_triage_turns(client: TestClient, fakes: FakeServices) -> None:
    iid = new_incident(client)["incident_id"]
    url = f"/api/v1/incidents/{iid}/triage/voice"
    r = client.post(url, json={"current_fsm_node": "Q1_AIRWAY", "language_code": "or",
                               "transcript": "ଘଡ଼ଘଡ଼ ଶବ୍ଦ ହେଉଛି। ମୋ ନମ୍ବର 9876543210"})
    body = r.json()
    validate(body, "TriageAssessmentResponse")
    assert body["deterministic_opus_prompt_id"] == "ATLS_ACT_JAW_THRUST" and body["next_fsm_node"] == "Q2_HEMORRHAGE"
    assert "9876543210" not in body["transcript_redacted"]
    for ans in ("YES", "YES", "YES"):
        body = client.post(url, json={"current_fsm_node": body["next_fsm_node"], "language_code": "or",
                                      "button_override": ans}).json()
    assert body["next_fsm_node"] == "DONE" and body["extracted_clinical_state"]["require_veera_extrication"]
    assert any(e["payload"].get("kind") == "VEERA_EXTRICATION_REQUESTED" for e in fakes.events if e)
    cs = body["extracted_clinical_state"]
    assert 0.2 <= cs["shock_index_est"] <= 3.5 and set(cs["syndromic_vector"]) >= {"airway", "bleed", "tbi"}
    assert client.get(f"/api/v1/incidents/{iid}").json()["status"] == "TRIAGED"
    r = client.post(f"/api/v1/incidents/{uuid.uuid4()}/triage/voice",
                    json={"current_fsm_node": "Q1_AIRWAY", "language_code": "en"})
    assert r.status_code == 404


def test_api05_06_route_and_rakshaks(client: TestClient, fakes: FakeServices) -> None:
    iid = new_incident(client)["incident_id"]
    r = client.post(f"/api/v1/incidents/{iid}/route", json={"ambulance_unit_id": "OD-108-ALS-003"})
    validate(r.json(), "RoutingDecision")
    assert r.json()["solver_source"] == "chakadola_router_m08"
    sent = next(c for c in fakes.calls if c[2] == "/internal/route")
    assert sent
    assert any(e and e["type"] == "route.decided" for e in fakes.events)
    amb = next(a for a in client.get("/api/v1/ambulances").json() if a["unit_id"] == "OD-108-ALS-003")
    assert amb["status"] == "DISPATCHED" and amb["assigned_incident_id"] == iid
    r = client.post(f"/api/v1/incidents/{iid}/rakshak-dispatch", json={})
    validate(r.json(), "RakshakDispatchResponse")
    assert "SECRET" not in r.text


def test_api07_08_09_proxies(client: TestClient) -> None:
    hb = {"ct_functional": False, "neurosurgeon_on_call": True, "ortho_on_call": True, "icu_ventilators_free": 2,
          "ot_available": True}
    r = client.post("/api/v1/hospitals/IN0410000001/tpl-heartbeat", json=hb)
    validate(r.json(), "HospitalFacilityTPL")
    r = client.post("/api/v1/hospitals/IN0410000009/pre-alert", json={
        "incident_id": str(uuid.uuid4()), "decision_id": str(uuid.uuid4()), "ambulance_unit_id": "OD-108-ALS-003",
        "role": "DEFINITIVE_TRAUMA_CENTRE"})
    assert r.status_code == 201
    validate(r.json(), "PreAlertResponse")
    r = client.post("/api/v1/uhi/blood-stock/search", json={"lat": 20.0, "lon": 85.4, "radius_km": 45,
                                                            "blood_groups": ["O_NEG"]})
    validate(r.json(), schema=path_schema("/api/v1/uhi/blood-stock/search", "post", "200"))


def test_api12_13_rahveer(client: TestClient) -> None:
    iid = str(uuid.uuid4())
    req = {"incident_id": iid, "bystander_ephemeral_pubkey_hex": "1" * 64, "emt_unit_id": "OD-108-ALS-003",
           "handover_geohash7": "tdr1y7x", "bystander_ed25519_sig": "2" * 128, "emt_ed25519_sig": "3" * 128}
    r = client.post("/api/v1/rah-veer/poa-handshake", json=req)
    assert r.status_code == 201
    validate(r.json(), "GoodSamaritanPoAToken")
    r = client.post("/api/v1/rah-veer/verify-claim", json={
        "poa_token_id": str(uuid.uuid4()), "bystander_ephemeral_pubkey_hex": "1" * 64,
        "pfms_challenge_nonce": "n1", "challenge_ed25519_sig": "4" * 128})
    validate(r.json(), schema=path_schema("/api/v1/rah-veer/verify-claim", "post", "200"))


def test_api14_15_16_and_reads(client: TestClient) -> None:
    iid = new_incident(client)["incident_id"]
    r = client.get(f"/api/v1/incidents/{iid}/merkle-proof")
    body = r.json()
    validate(body, schema=path_schema("/api/v1/incidents/{incident_id}/merkle-proof", "get", "200"))
    assert body["bsa_sec63_pdf_url"] == f"http://localhost:8080/api/v1/incidents/{iid}/bsa63.pdf"
    pdf = client.get(f"/api/v1/incidents/{iid}/bsa63.pdf")
    assert pdf.headers["content-type"] == "application/pdf" and pdf.content.startswith(b"%PDF")
    r = client.post("/api/v1/corridor/preempt", json={
        "ambulance_id": "OD-108-ALS-003", "incident_id": iid, "junction_id": "BBSR-ATCS-KHANDAGIRI-J04",
        "distance_to_junction_meters": 300, "phase_requested": "NB_THROUGH_GREEN_EXT"})
    assert r.status_code == 201
    validate(r.json(), "GreenCorridorSignalLease")
    geo = client.get("/api/v1/export/sanjaya-geojson").json()
    validate(geo, schema=path_schema("/api/v1/export/sanjaya-geojson", "get", "200"))
    assert geo["features"][0]["geometry"]["type"] == "Point"
    assert len(client.get("/api/v1/incidents").json()) == 1
    assert len(client.get("/api/v1/hospitals").json()) == 18
    assert len(client.get("/api/v1/rakshaks").json()) == 30
    assert client.get("/api/v1/eval/stratified").status_code == 200
    assert isinstance(client.get("/api/v1/merkle/leaves").json(), list)
    assert client.get("/api/v1/pm-rahat/cases").json() == []
    r = client.post("/api/v1/simulator/chaos", json={"hfr_id": "IN0410000001", "ct_functional": False})
    assert r.json()["applied_via"] == "router_tpl_heartbeat"


def test_api18_sse_proxy(client: TestClient) -> None:
    with client.stream("GET", "/api/v1/stream/events") as r:
        assert r.headers["content-type"].startswith("text/event-stream")
        text = b"".join(r.iter_raw()).decode()
    assert "event: incident.detected" in text


def test_cors(client: TestClient) -> None:
    r = client.options("/health", headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET"})
    assert r.headers.get("access-control-allow-origin") == "http://localhost:3000"


def test_ui_contract_extras(client: TestClient, fakes: FakeServices) -> None:
    iid = new_incident(client)["incident_id"]
    client.post("/internal/incidents/upsert", json={"incident_id": iid, "lat": 20.05, "lon": 85.47,
                                                    "trigger_source": "AIS140"})
    client.post("/api/v1/pm-rahat/preauth", json={"incident_id": iid, "receiving_hfr_id": "IN0410000009",
                                                  "tms_patient_reg_id": "TMS2-UI"})
    row = client.get("/api/v1/pm-rahat/cases").json()[0]
    validate({k: row[k] for k in row}, "PMRahatPreAuthCase")
    assert {"trigger_sources", "merkle_root_hash", "created_at_utc"} <= set(row)
    assert all("lat" in h and "lon" in h for h in client.get("/api/v1/hospitals").json())
    det = next(e for e in fakes.events if e and e["type"] == "incident.detected")
    assert {"lat", "lon", "moi"} <= set(det["payload"])
    client.post("/api/v1/hospitals/IN0410000009/pre-alert", json={
        "incident_id": iid, "decision_id": str(uuid.uuid4()), "ambulance_unit_id": "OD-108-ALS-003",
        "role": "DEFINITIVE_TRAUMA_CENTRE"})
    assert any(e and e["type"] == "hospital.prealert" and e["payload"]["hfr_id"] == "IN0410000009"
               for e in fakes.events)
    client.post(f"/api/v1/incidents/{iid}/route", json={"ambulance_unit_id": "OD-108-ALS-003"})
    rd = next(e for e in fakes.events if e and e["type"] == "route.decided")["payload"]
    assert rd["ambulance_unit_id"] == "OD-108-ALS-003" and rd["route_polyline"]


def test_rust_integration_facts(client: TestClient, fakes: FakeServices) -> None:
    iid = new_incident(client)["incident_id"]
    r = client.post(f"/api/v1/incidents/{iid}/route", json={"ambulance_unit_id": "OD-108-ALS-003"}).json()
    assert r["route_polyline"] == [[85.47, 20.04], [85.77, 20.23]]  # router [lat,lon] -> [lon,lat]
    assert [x["event_type"] for x in fakes.leaves] == ["T0_CRASH_DETECTED", "T2_108_DISPATCHED"]
    r = client.post("/api/v1/rah-veer/demo-emt-sign", json={
        "incident_id": iid, "bystander_ephemeral_pubkey_hex": "1" * 64, "emt_unit_id": "OD-108-ALS-003",
        "handover_geohash7": "tdr1y7x"})
    assert r.status_code == 200 and len(r.json()["emt_ed25519_sig"]) == 128
    n = len(fakes.events)
    client.post("/internal/incidents/upsert", json={"incident_id": str(uuid.uuid4()), "lat": 20.1, "lon": 85.5,
                                                    "trigger_source": "AIS140"})
    assert not any(e and e["type"].startswith("incident.") for e in fakes.events[n:])  # ingestor already announced
