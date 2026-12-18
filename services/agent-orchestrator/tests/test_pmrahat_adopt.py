"""Cases rehydrated from Postgres have no LangGraph thread; ticking must adopt them, not crash (500)."""

from datetime import UTC, datetime, timedelta

from chakadola_orchestrator.pmrahat_graph import PMRahatComplianceGraph


def test_tick_adopts_unknown_case_and_escalates_after_18h() -> None:
    g = PMRahatComplianceGraph()
    detected = datetime(2026, 12, 18, 2, 0, tzinfo=UTC)
    case = {
        "case_id": "c-rehydrated-1", "incident_id": "i-1", "case_status": "PROVISIONAL_STABILIZATION",
        "deadline_24h_48h_utc": (detected + timedelta(hours=24)).isoformat(), "window_hours": 24,
        "crash_detected_at_utc": detected.isoformat(), "created_at_utc": detected.isoformat(),
        "police_verified_at": None, "escalations": [], "clauses_applied": [], "inter_ps_transfer": None,
        "deadline_lapsed": False, "elapsed_unverified_hours": 0.0,
    }
    out = g.tick("c-rehydrated-1", detected + timedelta(hours=1), known_case=case)
    assert out["case_status"] == "PROVISIONAL_STABILIZATION"
    late = g.tick("c-rehydrated-1", detected + timedelta(hours=18, minutes=5))
    assert late["case_status"] == "DC_ESCALATED_T18H"
