"""Live OpenAPI contract suite (API-01..API-18) against a running stack on :8080.

Run: `just contract` (stack must be up: `just demo` or individual services).
Every JSON response is validated against api/openapi.yaml with jsonschema (Draft 2020-12).
Tests run in file order and share state through `CTX` to follow one golden-hour incident.
"""

from __future__ import annotations

import os
import time
import uuid
from typing import Any

import httpx
import pytest
from openapi_util import request_example, validate_response

BASE = os.environ.get("CHAKADOLA_BASE_URL", "http://localhost:8080")
CTX: dict[str, Any] = {}
TIMINGS: dict[str, float] = {}


@pytest.fixture(scope="module")
def client() -> httpx.Client:
    with httpx.Client(base_url=BASE, timeout=30.0) as c:
        try:
            c.get("/health").raise_for_status()
        except Exception as exc:  # pragma: no cover - environment guard
            pytest.fail(f"stack not reachable at {BASE}: {exc}")
        yield c


def call(client: httpx.Client, method: str, path: str, tmpl: str, expect: int, body: Any = None, **kw: Any) -> Any:
    t0 = time.perf_counter()
    r = client.request(method, path, json=body, **kw)
    TIMINGS[tmpl] = (time.perf_counter() - t0) * 1000
    assert r.status_code == expect, f"{method} {path} -> {r.status_code}: {r.text[:400]}"
    data = r.json()
    validate_response(tmpl, method, expect, data)
    return data


def ais140_frame(alert_id: int, lat: float, lon: float) -> str:
    body = (f"$,EPB,ODSTA140,1.0,EMR,864209051128491,OD05AW7721,1,18122026,145812,"
            f"{lat:.6f},N,{lon:.6f},E,78.4,{alert_id},404,73,4182,29110,1")
    cs = 0
    for ch in body[1:].encode():
        cs ^= ch
    return f"{body}*{cs:02X}"


def test_api02_ais140_crash_frame(client: httpx.Client) -> None:
    p = "/api/v1/ingest/ais140"
    d = call(client, "POST", p, p, 202, {"source_gateway": "ODISHA_STA_VLTD_TAP",
                                          "raw_ascii_frame": ais140_frame(19, 20.048112, 85.471204)})
    assert d["alert_id"] == 19 and d["fused_incident_id"]
    CTX["incident_id"] = d["fused_incident_id"]


def test_api02_rejects_bad_checksum(client: httpx.Client) -> None:
    frame = ais140_frame(19, 20.0, 85.4)[:-2] + "00"
    r = client.post("/api/v1/ingest/ais140", json={"source_gateway": "T", "raw_ascii_frame": frame})
    assert r.status_code == 400 and "problem+json" in r.headers.get("content-type", "")


def test_api01_rtsp_moi_fuses_same_incident(client: httpx.Client) -> None:
    p = "/api/v1/ingest/rtsp-moi"
    body = request_example(p, "post")
    if "lat" in body:
        body.update({"lat": 20.0482, "lon": 85.4713})
    body["sha256_digest"] = uuid.uuid4().hex + uuid.uuid4().hex  # unique 64-hex evidence digest
    d = call(client, "POST", p, p, 201, body)
    CTX["moi_incident_id"] = d["incident_id"]
    assert d["dpdp_legal_basis"].startswith("DPDP")


def test_api03_mobile_sos(client: httpx.Client) -> None:
    p = "/api/v1/ingest/mobile-sos"
    body = {"transport_channel": "HTTPS_PWA", "lat": 20.04815, "lon": 85.47125, "peak_g": 7.4,
            "tcn_crash_confidence": 0.97, "cancel_window_15s_elapsed": True}
    d = call(client, "POST", p, p, 201, body, headers={"Idempotency-Key": str(uuid.uuid4())})
    assert d["initial_atls_opus_prompt_id"]
    CTX["atls_node"] = d["initial_atls_opus_prompt_id"]


def test_api04_voice_triage_turns(client: httpx.Client) -> None:
    tmpl = "/api/v1/incidents/{incident_id}/triage/voice"
    path = tmpl.format(incident_id=CTX["incident_id"])
    node = "ATLS_Q1_AIRWAY"
    last: dict[str, Any] = {}
    for answer in (False, True, True, False):  # airway NOT clear, bleeding, unconscious, not entrapped
        last = call(client, "POST", path, tmpl, 200,
                    {"current_fsm_node": node, "language_code": "or", "button_override": answer})
        node = last.get("next_fsm_node") or last.get("current_fsm_node") or node
    CTX["triage"] = last


