"""API-17 judge replay across clips A..F, chaos, clip-id mapping and degraded downstreams."""

from __future__ import annotations

import pytest
from conftest import FakeServices
from fastapi.testclient import TestClient
from schema_util import path_schema, validate

from chakadola_orchestrator.simulator import resolve_clip


@pytest.mark.parametrize(("cadp", "clip", "expected"), [
    ("A", None, "A"), ("clip_C", None, "C"), ("clip-d", None, "D"), ("cadp_000412_night_highway_2w", None, "B"),
    ("NH16 E run", None, "E"), ("whatever", "F", "F"), ("", None, "B"),
])
def test_resolve_clip(cadp: str, clip: str | None, expected: str) -> None:
    assert resolve_clip(cadp, clip) == expected


@pytest.mark.parametrize("clip", ["A", "B", "C", "D"])
def test_replay_crash_clips(client: TestClient, fakes: FakeServices, clip: str) -> None:
    r = client.post("/api/v1/simulator/replay", json={"scenario_id": "S", "cadp_clip_id": clip,
                                                      "monte_carlo_iterations": 50})
    assert r.status_code == 200, r.text
    out = r.json()
    validate(out, schema=path_schema("/api/v1/simulator/replay", "post", "200"))
    assert out["clip_id_used"] == clip and out["sources"]["vision"] == "vision_moi_service"
    assert out["triage"]["final"]["next_fsm_node"] == "DONE"
    assert out["pm_rahat"]["chakadola"]["case"]["case_status"] == "POLICE_VERIFIED_ACTIVE"
    assert out["comparison"]["pm_rahat_legacy_hours"] == 19.4
    assert out["legacy_euclidean"]["time_to_definitive_min"] >= out["chakadola_orchestrated"]["time_to_definitive_min"]
    steps = [s["step"] for s in out["steps"]]
    assert steps[:2] == ["VISION_ANALYZE", "INCIDENT_FUSED"] and "SHO_APPROVED" in steps
    sim_events = [e["payload"] for e in fakes.events if e and e["type"] == "simulator.step"]
    lane_events = len(out["legacy_euclidean"]["timeline"]) + len(out["chakadola_orchestrated"]["timeline"])
    assert len(sim_events) == len(steps) + lane_events
    assert {e["lane"] for e in sim_events} == {"legacy", "chakadola"}
    assert all({"replay_run_id", "t_min", "label"} <= set(e) for e in sim_events)
    for lane in ("legacy_euclidean", "chakadola_orchestrated"):
        assert {"survival_prob", "time_to_definitive_min", "hospital_name", "pitstop_hospital",
                "pm_rahat_unlock_min", "transfers", "timeline"} <= set(out[lane])
    assert out["solve_micros"] >= 0 and out["incident_id"]
    if clip == "B":
        ids = out["triage"]["turns"][1]["prompt_ids"]
        assert ids[0] == "ATLS_ACT_DO_NOT_REMOVE_HELMET"  # helmet query blocked in Odia
    if clip == "C":
        assert out["pm_rahat"]["chakadola"]["case"]["mvaf_account_bucket"] == "HIT_AND_RUN"


@pytest.mark.parametrize("clip", ["E", "F"])
def test_replay_hard_negatives(client: TestClient, clip: str) -> None:
    out = client.post("/api/v1/simulator/replay", json={"scenario_id": "S", "cadp_clip_id": clip}).json()
    assert out["is_crash"] is False and out["chakadola_orchestrated"] == {"dispatched": False}


def test_replay_fully_offline_with_chaos(client: TestClient, fakes: FakeServices) -> None:
    fakes.down.update({"ingestor", "router", "vision"})
    out = client.post("/api/v1/simulator/replay", json={
        "scenario_id": "NH16_TANGI_NIGHT_2W_TBI_CT_DOWN", "cadp_clip_id": "cadp_000412_night_highway_2w",
        "chaos": {"ct_down": ["IN0410000009"]}, "monte_carlo_iterations": 100}).json()
    assert out["sources"] == {"vision": "seed_fallback", "fusion": "local_fallback_index",
                              "routing": "orchestrator_fallback_heuristic"}
    assert out["chakadola_orchestrated"]["hfr_id"] != "IN0410000009"  # CT-down hospital bypassed
    assert out["steps"][0]["step"] == "CHAOS_CT_DOWN"
    assert out["comparison"]["survival_gain_abs"] >= 0
    sig = out["pm_rahat"]["chakadola"]["case"]["approval_signature"]
    assert sig["source"] == "local_fallback_unsigned_hash_chain"
