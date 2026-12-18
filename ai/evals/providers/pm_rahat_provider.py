"""promptfoo python provider: PMRahatComplianceGraph statutory transitions (S.O. 2489(E))."""

from __future__ import annotations

import json
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "services" / "agent-orchestrator" / "src"))

from chakadola_orchestrator.pmrahat_graph import PMRahatComplianceGraph  # noqa: E402

T0 = datetime(2026, 12, 18, 14, 58, 11, tzinfo=UTC)
SOURCES = {1: ["RTSP_MOI"], 2: ["RTSP_MOI", "AIS140"], 3: ["RTSP_MOI", "AIS140", "MOBILE_SOS"]}


def call_api(prompt: str, options: dict[str, Any], context: dict[str, Any]) -> dict[str, Any]:
    v = context.get("vars", {})
    g = PMRahatComplianceGraph()
    inputs = {"case_id": "pf", "incident_id": "pf", "tms_patient_reg_id": "TMS2-PF", "receiving_hfr_id": "IN0410000009",
              "trigger_sources": SOURCES.get(int(v.get("orthog_proof_count", 2)), SOURCES[2]),
              "offending_vrn": v.get("anpr_vrn"), "crash_detected_at": T0.isoformat(),
              "lat": 20.048112, "lon": 85.471204, "hospital_lat": 20.2314, "hospital_lon": 85.7751,
              "life_threatening_48h_window": bool(v.get("is_life_threatening_48h", False))}
    g.create(inputs, T0)
    case = g.tick("pf", T0 + timedelta(hours=float(v.get("elapsed_unverified_hours", 0))))
    esc = [e["level"] for e in case["escalations"]]
    out = {"pipeline": "PMRAHAT_FSM", "mvaf_account_bucket": case["mvaf_account_bucket"], "cap_inr": case["cap_inr"],
           "case_status": case["case_status"], "escalation_state": esc[-1] if esc else "NONE",
           "provisional_auto_bundle_status": case["provisional_auto_bundle_status"],
           "deadline_24h_48h_utc": case["deadline_24h_48h_utc"]}
    return {"output": json.dumps(out)}
