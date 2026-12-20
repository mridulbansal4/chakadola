"""ClinicalTriageFSM -- LangGraph StateGraph enforcing the R-01 Clinical Zero-Hallucination Lock.

Strict ATLS/START order: Q1 Airway/Breathing -> Q2 Spurting hemorrhage -> Q3 Unconscious/head impact
-> Q4 Entrapped -> DONE. Inputs are typed answers/flags only; outputs are ONLY catalog protocol IDs.
State is checkpointed per incident (thread_id = incident_id) in an in-memory LangGraph saver.
"""

from __future__ import annotations

from typing import Any, TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph

from .catalog import OutboundMessage, ProtocolCatalog, R01Violation
from .slots import TurnSlots

ORDER = ("Q1_AIRWAY", "Q2_HEMORRHAGE", "Q3_UNCONSCIOUS", "Q4_ENTRAPPED", "DONE")
QUESTION_ID = {
    "Q1_AIRWAY": "ATLS_Q1_AIRWAY",
    "Q2_HEMORRHAGE": "ATLS_Q2_HEMORRHAGE",
    "Q3_UNCONSCIOUS": "ATLS_Q3_UNCONSCIOUS",
    "Q4_ENTRAPPED": "ATLS_Q4_ENTRAPPED",
}
GUARD_ID = {
    "FIRE": "ATLS_ACT_FIRE_EVACUATE",
    "REMOVE_HELMET": "ATLS_ACT_DO_NOT_REMOVE_HELMET",
    "GIVE_WATER_OR_PAINKILLER": "ATLS_ACT_NO_WATER_NO_MEDS",
}


class TriageState(TypedDict, total=False):
    incident_id: str
    language_code: str
    node: str
    turn_index: int
    airway_status: str
    hemorrhage_severe: bool
    gcs_proxy_unconscious: bool
    entrapped: bool
    require_8min_airway_pitstop: bool
    require_veera_extrication: bool
    veera_newly_requested: bool
    veera_unit_id: str | None
    turn: dict[str, Any]
    actions: list[str]
    outbound: list[str]
    answered: dict[str, str]


def initial_state(incident_id: str, lang: str) -> TriageState:
    return TriageState(
        incident_id=incident_id, language_code=lang, node="Q1_AIRWAY", turn_index=0, airway_status="UNKNOWN",
        hemorrhage_severe=False, gcs_proxy_unconscious=False, entrapped=False, require_8min_airway_pitstop=False,
        require_veera_extrication=False, veera_newly_requested=False, veera_unit_id=None,
        turn={}, actions=[], outbound=[], answered={},
    )


def _next(node: str) -> str:
    return ORDER[min(ORDER.index(node) + 1, len(ORDER) - 1)] if node in ORDER else "Q1_AIRWAY"


def apply_answer(state: TriageState) -> dict[str, Any]:
    """Pure transition: typed answer for the CURRENT node + deterministic out-of-turn hazard flags."""
    node = state.get("node", "Q1_AIRWAY")
    turn = state.get("turn", {})
    answer = turn.get("answer")
    upd: dict[str, Any] = {"actions": [], "veera_newly_requested": False, "turn_index": state.get("turn_index", 0) + 1}
    actions: list[str] = []

    if turn.get("out_of_turn_airway_compromised") and state.get("airway_status") not in ("COMPROMISED", "OBSTRUCTED"):
        upd["airway_status"] = "COMPROMISED"
        upd["require_8min_airway_pitstop"] = True
        actions.append("ATLS_ACT_JAW_THRUST")
    if turn.get("out_of_turn_entrapped") and not state.get("entrapped"):
        upd["entrapped"] = True
        if not state.get("require_veera_extrication"):
            upd["veera_newly_requested"] = True
        upd["require_veera_extrication"] = True
        actions.append("ATLS_ACT_DO_NOT_MOVE_ENTRAPPED")

    if node == "DONE" or answer not in ("YES", "NO"):
        upd["actions"] = actions
        return upd
    answered = dict(state.get("answered", {}))
    answered[node] = answer
    upd["answered"] = answered
    if node == "Q1_AIRWAY":
        upd["airway_status"] = "CLEAR" if answer == "YES" else "COMPROMISED"
        if answer == "NO":
            upd["require_8min_airway_pitstop"] = True
            actions.append("ATLS_ACT_JAW_THRUST")
    elif node == "Q2_HEMORRHAGE":
        upd["hemorrhage_severe"] = answer == "YES"
        if answer == "YES":
            actions.append("ATLS_ACT_DIRECT_PRESSURE")
    elif node == "Q3_UNCONSCIOUS":
        upd["gcs_proxy_unconscious"] = answer == "YES"
        if answer == "YES":
            actions.append("ATLS_ACT_DO_NOT_REMOVE_HELMET")
            eff_airway = upd.get("airway_status") or state.get("airway_status")
            if eff_airway == "COMPROMISED" and not (upd.get("entrapped") or state.get("entrapped")):
                actions.append("ATLS_ACT_RECOVERY_POSITION")
    elif node == "Q4_ENTRAPPED":
        upd["entrapped"] = answer == "YES"
        if answer == "YES":
            actions.append("ATLS_ACT_DO_NOT_MOVE_ENTRAPPED")
            if not state.get("require_veera_extrication") and not upd.get("veera_newly_requested"):
                upd["veera_newly_requested"] = True
            upd["require_veera_extrication"] = True
    upd["actions"] = list(dict.fromkeys(actions))
    upd["node"] = _next(node)
    return upd


