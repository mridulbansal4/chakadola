"""Fakes for ingestor/router/vision via httpx.MockTransport so tests pass with nothing else running."""

from __future__ import annotations

import hashlib
import json
import re
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from chakadola_orchestrator.app import create_app
from chakadola_orchestrator.catalog import ProtocolCatalog
from chakadola_orchestrator.clock import Clock
from chakadola_orchestrator.config import Settings

REPO = Path(__file__).resolve().parents[3]
CATALOG_PATH = REPO / "ai" / "prompts" / "atls_protocol.json"
T0 = datetime(2026, 12, 18, 14, 58, 11, tzinfo=UTC)


class FakeServices:
    def __init__(self) -> None:
        self.down: set[str] = set()
        self.calls: list[tuple[str, str, str]] = []
        self.events: list[dict[str, Any]] = []
        self.leaves: list[dict[str, Any]] = []
        self.root = "0" * 64
        self.seed = json.loads((REPO / "data/seed/odisha_nh16.json").read_text(encoding="utf-8"))

    def handler(self, request: httpx.Request) -> httpx.Response:
        port = request.url.port
        service = {8081: "ingestor", 8082: "router", 8083: "vision"}.get(port or 0, "other")
        path = request.url.path
        self.calls.append((service, request.method, path))
        if service in self.down or service == "other":
            raise httpx.ConnectError("connection refused", request=request)
        body: Any = None
        if request.content and request.headers.get("content-type", "").startswith("application/json"):
            body = json.loads(request.content)
        if path == "/health":
            return httpx.Response(200, json={"status": "ok", "service": service})
        return getattr(self, service)(request.method, path, body, request)

    def ingestor(self, method: str, path: str, body: Any, req: httpx.Request) -> httpx.Response:
        if path == "/internal/incidents/fuse":
            return httpx.Response(200, json={"incident_id": str(uuid.uuid4()), "fused": False,
                                             "trigger_quorum_count": 1})
        if path == "/internal/events":
            self.events.append(body)
            return httpx.Response(202)
        if path == "/api/v1/ingest/ais140":
            return httpx.Response(202, json={"packet_id": 1, "packet_type": "EPB", "alert_id": 19,
                                             "raw_frame_hash": "a" * 64, "parse_latency_us": 120,
                                             "fused_incident_id": None})
        if path == "/api/v1/ingest/mobile-sos":
            return httpx.Response(201, json={"incident_id": str(uuid.uuid4()), "trigger_sources": ["MOBILE_SOS"],
                                             "initial_atls_opus_prompt_id": "FREEFORM_HACK", "status": "DETECTED"})
        if path == "/api/v1/stream/events":
            data = json.dumps({"event_id": str(uuid.uuid4()), "type": "incident.detected", "incident_id": None,
                               "ts_ms": 1, "payload": {}})
            return httpx.Response(200, content=f"event: incident.detected\ndata: {data}\n\n".encode(),
                                  headers={"content-type": "text/event-stream"})
        return httpx.Response(404, json={"detail": "nope"})

    def router(self, method: str, path: str, body: Any, req: httpx.Request) -> httpx.Response:
        if path == "/internal/merkle/append":
            payload_sha = hashlib.sha256(json.dumps(body["payload"], sort_keys=True).encode()).hexdigest()
            new_root = hashlib.sha256((self.root + payload_sha).encode()).hexdigest()
            leaf = {"leaf_index": len(self.leaves), "incident_id": body["incident_id"],
                    "event_type": body["event_type"], "payload_sha256": payload_sha, "prev_root_hash": self.root,
                    "new_root_hash": new_root, "ed25519_node_sig": "ab" * 64}
            self.root = new_root
            self.leaves.append(leaf)
            return httpx.Response(200, json=leaf)
        if path == "/internal/route":
            return httpx.Response(200, json={
                "decision_id": str(uuid.uuid4()), "incident_id": body["incident_id"], "solver_latency_ms": 1.2,
                "euclidean_nearest_hfr": "IN0410000214", "selected_optimal_hfr": "IN0410000009",
                "stabilize_pitstop_hfr": "IN0410000214" if body["severity"]["airway_compromised"] else None,
                "survival_prob_euclidean": 0.41, "survival_prob_chakadola": 0.78,
                "bypass_reasons": ["IN0410000214: LEVEL_4_CHC"], "soft_lock_expires_at": "2026-12-18T15:30:00Z",
                "euclidean_eta_min": 9.0, "chakadola_eta_min": 31.0, "legacy_total_min": 96.0,
                "chakadola_total_min": 44.0, "solve_micros": 900, "route_polyline": [[20.04, 85.47], [20.23, 85.77]]})
        if path == "/internal/rakshaks/nearest":
            return httpx.Response(200, json=[{"rakshak_id": "RKS-OD-007", "district": "Khordha", "languages": ["or"],
                                              "active_status": "ACTIVE", "completed_assists_count": 3,
                                              "contact_cipher_aes256": "SECRET"}])
        if path == "/internal/hospitals":
            return httpx.Response(200, json=[{**h, "last_heartbeat_at": "2026-12-18T14:00:00Z"}
                                             for h in self.seed["hospitals"]])
        m = re.match(r"^/api/v1/hospitals/([^/]+)/(tpl-heartbeat|pre-alert)$", path)
        if m and m.group(2) == "tpl-heartbeat":
            h = next(x for x in self.seed["hospitals"] if x["hfr_id"] == m.group(1))
            return httpx.Response(200, json={**h, **body, "last_heartbeat_at": "2026-12-18T15:00:00Z"})
        if m:
            return httpx.Response(201, json={"soft_lock_id": "SL-1", "hfr_id": m.group(1),
                                             "expires_at_utc": "2026-12-18T15:30:00Z", "mist_er_brief": "M: ..."})
        if path == "/api/v1/uhi/blood-stock/search":
            return httpx.Response(200, json={"beckn_domain": "nic2008:86906", "beckn_transaction_id": "t1",
                                             "facilities": []})
        if path == "/api/v1/rah-veer/poa-handshake":
            return httpx.Response(201, json={"poa_token_id": str(uuid.uuid4()), "incident_id": body["incident_id"],
                                             "ephemeral_pubkey_hash": "c" * 64, "emt_unit_id": body["emt_unit_id"],
                                             "handover_geohash7": body["handover_geohash7"],
                                             "emt_ed25519_sig": "d" * 128, "rah_veer_eligible": True,
                                             "claimed_via_pfms": False})
        if path == "/internal/rah-veer/demo-emt-sign":
            return httpx.Response(200, json={"emt_ed25519_sig": "e" * 128, "emt_unit_id": body["emt_unit_id"]})
        if path == "/api/v1/rah-veer/verify-claim":
            return httpx.Response(200, json={"verified": True, "poa_token_id": body["poa_token_id"],
                                             "rah_veer_eligible": True, "reward_amount_inr": 25000,
                                             "pfms_settlement_attestation_jwt": "x.y.z"})
        m = re.match(r"^/api/v1/incidents/([^/]+)/merkle-proof$", path)
        if m:
            return httpx.Response(200, json={"incident_id": m.group(1), "tree_size": len(self.leaves),
                                             "current_root_hash": self.root, "node_ed25519_pubkey": "e" * 64,
                                             "bsa_sec63_pdf_url": f"http://localhost:8082/internal/merkle/{m.group(1)}/bsa63.pdf",
                                             "leaves": self.leaves})
        if path.endswith("/bsa63.pdf"):
            return httpx.Response(200, content=b"%PDF-1.7 fake", headers={"content-type": "application/pdf"})
        if path == "/internal/merkle/leaves":
            return httpx.Response(200, json=self.leaves)
        if path == "/api/v1/corridor/preempt":
            return httpx.Response(201, json={"lease_id": str(uuid.uuid4()), "ambulance_id": body["ambulance_id"],
                                             "junction_id": body["junction_id"],
                                             "phase_requested": body["phase_requested"],
                                             "granted_at": "2026-12-18T15:00:00Z", "ttl_seconds": 45})
        return httpx.Response(404, json={"detail": "nope"})

    def vision(self, method: str, path: str, body: Any, req: httpx.Request) -> httpx.Response:
        if path == "/analyze":
            clip = body["clip_id"]
            crash = clip in "ABCD"
            return httpx.Response(200, json={
                "is_crash": crash, "confidence": 0.93 if crash else 0.08, "delta_v_kmh": 55.0 if crash else 3.0,
                "peak_g": 18.0 if crash else 1.0, "rider_ejection_flag": clip == "B", "rollover_flag": clip == "D",
                "fire_smoke_flag": False, "entrapment_flag": clip == "D", "motionless_on_carriageway_s": 12.0,
                "time_to_detect_s": 1.4, "offending_vrn_anpr": None if clip == "C" else "OD02BX4819",
                "faces_blurred": 2, "plates_blurred": 1, "redacted_frame_sha256": "f" * 64, "condition": "DAY",
                "detector_backend": "fake"})
        if path == "/eval/stratified":
            return httpx.Response(200, json={"strata": {"DAY": {"precision": 0.9}}})
        return httpx.Response(404, json={"detail": "nope"})


