"""Demo playlist behaviour (SYNTHETIC clips A-F)."""

from __future__ import annotations

import json

import pytest

from vision_moi.config import CLIPS_DIR

CONTRACT = ["is_crash", "confidence", "delta_v_kmh", "peak_g", "rider_ejection_flag", "rollover_flag",
            "fire_smoke_flag", "entrapment_flag", "motionless_on_carriageway_s", "time_to_detect_s",
            "offending_vrn_anpr", "faces_blurred", "plates_blurred", "redacted_frame_sha256", "condition",
            "detector_backend"]


@pytest.mark.parametrize("cid", list("ABCD"))
def test_crash_clips_detected(clip_results, cid):
    r = clip_results[cid]
    assert r["is_crash"] is True, r["kinematics_debug"]
    assert r["delta_v_kmh"] > 15 and 0 < r["time_to_detect_s"] < 3.0
    assert r["motionless_on_carriageway_s"] >= 1.0


@pytest.mark.parametrize("cid", list("EF"))
def test_hard_negatives_not_crash(clip_results, cid):
    r = clip_results[cid]
    assert r["is_crash"] is False
    assert r["offending_vrn_anpr"] is None and r["delta_v_kmh"] == 0.0


def test_contract_fields_present(clip_results):
    for r in clip_results.values():
        assert all(k in r for k in CONTRACT)
        assert len(r["redacted_frame_sha256"]) == 64 and r["faces_plates_redacted_in_ram"] is True
        assert r["detector_backend"] == "classical" and r["dpdp_sec7f_logged"] is True


def test_scenario_specific_flags(clip_results):
    assert clip_results["B"]["rider_ejection_flag"] is True
    assert clip_results["D"]["rollover_flag"] is True and clip_results["D"]["entrapment_flag"] is True
    assert clip_results["A"]["rollover_flag"] is False and clip_results["A"]["rider_ejection_flag"] is False
    assert not any(r["fire_smoke_flag"] for r in clip_results.values())


def test_anpr_reads_only_offending_vehicle(clip_results):
    assert clip_results["A"]["offending_vrn_anpr"] == "OD33AK7310"
    assert clip_results["B"]["offending_vrn_anpr"] == "OD02BX4819"
    # night glare: plate unlit -> honest null (routes to MVAF hit-and-run account)
    assert clip_results["C"]["offending_vrn_anpr"] is None


def test_manifest_is_honest():
    m = json.loads((CLIPS_DIR / "MANIFEST.json").read_text())
    assert m["synthetic"] is True and m["total_bytes"] < 22 * 1024 * 1024
    assert {c["clip_id"] for c in m["clips"]} == set("ABCDEF")
    assert all(c["synthetic"] and len(c["sha256"]) == 64 and c["stands_in_for"] for c in m["clips"])
