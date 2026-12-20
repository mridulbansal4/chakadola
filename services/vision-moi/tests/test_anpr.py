from __future__ import annotations

import numpy as np

from vision_moi.anpr import OCR_ENGINE, locate_plates, normalize_indian_vrn, read_plate
from vision_moi.synth.scene import plate_image


def test_ocr_reads_plate_image():
    for text, scale in (("OD02BX4819", 0.46), ("OD33AK7310", 0.40), ("OD05CW2264", 0.35)):
        vrn, conf = read_plate(plate_image(text, scale))
        assert vrn == text and conf > 0.8


def test_indian_rto_fsm_normalizes_confusables():
    assert normalize_indian_vrn("ODO2BX48I9") == ("OD02BX4819", True)
    assert normalize_indian_vrn("IND MH12DE1433") == ("MH12DE1433", True)
    assert normalize_indian_vrn("OD02B84819") == ("OD02BB4819", True)
    assert normalize_indian_vrn("22BH1234AA") == ("22BH1234AA", True)
    assert normalize_indian_vrn("228H1234AA") == ("22BH1234AA", True)
    assert normalize_indian_vrn("24BH0908A") == ("24BH0908A", True)
    assert normalize_indian_vrn("NOT-A-PLATE") == (None, False)


def test_locate_plate_in_frame():
    img = np.full((200, 300, 3), 90, np.uint8)
    p = plate_image("OD19KT3381", 0.45)
    img[50 : 50 + p.shape[0], 80 : 80 + p.shape[1]] = p
    boxes = locate_plates(img)
    assert len(boxes) == 1 and abs(boxes[0][0] - 80) <= 2


def test_anpr_contract_on_real_clips(clip_results):
    assert "rapidocr" in OCR_ENGINE.lower() or "template" in OCR_ENGINE.lower()
    expected_keys = {"vrn", "confidence", "crops_considered", "engine", "status"}
    for cid in "ABCDEF":
        a = clip_results[cid]["anpr"]
        assert set(a.keys()) == expected_keys
        assert a["status"] in ("READ", "HIT_AND_RUN_UNKNOWN_VRN", "NOT_RUN_NO_CRASH")
        assert not clip_results[cid]["camera_or_sensor_id"].startswith("SYNTH-")
        if not clip_results[cid]["is_crash"]:
            assert a["status"] == "NOT_RUN_NO_CRASH" and a["vrn"] is None
