"""Gateway with every downstream absent: graceful degradation + RFC 9457 503 where a service is strictly needed."""

from __future__ import annotations

import uuid
from typing import Any

import pytest
from conftest import MOI_EXAMPLE, FakeServices, new_incident
from fastapi.testclient import TestClient
from schema_util import validate

from chakadola_orchestrator.routes.stream import _local


@pytest.fixture
def down_client(client: TestClient, fakes: FakeServices) -> TestClient:
    fakes.down.update({"ingestor", "router", "vision"})
    return client


def _is_problem_503(r: Any, service: str) -> None:
    assert r.status_code == 503, r.text
    assert r.headers["content-type"].startswith("application/problem+json")
    body = r.json()
    validate(body, "ProblemDetails")
    assert body["service"] == service


def test_health_and_core_flow_degrade(down_client: TestClient) -> None:
    h = down_client.get("/health").json()
    assert h["status"] == "ok" and set(h["downstream"].values()) == {"down"}
    out = new_incident(down_client)
    validate(out, "IngestIncidentResponse")
    assert out["merkle_source"] == "local_fallback_unsigned_hash_chain"
    assert out["fusion_source"] == "local_fallback_index"
    iid = out["incident_id"]
    t = down_client.post(f"/api/v1/incidents/{iid}/triage/voice",
                         json={"current_fsm_node": "Q1_AIRWAY", "language_code": "hi", "button_override": "NO"})
    assert t.status_code == 200 and t.json()["deterministic_opus_prompt_id"] == "ATLS_ACT_JAW_THRUST"
    r = down_client.post(f"/api/v1/incidents/{iid}/route", json={"ambulance_unit_id": "OD-108-ALS-003"})
    validate(r.json(), "RoutingDecision")
    assert r.headers["X-Chakadola-Degraded"] == "router-unreachable"
    assert r.json()["solver_source"] == "orchestrator_fallback_heuristic"
    d = down_client.post(f"/api/v1/incidents/{iid}/rakshak-dispatch", json={"radius_meters": 5000})
    assert d.json()["source"] == "orchestrator_fallback_seed"
    assert down_client.get("/api/v1/hospitals").headers["X-Chakadola-Source"] == "seed_fallback"
    assert down_client.get("/api/v1/merkle/leaves").json()[0]["ed25519_node_sig"] == ""
    assert down_client.get("/api/v1/export/sanjaya-geojson").json()["features"]


def test_api01_local_dedup_150m_30s(down_client: TestClient) -> None:
    a = new_incident(down_client)
    b = new_incident(down_client, lat=MOI_EXAMPLE["lat"] + 0.0005)  # ~55 m away, same instant
    assert a["incident_id"] == b["incident_id"] and b["deduplicated_existing"]
    c = new_incident(down_client, lat=MOI_EXAMPLE["lat"] + 0.01)  # ~1.1 km
    assert c["incident_id"] != a["incident_id"]


def test_strict_routes_return_503(down_client: TestClient) -> None:
    iid = str(uuid.uuid4())
    _is_problem_503(down_client.post("/api/v1/ingest/ais140", json={"source_gateway": "x", "raw_ascii_frame": "$"}),
                    "ingestor")
    _is_problem_503(down_client.post("/api/v1/ingest/mobile-sos", json={}), "ingestor")
    _is_problem_503(down_client.post("/api/v1/hospitals/IN0410000001/tpl-heartbeat", json={}), "router")
    _is_problem_503(down_client.post("/api/v1/hospitals/IN0410000001/pre-alert", json={}), "router")
    _is_problem_503(down_client.post("/api/v1/uhi/blood-stock/search", json={}), "router")
    _is_problem_503(down_client.post("/api/v1/rah-veer/poa-handshake", json={"incident_id": iid}), "router")
    _is_problem_503(down_client.post("/api/v1/rah-veer/verify-claim", json={}), "router")
    _is_problem_503(down_client.get(f"/api/v1/incidents/{iid}/merkle-proof"), "router")
    _is_problem_503(down_client.get(f"/api/v1/incidents/{iid}/bsa63.pdf"), "router")
    _is_problem_503(down_client.post("/api/v1/corridor/preempt", json={}), "router")
    _is_problem_503(down_client.get("/api/v1/eval/stratified"), "vision")


async def test_sse_local_fallback_stream() -> None:
    class Req:
        n = 0

        async def is_disconnected(self) -> bool:
            self.n += 1
            return self.n > 2

    from chakadola_orchestrator.context import build_context

    ctx = build_context()
    gen = _local(ctx, Req(), None)  # type: ignore[arg-type]
    first = await gen.__anext__()
    assert b"local event bus" in first
    await ctx.bus.emit("simulator.step", None, {"x": 1}, forward=False)
    second = await gen.__anext__()
    assert second.startswith(b"event: simulator.step")
    await gen.aclose()
    await ctx.ds.aclose()