@pytest.fixture
def fakes() -> FakeServices:
    return FakeServices()


@pytest.fixture
def clock() -> Clock:
    return Clock(fixed=T0)


@pytest.fixture
def client(fakes: FakeServices, clock: Clock) -> Iterator[TestClient]:
    app = create_app(Settings(), transport=httpx.MockTransport(fakes.handler), clock=clock)
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def catalog() -> ProtocolCatalog:
    return ProtocolCatalog(CATALOG_PATH)


MOI_EXAMPLE = {
    "camera_or_sensor_id": "NH16-OMC-TANGI-CAM04", "captured_at_utc": "2026-12-18T14:58:11.920Z", "ntp_synced": True,
    "lat": 20.048112, "lon": 85.471204, "chainage_nh": "NH-16 Km 364+200 LHS (Tangi)", "delta_v_kmh": 54.6,
    "peak_g": 18.4, "rollover_flag": False, "ejection_flag": True, "fire_smoke_flag": False,
    "entrapment_flag": False, "offending_vrn_anpr": "OD02BX4819", "faces_plates_redacted_in_ram": True,
    "redacted_clip_gcs_uri": "gs://chakadola-worm-mumbai/2026/12/18/inc_tangi_364_redacted.mp4",
    "sha256_digest": "5e9d41b3c7710a28f440e912a87b331c90f4112e76d55a01bc993e1a4420f812",
}


def new_incident(client: TestClient, **over: Any) -> dict[str, Any]:
    body = {**MOI_EXAMPLE, **over}
    body["sha256_digest"] = hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest()
    r = client.post("/api/v1/ingest/rtsp-moi", json=body)
    assert r.status_code == 201, r.text
    return r.json()