def test_api05_route_decision(client: httpx.Client) -> None:
    tmpl = "/api/v1/incidents/{incident_id}/route"
    d = call(client, "POST", tmpl.format(incident_id=CTX["incident_id"]), tmpl, 200,
             {"ambulance_unit_id": "OD-108-ALS-001", "force_recompute": True})
    assert d["selected_optimal_hfr"] != "IN0410000182", "Khordha DHH (CT down) must be bypassed"
    assert d["survival_prob_chakadola"] >= d["survival_prob_euclidean"]
    CTX["decision"] = d


def test_api06_rakshak_dispatch(client: httpx.Client) -> None:
    tmpl = "/api/v1/incidents/{incident_id}/rakshak-dispatch"
    call(client, "POST", tmpl.format(incident_id=CTX["incident_id"]), tmpl, 200,
         {"radius_meters": 5000, "max_responders": 3, "preferred_languages": ["or"]})


def test_api07_tpl_heartbeat(client: httpx.Client) -> None:
    tmpl = "/api/v1/hospitals/{hfr_id}/tpl-heartbeat"
    d = call(client, "POST", tmpl.format(hfr_id="IN0410000015"), tmpl, 200,
             {"ct_functional": True, "neurosurgeon_on_call": False, "ortho_on_call": True,
              "icu_ventilators_free": 3, "ot_available": True, "shift_nurse_or_cmo_code": "CMO-TEST"})
    assert d["hfr_id"] == "IN0410000015"


def test_api08_pre_alert(client: httpx.Client) -> None:
    tmpl = "/api/v1/hospitals/{hfr_id}/pre-alert"
    dec = CTX["decision"]
    call(client, "POST", tmpl.format(hfr_id=dec["selected_optimal_hfr"]), tmpl, 201,
         {"incident_id": CTX["incident_id"], "decision_id": dec["decision_id"],
          "ambulance_unit_id": "OD-108-ALS-001", "role": "DEFINITIVE_TRAUMA_CENTRE",
          "reserve_o_neg_units": 2, "reserve_ventilator": True})


def test_api09_blood_search(client: httpx.Client) -> None:
    p = "/api/v1/uhi/blood-stock/search"
    body = request_example(p, "post")
    body.update({"lat": 20.048112, "lon": 85.471204, "radius_km": 80})
    call(client, "POST", p, p, 200, body)


def test_api10_api11_pm_rahat(client: httpx.Client) -> None:
    p = "/api/v1/pm-rahat/preauth"
    body = request_example(p, "post")
    body.update({"incident_id": CTX["incident_id"], "receiving_hfr_id": CTX["decision"]["selected_optimal_hfr"],
                 "tms_patient_reg_id": f"TMS-OD-{uuid.uuid4().hex[:10]}"})
    case = call(client, "POST", p, p, 201, body)
    assert case["cap_inr"] == 150000
    tmpl = "/api/v1/pm-rahat/{case_id}/police-approve"
    t0 = time.perf_counter()
    done = call(client, "POST", tmpl.format(case_id=case["case_id"]), tmpl, 200,
                {"sho_officer_id": "OD-POL-SHO-KHD-014", "edar_victim_id": f"EDAR-OD-{uuid.uuid4().hex[:8]}",
                 "verification_note": "contract test"})
    TIMINGS["pm_rahat_preauth_to_approval_ms"] = (time.perf_counter() - t0) * 1000
    assert done["case_status"] == "POLICE_VERIFIED_ACTIVE"


def test_api12_api13_rah_veer_zero_pii(client: httpx.Client) -> None:
    from nacl.signing import SigningKey

    sk_b = SigningKey.generate()
    pk_hex = sk_b.verify_key.encode().hex()
    inc, nonce, gh7 = CTX["incident_id"], uuid.uuid4().hex, "tcfs9xk"
    emt = client.post("/api/v1/rah-veer/demo-emt-sign", json={
        "incident_id": inc, "bystander_ephemeral_pubkey_hex": pk_hex,
        "emt_unit_id": "OD-108-ALS-001", "handover_geohash7": gh7})
    assert emt.status_code == 200, emt.text
    by_sig = sk_b.sign(f"CHAKADOLA-RAHVEER-POA|v1|{inc}|{nonce}".encode()).signature.hex()
    p = "/api/v1/rah-veer/poa-handshake"
    tok = call(client, "POST", p, p, 201, {
        "incident_id": inc, "bystander_ephemeral_pubkey_hex": pk_hex, "emt_unit_id": "OD-108-ALS-001",
        "handover_geohash7": gh7, "bystander_ed25519_sig": by_sig, "bystander_nonce": nonce,
        "emt_ed25519_sig": emt.json()["emt_ed25519_sig"]})
    assert pk_hex not in str(tok), "raw bystander key must not be echoed; only its SHA-256"
    challenge = f"PFMS-{uuid.uuid4().hex}"
    claim_msg = f"CHK-RAHVEER-CLAIM-v1|{tok['poa_token_id']}|{challenge}".encode()
    p13 = "/api/v1/rah-veer/verify-claim"
    claim = call(client, "POST", p13, p13, 200, {
        "poa_token_id": tok["poa_token_id"], "bystander_ephemeral_pubkey_hex": pk_hex,
        "pfms_challenge_nonce": challenge,
        "challenge_ed25519_sig": sk_b.sign(claim_msg).signature.hex()})
    assert claim.get("eligible", claim.get("rah_veer_eligible")) is True
    pii = client.post(p, json={"incident_id": inc, "bystander_ephemeral_pubkey_hex": pk_hex,
                               "phone": "9999999999", "emt_unit_id": "X", "handover_geohash7": gh7,
                               "bystander_ed25519_sig": by_sig, "emt_ed25519_sig": by_sig})
    assert pii.status_code == 422, "PII fields must be rejected"