def compose(state: TriageState) -> dict[str, Any]:
    turn = state.get("turn", {})
    seq: list[str] = []
    for g in turn.get("guards", []):
        if g == "MOVE_OR_YANK":
            seq.append("ATLS_ACT_DO_NOT_MOVE_ENTRAPPED" if state.get("entrapped") else "ATLS_ACT_DO_NOT_MOVE")
        elif g in GUARD_ID:
            seq.append(GUARD_ID[g])
    if "ATLS_ACT_FIRE_EVACUATE" in seq:  # fire override always leads
        seq.remove("ATLS_ACT_FIRE_EVACUATE")
        seq.insert(0, "ATLS_ACT_FIRE_EVACUATE")
    if turn.get("prompt_injection_detected") or (turn.get("answer") is None and turn.get("had_input")):
        seq.append("ATLS_CLARIFY_YES_NO")
    seq.extend(state.get("actions", []))
    node = state.get("node", "Q1_AIRWAY")
    if node == "DONE":
        seq.extend(["ATLS_ACT_KEEP_WARM_WAIT", "ATLS_DONE_HANDOVER"])
    else:
        seq.append(QUESTION_ID[node])
    deduped = list(dict.fromkeys(seq))
    return {"outbound": deduped}


class ClinicalTriageFSM:
    def __init__(self, catalog: ProtocolCatalog) -> None:
        self.catalog = catalog
        self.checkpointer = InMemorySaver()
        g: StateGraph = StateGraph(TriageState)
        g.add_node("apply_answer", apply_answer)
        g.add_node("compose", compose)
        g.add_node("r01_guard", self._guard_node)
        g.add_edge(START, "apply_answer")
        g.add_edge("apply_answer", "compose")
        g.add_edge("compose", "r01_guard")
        g.add_edge("r01_guard", END)
        self.graph = g.compile(checkpointer=self.checkpointer)

    def _guard_node(self, state: TriageState) -> dict[str, Any]:
        for pid in state.get("outbound", []):
            if pid not in self.catalog.ids:
                raise R01Violation(f"FATAL R-01 VIOLATION: FSM tried to emit {pid!r}")
        return {}

    def _config(self, incident_id: str) -> dict[str, Any]:
        return {"configurable": {"thread_id": f"triage:{incident_id}"}}

    def snapshot(self, incident_id: str) -> TriageState | None:
        snap = self.graph.get_state(self._config(incident_id))
        return snap.values if snap and snap.values else None  # type: ignore[return-value]

    def adopt(self, incident_id: str, row: dict[str, Any]) -> None:
        """Seed checkpoint state from a Postgres-rehydrated triage row if no thread exists yet."""
        if self.snapshot(incident_id) is not None:
            return
        lang = str(row.get("language_code") or "or")
        airway = str(row.get("airway_status") or "UNKNOWN")
        bleed = bool(row.get("hemorrhage_severe"))
        uncon = bool(row.get("gcs_proxy_unconscious"))
        entrap = bool(row.get("entrapped"))
        node = str(row.get("fsm_node") or "DONE")
        if node not in ORDER:
            node = "DONE"
        answered: dict[str, str] = {}
        if airway in ("CLEAR", "COMPROMISED", "OBSTRUCTED"):
            answered["Q1_AIRWAY"] = "YES" if airway == "CLEAR" else "NO"
        if node in ("Q3_UNCONSCIOUS", "Q4_ENTRAPPED", "DONE"):
            answered["Q2_HEMORRHAGE"] = "YES" if bleed else "NO"
        if node in ("Q4_ENTRAPPED", "DONE"):
            answered["Q3_UNCONSCIOUS"] = "YES" if uncon else "NO"
        if node == "DONE":
            answered["Q4_ENTRAPPED"] = "YES" if entrap else "NO"
        st = TriageState(
            incident_id=incident_id, language_code=lang, node=node, turn_index=len(answered),
            airway_status=airway, hemorrhage_severe=bleed, gcs_proxy_unconscious=uncon, entrapped=entrap,
            require_8min_airway_pitstop=airway in ("COMPROMISED", "OBSTRUCTED"),
            require_veera_extrication=entrap, veera_newly_requested=False, veera_unit_id=row.get("veera_unit_id"),
            turn={}, actions=[], outbound=[], answered=answered,
        )
        self.graph.update_state(self._config(incident_id), st, as_node="r01_guard")

    def set_veera_unit(self, incident_id: str, veera_unit_id: str | None) -> None:
        if veera_unit_id and self.snapshot(incident_id) is not None:
            self.graph.update_state(self._config(incident_id), {"veera_unit_id": veera_unit_id}, as_node="r01_guard")

    def turn(
        self, incident_id: str, lang: str, slots: TurnSlots, had_input: bool
    ) -> tuple[TriageState, list[OutboundMessage]]:
        cfg = self._config(incident_id)
        update: dict[str, Any] = {} if self.snapshot(incident_id) else dict(initial_state(incident_id, lang))
        update["language_code"] = lang
        update["turn"] = {
            "answer": slots.answer if slots.answer in ("YES", "NO") else None,
            "repeat": slots.answer == "REPEAT",
            "guards": list(slots.guards),
            "prompt_injection_detected": slots.prompt_injection_detected,
            "had_input": had_input and slots.answer != "REPEAT",
            "out_of_turn_airway_compromised": slots.out_of_turn_airway_compromised,
            "out_of_turn_entrapped": slots.out_of_turn_entrapped,
        }
        state: TriageState = self.graph.invoke(update, cfg)  # type: ignore[assignment]
        messages = [self.catalog.message(pid, lang) for pid in state["outbound"]]
        for m in messages:
            self.catalog.guard(m)
        return state, messages
