"""PMRahatComplianceGraph -- LangGraph statutory lifecycle for Gazette S.O. 2489(E) (Clauses 6.3, 6.8, 7.9)."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any, TypedDict

from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph

from . import pmrahat_rules as R
from .clock import iso


class CaseState(TypedDict, total=False):
    event: str  # CREATE | APPROVE | TICK
    now: str
    case: dict[str, Any]
    inputs: dict[str, Any]
    result: dict[str, Any]


def _dt(s: str) -> datetime:
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def node_ingest_entropy(state: CaseState) -> dict[str, Any]:
    inp = state["inputs"]
    cats = R.orthogonal_sources(inp.get("trigger_sources", []))
    ok = len(cats) >= R.MIN_ORTHOGONAL_SOURCES
    res = {"orthogonal_sources": cats, "quorum_met": ok,
           "provisional_auto_bundle_status": "AUTO_BUNDLED_QUORUM_MET" if ok
           else "HELD_REQUIRES_PHYSICAL_INSPECTION_INSUFFICIENT_ENTROPY"}
    return {"result": res}


def node_mvaf(state: CaseState) -> dict[str, Any]:
    inp = state["inputs"]
    v = R.vahan_lookup(inp.get("offending_vrn"), live_mode=bool(inp.get("live_mode")))
    return {"result": {**state["result"], **v}}


def node_provisional_unlock(state: CaseState) -> dict[str, Any]:
    inp, res = state["inputs"], state["result"]
    t0 = _dt(inp["crash_detected_at"])
    window = R.LIFE_THREATENING_WINDOW_H if inp.get("life_threatening_48h_window", True) else R.STANDARD_WINDOW_H
    crash_ps = R.jurisdiction_ps(inp["lat"], inp["lon"])
    has_hosp_coords = inp.get("hospital_lat") is not None and inp.get("hospital_lon") is not None
    hosp_ps = R.jurisdiction_ps(inp["hospital_lat"], inp["hospital_lon"]) if has_hosp_coords else crash_ps
    case = {
        "case_id": inp["case_id"], "incident_id": inp["incident_id"], "tms_patient_reg_id": inp["tms_patient_reg_id"],
        "edar_victim_id": None, "sho_officer_id": None, "jurisdiction_ps_code": crash_ps.ps_code,
        "mvaf_account_bucket": res["mvaf_account_bucket"], "vahan_insurer_code": res["vahan_insurer_code"],
        "vrn": res.get("vrn"),
        "deadline_24h_48h_utc": iso(t0 + timedelta(hours=window)), "police_verified_at": None,
        "cap_inr": R.CAP_INR, "case_status": "PROVISIONAL_STABILIZATION",
        "receiving_hfr_id": inp["receiving_hfr_id"], "window_hours": window,
        "crash_detected_at_utc": iso(t0), "stabilization_cover_expires_utc": iso(t0 + timedelta(days=R.MAX_DAYS)),
        "dc_escalation_due_utc": iso(t0 + timedelta(hours=R.DC_ESCALATION_H[window])),
        "orthogonal_sources": res["orthogonal_sources"], "quorum_met": res["quorum_met"],
        "provisional_auto_bundle_status": res["provisional_auto_bundle_status"],
        "vahan_result": res["vahan_result"], "hospital_ps_code": hosp_ps.ps_code,
        "inter_ps_transfer": None, "escalations": [], "clauses_applied": ["6.3"],
        "approval_signature": None, "created_at_utc": state["now"],
    }
    if hosp_ps.ps_code != crash_ps.ps_code:
        case["inter_ps_transfer"] = {
            "from_ps_code": crash_ps.ps_code, "to_ps_code": hosp_ps.ps_code,
            "inter_district": hosp_ps.district_code != crash_ps.district_code,
            "handoff_lock_until_utc": iso(t0 + timedelta(hours=R.INTER_PS_HANDOFF_H)),
            "rule": "3h inter-PS/district transfer: crash-site PS holds verification lock for 3h, then hospital PS",
        }
    return {"case": case, "result": {**res, "created": True}}


def _watchdog(case: dict[str, Any], now: datetime) -> dict[str, Any]:
    case = dict(case)
    if case["police_verified_at"] is not None or case["case_status"] == "DISCHARGED_SETTLED":
        return case
    t0 = _dt(case["crash_detected_at_utc"])
    elapsed_h = max(0.0, (now - t0).total_seconds() / 3600.0)
    esc = list(case["escalations"])
    have = {e["level"] for e in esc}
    for level, due in (("T2H_SHO_REMINDER", R.REMINDER_SHO_H), ("T12H_SDPO_ESCALATION", R.ESCALATE_SDPO_H),
                       ("DC_ESCALATED_T18H_CLAUSE_7_9", R.DC_ESCALATION_H[case["window_hours"]])):
        if elapsed_h >= due and level not in have:
            esc.append({"level": level, "fired_at_utc": iso(t0 + timedelta(hours=due)), "elapsed_h": due})
    case["escalations"] = esc
    expires_str = case.get("stabilization_cover_expires_utc")
    expired_7d = bool(expires_str and now > _dt(expires_str))
    if expired_7d:
        case["case_status"] = "EXPIRED_UNVERIFIED"
    elif any(e["level"] == "DC_ESCALATED_T18H_CLAUSE_7_9" for e in esc):
        case["case_status"] = "DC_ESCALATED_T18H"
        if "7.9" not in case["clauses_applied"]:
            case["clauses_applied"] = [*case["clauses_applied"], "7.9"]
    case["deadline_lapsed"] = now > _dt(case["deadline_24h_48h_utc"])
    case["elapsed_unverified_hours"] = round(elapsed_h, 3)
    return case


def node_tick(state: CaseState) -> dict[str, Any]:
    return {"case": _watchdog(state["case"], _dt(state["now"])), "result": {"ticked": True}}


def check_approval(case: dict[str, Any], inputs: dict[str, Any], now: datetime) -> dict[str, Any] | None:
    """Pure statutory precondition check for SHO approval. Returns an error dict or None."""
    case = _watchdog(case, now)
    if not case["quorum_met"]:
        return {"error": "INSUFFICIENT_ENTROPY_QUORUM"}
    if case["case_status"] == "EXPIRED_UNVERIFIED" or (
        case.get("deadline_lapsed") and case["case_status"] != "DC_ESCALATED_T18H"
    ):
        return {
            "error": "STATUTORY_DEADLINE_LAPSED",
            "stabilization_cover_expires_utc": case.get("stabilization_cover_expires_utc"),
        }
    sho_raw = inputs["sho_officer_id"]
    district = R.sho_district(sho_raw)
    explicit_ps = R.sho_ps_code(sho_raw)
    lock_ps = R.ps_by_code(case["jurisdiction_ps_code"])
    allowed_districts = {lock_ps.district_code} if lock_ps else set()
    allowed_ps = {case["jurisdiction_ps_code"]}
    xfer = case.get("inter_ps_transfer")
    if xfer and now >= _dt(xfer["handoff_lock_until_utc"]):
        allowed_ps.add(xfer["to_ps_code"])
        to_ps = R.ps_by_code(xfer["to_ps_code"])
        if to_ps:
            allowed_districts.add(to_ps.district_code)
    if explicit_ps is not None and explicit_ps not in allowed_ps:
        return {"error": "PS_JURISDICTION_LOCK", "allowed_ps_codes": sorted(allowed_ps),
                "allowed_districts": sorted(allowed_districts)}
    if district is None or district not in allowed_districts:
        return {"error": "PS_JURISDICTION_LOCK", "allowed_districts": sorted(allowed_districts)}
    return None


def node_approve(state: CaseState) -> dict[str, Any]:
    now = _dt(state["now"])
    case = _watchdog(state["case"], now)
    inp = state["inputs"]
    if case["police_verified_at"] is not None:
        return {"case": case, "result": {"approved": True, "idempotent": True}}
    err = check_approval(case, inp, now)
    if err:
        return {"case": case, "result": {"approved": False, **err}}
    sho_clean = inp["sho_officer_id"].strip().upper()
    explicit_ps = R.sho_ps_code(sho_clean)
    xfer = case.get("inter_ps_transfer")
    approving_ps = explicit_ps or case["jurisdiction_ps_code"]
    if not explicit_ps and xfer and now >= _dt(xfer["handoff_lock_until_utc"]):
        lock_ps = R.ps_by_code(case["jurisdiction_ps_code"])
        if lock_ps and R.sho_district(sho_clean) != lock_ps.district_code:
            approving_ps = xfer["to_ps_code"]
    case["edar_victim_id"] = inp["edar_victim_id"].strip()
    case["police_verified_at"] = iso(now)
    case["case_status"] = "POLICE_VERIFIED_ACTIVE"
    case["approved_by_sho"] = sho_clean
    case["sho_officer_id"] = sho_clean
    case["approving_ps_code"] = approving_ps
    case["approval_signature"] = inp.get("approval_signature")
    if inp.get("verification_note") is not None:
        case["verification_note"] = inp["verification_note"]
    if "6.8" not in case["clauses_applied"]:
        case["clauses_applied"] = [*case["clauses_applied"], "6.8"]
    return {"case": case, "result": {"approved": True}}


def _route(state: CaseState) -> str:
    return {"CREATE": "ingest_entropy", "APPROVE": "approve", "TICK": "tick"}[state["event"]]


class PMRahatComplianceGraph:
    def __init__(self) -> None:
        g: StateGraph = StateGraph(CaseState)
        g.add_node("ingest_entropy", node_ingest_entropy)
        g.add_node("mvaf_bucket_classify", node_mvaf)
        g.add_node("provisional_unlock", node_provisional_unlock)
        g.add_node("approve", node_approve)
        g.add_node("tick", node_tick)
        g.add_conditional_edges(START, _route, ["ingest_entropy", "approve", "tick"])
        g.add_edge("ingest_entropy", "mvaf_bucket_classify")
        g.add_edge("mvaf_bucket_classify", "provisional_unlock")
        g.add_edge("provisional_unlock", END)
        g.add_edge("approve", END)
        g.add_edge("tick", END)
        self.graph = g.compile(checkpointer=InMemorySaver())

    def _cfg(self, case_id: str) -> dict[str, Any]:
        return {"configurable": {"thread_id": f"pmrahat:{case_id}"}}

    def create(self, inputs: dict[str, Any], now: datetime) -> CaseState:
        out: CaseState = self.graph.invoke(
            {"event": "CREATE", "now": iso(now), "inputs": inputs, "case": {}, "result": {}},
            self._cfg(inputs["case_id"]),
        )  # type: ignore[assignment]
        return out

    def approve(
        self, case_id: str, inputs: dict[str, Any], now: datetime, known_case: dict[str, Any] | None = None
    ) -> CaseState:
        if known_case is not None and self.get(case_id) is None:
            self.adopt(known_case, now)
        return self.graph.invoke({"event": "APPROVE", "now": iso(now), "inputs": inputs}, self._cfg(case_id))  # type: ignore[return-value]

    def tick(self, case_id: str, now: datetime, known_case: dict[str, Any] | None = None) -> dict[str, Any]:
        if known_case is not None and self.get(case_id) is None:
            self.adopt(known_case, now)
        out = self.graph.invoke({"event": "TICK", "now": iso(now), "inputs": {}}, self._cfg(case_id))
        return out["case"]

    def adopt(self, case: dict[str, Any], now: datetime) -> None:
        """Seed a checkpoint thread for a case that exists only in Postgres (e.g. after a restart)."""
        self.graph.update_state(
            self._cfg(case["case_id"]),
            {"event": "TICK", "now": iso(now), "inputs": {}, "case": case, "result": {}},
            as_node="tick",
        )

    def get(self, case_id: str) -> dict[str, Any] | None:
        snap = self.graph.get_state(self._cfg(case_id))
        return snap.values.get("case") if snap and snap.values else None