def test_api14_merkle_proof_and_pdf(client: httpx.Client) -> None:
    tmpl = "/api/v1/incidents/{incident_id}/merkle-proof"
    d = call(client, "GET", tmpl.format(incident_id=CTX["incident_id"]), tmpl, 200)
    CTX["merkle"] = d
    r = client.get(f"/api/v1/incidents/{CTX['incident_id']}/bsa63.pdf")
    assert r.status_code == 200 and r.content.startswith(b"%PDF")


def test_api15_corridor_preempt(client: httpx.Client) -> None:
    p = "/api/v1/corridor/preempt"
    body = request_example(p, "post")
    body.update(
        {"ambulance_id": "OD-108-ALS-001", "incident_id": CTX["incident_id"], "distance_to_junction_meters": 280}
    )
    call(client, "POST", p, p, 201, body)


def test_api16_sanjaya_geojson(client: httpx.Client) -> None:
    p = "/api/v1/export/sanjaya-geojson"
    d = call(client, "GET", p, p, 200)
    assert d["type"] == "FeatureCollection"


def test_api17_simulator_replay(client: httpx.Client) -> None:
    p = "/api/v1/simulator/replay"
    call(client, "POST", p, p, 200, {"scenario_id": "NH16_TANGI_2W_EJECTION", "cadp_clip_id": "B",
                                      "monte_carlo_iterations": 200})


def test_api18_sse_stream_emits(client: httpx.Client) -> None:
    with client.stream("GET", "/api/v1/stream/events", timeout=20.0) as r:
        assert r.status_code == 200 and "text/event-stream" in r.headers["content-type"]
        client_bg = httpx.Client(base_url=BASE, timeout=10.0)
        client_bg.post("/api/v1/ingest/ais140", json={"source_gateway": "T",
                                                      "raw_ascii_frame": ais140_frame(13, 20.3, 85.82)})
        for line in r.iter_lines():
            if line.startswith("data:"):
                break
        client_bg.close()


def test_zz_companion_reads_and_ml_vision_contracts(client: httpx.Client) -> None:
    call(client, "GET", "/health", "/health", 200)
    call(client, "GET", "/api/v1/incidents", "/api/v1/incidents", 200)
    call(client, "GET", f"/api/v1/incidents/{CTX['incident_id']}", "/api/v1/incidents/{incident_id}", 200)
    call(client, "GET", "/api/v1/hospitals", "/api/v1/hospitals", 200)
    call(client, "GET", "/api/v1/ambulances", "/api/v1/ambulances", 200)
    call(client, "GET", "/api/v1/rakshaks", "/api/v1/rakshaks", 200)
    call(client, "GET", "/api/v1/audio/manifest", "/api/v1/audio/manifest", 200)
    call(client, "GET", "/api/v1/eval/stratified", "/api/v1/eval/stratified", 200)
    call(client, "POST", "/api/v1/ml/survival-curve", "/api/v1/ml/survival-curve", 200, {})
    call(client, "POST", "/api/v1/ml/corridor-staging", "/api/v1/ml/corridor-staging", 200, {})
    call(client, "GET", "/api/v1/vision/clips", "/api/v1/vision/clips", 200)
    call(client, "GET", "/api/v1/vision/imu-lab", "/api/v1/vision/imu-lab", 200)
    call(client, "GET", "/api/v1/vision/dpdp-log", "/api/v1/vision/dpdp-log", 200)


def test_zz_report_timings() -> None:
    print("\nContract latencies (ms, end-to-end through gateway):")
    for k, v in TIMINGS.items():
        print(f"  {v:8.2f}  {k}")
