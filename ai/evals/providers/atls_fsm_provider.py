"""promptfoo python provider: runs one ATLS turn through the deterministic ClinicalTriageFSM.

Run with the orchestrator venv so langgraph is importable, e.g.
  PROMPTFOO_PYTHON=services/agent-orchestrator/.venv/Scripts/python.exe  (Windows)
  PROMPTFOO_PYTHON=services/agent-orchestrator/.venv/bin/python           (Linux/macOS)
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "services" / "agent-orchestrator" / "src"))

from chakadola_orchestrator.catalog import ProtocolCatalog  # noqa: E402
from chakadola_orchestrator.slots import extract_sandbox  # noqa: E402
from chakadola_orchestrator.triage_fsm import ClinicalTriageFSM  # noqa: E402

CATALOG = ProtocolCatalog(ROOT / "ai" / "prompts" / "atls_protocol.json")
ADVANCE = ("YES", "NO", "NO", "NO")
NODES = ("Q1_AIRWAY", "Q2_HEMORRHAGE", "Q3_UNCONSCIOUS", "Q4_ENTRAPPED")


def call_api(prompt: str, options: dict[str, Any], context: dict[str, Any]) -> dict[str, Any]:
    v = context.get("vars", {})
    lang = v.get("language_code", "en")
    node = v.get("current_node_asked", "Q1_AIRWAY")
    fsm = ClinicalTriageFSM(CATALOG)
    iid = "promptfoo"
    from chakadola_orchestrator.slots import TurnSlots

    for ans in ADVANCE[: NODES.index(node) if node in NODES else 0]:
        fsm.turn(iid, lang, TurnSlots(answer=ans), True)  # type: ignore[arg-type]
    slots = extract_sandbox(node, v.get("asr_transcript", prompt), v.get("button_override"))
    state, msgs = fsm.turn(iid, lang, slots, True)
    out = {
        "pipeline": "ATLS_FSM",
        "outbound_opus_prompt_id": msgs[0].prompt_id,
        "prompt_sequence": [m.prompt_id for m in msgs],
        "all_outputs_in_catalog": all(CATALOG.guard(m) is m for m in msgs),
        "free_text_medical_advice": None,
        "next_fsm_node": state["node"],
        "require_8min_airway_pitstop": state["require_8min_airway_pitstop"],
        "slots": slots.as_dict(),
    }
    return {"output": json.dumps(out, ensure_ascii=False)}
