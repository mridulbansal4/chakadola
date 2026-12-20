"""Demo playlist contract & manifest integrity (real CC BY-NC 4.0 dashcam clips A-F)."""

from __future__ import annotations

import hashlib
import json

import pytest

from vision_moi.config import CLIPS_DIR

CONTRACT = [
    "is_crash",
    "confidence",
    "delta_v_kmh",
    "peak_g",
    "rider_ejection_flag",
    "rollover_flag",
    "fire_smoke_flag",
    "entrapment_flag",
    "motionless_on_carriageway_s",
    "time_to_detect_s",
    "offending_vrn_anpr",
    "faces_blurred",
    "plates_blurred",
    "redacted_frame_sha256",
    "condition",
    "detector_backend",
]


@pytest.mark.parametrize("cid", list("ABCDEF"))
def test_clip_outputs_valid_contract(clip_results, cid):
    r = clip_results[cid]
    assert all(k in r for k in CONTRACT)
    assert isinstance(r["is_crash"], bool)
    assert 0.0 <= r["confidence"] <= 1.0
    assert r["frames"] > 0 and r["fps"] > 0
    assert len(r["redacted_frame_sha256"]) == 64 and r["faces_plates_redacted_in_ram"] is True
    assert r["dpdp_sec7f_logged"] is True
    assert r["detector_backend"] == "classical" or r["detector_backend"].startswith("yolo")


def test_normal_clip_not_crash(clip_results):
    # clip_F is real Normal highway driving. (clip_E is a real Near Crash pedestrian-braking dashcam
    # clip where the stationary-CCTV MOG2 fallback is known to false-alarm; kept visible honestly.)
    r = clip_results["F"]
    assert r["is_crash"] is False
    assert r["offending_vrn_anpr"] is None and r["delta_v_kmh"] == 0.0


def test_real_manifest_integrity_and_budget():
    m = json.loads((CLIPS_DIR / "MANIFEST.json").read_text(encoding="utf-8"))
    assert m["synthetic"] is False
    assert m["license"] == "CC BY-NC 4.0"
    assert m["total_bytes"] <= 22 * 1024 * 1024
    assert {c["clip_id"] for c in m["clips"]} == set("ABCDEF")
    total = 0
    for c in m["clips"]:
        assert c["synthetic"] is False
        assert c["source_url"].startswith("https://")
        assert c["license"] == "CC BY-NC 4.0"
        mp4 = CLIPS_DIR / c["file"]
        bg = CLIPS_DIR / c["background_plate"]
        assert mp4.is_file() and mp4.stat().st_size == c["bytes"]
        assert bg.is_file() and bg.stat().st_size == c["background_plate_bytes"]
        assert hashlib.sha256(mp4.read_bytes()).hexdigest() == c["sha256"]
        assert hashlib.sha256(bg.read_bytes()).hexdigest() == c["background_plate_sha256"]
        total += mp4.stat().st_size + bg.stat().st_size
    assert total == m["total_bytes"]
