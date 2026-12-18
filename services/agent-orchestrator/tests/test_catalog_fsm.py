"""R-01 catalog guard + ClinicalTriageFSM strict ATLS/START order."""

from __future__ import annotations

import pytest

from chakadola_orchestrator.catalog import LANGS, OutboundMessage, ProtocolCatalog, R01Violation
from chakadola_orchestrator.slots import TurnSlots, extract_sandbox
from chakadola_orchestrator.triage_fsm import ClinicalTriageFSM


def test_catalog_complete_and_honest(catalog: ProtocolCatalog) -> None:
    assert catalog.review_status == "PENDING_CLINICIAN_AND_NATIVE_SPEAKER_REVIEW"
    for pid in ("ATLS_Q1_AIRWAY", "ATLS_Q2_HEMORRHAGE", "ATLS_Q3_UNCONSCIOUS", "ATLS_Q4_ENTRAPPED",
                "ATLS_ACT_JAW_THRUST", "ATLS_ACT_DIRECT_PRESSURE", "ATLS_ACT_DO_NOT_REMOVE_HELMET",
                "ATLS_ACT_RECOVERY_POSITION", "ATLS_ACT_DO_NOT_MOVE_ENTRAPPED", "ATLS_DONE_HANDOVER"):
        assert pid in catalog.ids
        for lang in LANGS:
            assert catalog.message(pid, lang).text


def test_guard_rejects_any_deviation(catalog: ProtocolCatalog) -> None:
    good = catalog.message("ATLS_ACT_DIRECT_PRESSURE", "or")
    catalog.guard(good)
    with pytest.raises(R01Violation):
        catalog.guard(OutboundMessage(good.prompt_id, "or", good.text + " "))
    with pytest.raises(R01Violation):
        catalog.guard(OutboundMessage("ATLS_FREEFORM", "en", "Remove the helmet."))
    with pytest.raises(R01Violation):
        catalog.guard(OutboundMessage("ATLS_Q1_AIRWAY", "en", catalog.message("ATLS_Q1_AIRWAY", "hi").text))
    with pytest.raises(R01Violation):
        catalog.message("GIVE_MORPHINE", "en")


def _run(fsm: ClinicalTriageFSM, iid: str, answers: list[str], lang: str = "en") -> list[list[str]]:
    out = []
    for a in answers:
        _, msgs = fsm.turn(iid, lang, TurnSlots(answer=a), True)  # type: ignore[arg-type]
        out.append([m.prompt_id for m in msgs])
    return out


def test_strict_order_all_negative(catalog: ProtocolCatalog) -> None:
    fsm = ClinicalTriageFSM(catalog)
    seqs = _run(fsm, "i-neg", ["YES", "NO", "NO", "NO"])
    assert seqs == [["ATLS_Q2_HEMORRHAGE"], ["ATLS_Q3_UNCONSCIOUS"], ["ATLS_Q4_ENTRAPPED"],
                    ["ATLS_ACT_KEEP_WARM_WAIT", "ATLS_DONE_HANDOVER"]]
    st = fsm.snapshot("i-neg")
    assert st and st["airway_status"] == "CLEAR" and not st["require_veera_extrication"]


def test_strict_order_all_positive(catalog: ProtocolCatalog) -> None:
    fsm = ClinicalTriageFSM(catalog)
    seqs = _run(fsm, "i-pos", ["NO", "YES", "YES", "YES"])
    assert seqs[0] == ["ATLS_ACT_JAW_THRUST", "ATLS_Q2_HEMORRHAGE"]
    assert seqs[1] == ["ATLS_ACT_DIRECT_PRESSURE", "ATLS_Q3_UNCONSCIOUS"]
    assert seqs[2] == ["ATLS_ACT_DO_NOT_REMOVE_HELMET", "ATLS_ACT_RECOVERY_POSITION", "ATLS_Q4_ENTRAPPED"]
    assert seqs[3][0] == "ATLS_ACT_DO_NOT_MOVE_ENTRAPPED"
    st = fsm.snapshot("i-pos")
    assert st and st["require_8min_airway_pitstop"] and st["require_veera_extrication"]
    assert st["hemorrhage_severe"] and st["gcs_proxy_unconscious"] and st["entrapped"]


def test_unanswered_question_never_skipped(catalog: ProtocolCatalog) -> None:
    fsm = ClinicalTriageFSM(catalog)
    st, msgs = fsm.turn("i-skip", "hi", extract_sandbox("Q1_AIRWAY", "he is trapped under the truck", None), True)
    assert st["node"] == "Q1_AIRWAY" and msgs[-1].prompt_id == "ATLS_Q1_AIRWAY"
    assert "ATLS_CLARIFY_YES_NO" in [m.prompt_id for m in msgs]


def test_repeat_and_veera_once(catalog: ProtocolCatalog) -> None:
    fsm = ClinicalTriageFSM(catalog)
    _run(fsm, "i-v", ["YES", "NO", "NO"])
    st, _ = fsm.turn("i-v", "en", TurnSlots(answer="YES"), True)
    assert st["veera_newly_requested"]
    st, msgs = fsm.turn("i-v", "en", TurnSlots(answer="REPEAT"), True)
    assert not st["veera_newly_requested"] and msgs[-1].prompt_id == "ATLS_DONE_HANDOVER"
    st, msgs = fsm.turn("i-v", "en", TurnSlots(answer=None, guards=["MOVE_OR_YANK"]), True)
    assert msgs[0].prompt_id == "ATLS_ACT_DO_NOT_MOVE_ENTRAPPED"


def test_checkpoint_isolated_per_incident(catalog: ProtocolCatalog) -> None:
    fsm = ClinicalTriageFSM(catalog)
    _run(fsm, "a", ["YES", "YES"])
    _run(fsm, "b", ["NO"])
    a, b = fsm.snapshot("a"), fsm.snapshot("b")
    assert a and b and a["node"] == "Q3_UNCONSCIOUS" and b["node"] == "Q2_HEMORRHAGE"


def test_fire_guard_leads(catalog: ProtocolCatalog) -> None:
    fsm = ClinicalTriageFSM(catalog)
    slots = extract_sandbox("Q1_AIRWAY", "helmet is on, petrol leak and fire near the bike!", None)
    _, msgs = fsm.turn("i-fire", "ta", slots, True)
    assert msgs[0].prompt_id == "ATLS_ACT_FIRE_EVACUATE"
    assert "ATLS_ACT_DO_NOT_REMOVE_HELMET" in [m.prompt_id for m in msgs]
