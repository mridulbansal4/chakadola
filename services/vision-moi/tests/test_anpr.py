from __future__ import annotations

import cv2
import numpy as np

from vision_moi import privacy
from vision_moi.anpr import OCR_ENGINE, anpr_for_track, locate_plates, normalize_indian_vrn, read_plate
from vision_moi.synth.scene import FONT, plate_image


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


def _colored_plate(text: str, bg_bgr: tuple[int, int, int], fg_bgr: tuple[int, int, int], scale: float = 0.52):
    l1, l2 = text[:-4], text[-4:]
    (w1, h1), _ = cv2.getTextSize(l1, FONT, scale, 1)
    pad = max(3, int(round(scale * 6)))
    lh = h1 + pad
    pw, ph = w1 + 2 * pad, 2 * lh + pad
    p = np.full((ph, pw, 3), bg_bgr, np.uint8)
    cv2.putText(p, l1, (pad, pad + h1), FONT, scale, fg_bgr, 1, cv2.LINE_AA)
    (w2, _), _ = cv2.getTextSize(l2, FONT, scale, 1)
    cv2.putText(p, l2, ((pw - w2) // 2, pad + lh + h1), FONT, scale, fg_bgr, 1, cv2.LINE_AA)
    return p


def test_locate_and_redact_yellow_commercial_and_green_ev_plates():
    scene = np.full((240, 480, 3), 85, np.uint8)
    yellow_p = _colored_plate("OD02AT4819", (20, 215, 245), (12, 12, 12), 0.55)
    green_p = _colored_plate("OD33EV9012", (35, 155, 25), (245, 245, 245), 0.55)
    scene[40 : 40 + yellow_p.shape[0], 50 : 50 + yellow_p.shape[1]] = yellow_p
    scene[130 : 130 + green_p.shape[0], 260 : 260 + green_p.shape[1]] = green_p

    boxes = locate_plates(scene)
    assert len(boxes) == 2
    _, info = privacy.redact(scene)
    assert info["plates_blurred"] == 2

    vrn_y, conf_y = read_plate(yellow_p)
    assert vrn_y == "OD02AT4819" and conf_y >= 0.80


def test_anpr_two_thirds_majority_vote_and_no_template_hallucination():
    frames = [np.full((240, 360, 3), 90, np.uint8) for _ in range(3)]
    bh_plate = plate_image("22BH1234AA", 0.52)
    ph, pw = bh_plate.shape[:2]
    # Frame 0 & Frame 1 have readable BH plate; Frame 2 has an unreadable streaked plate
    frames[0][80 : 80 + ph, 120 : 120 + pw] = bh_plate
    frames[1][80 : 80 + ph, 120 : 120 + pw] = bh_plate
    unreadable = np.full((ph, pw, 3), 240, np.uint8)
    cv2.rectangle(unreadable, (6, 6), (pw - 6, ph - 6), (40, 40, 40), 2)
    frames[2][80 : 80 + ph, 120 : 120 + pw] = unreadable

    obs = [(i, (100, 60, pw + 40, ph + 40)) for i in range(3)]
    res = anpr_for_track(frames, obs)
    assert res["status"] == "READ"
    assert res["vrn"] == "22BH1234AA"
    assert res["confidence"] >= 0.82

    # Non-plate texture must return (None, 0.0) in auto mode without Hershey template hallucination
    vrn_bad, conf_bad = read_plate(unreadable, engine="auto")
    assert vrn_bad is None and conf_bad == 0.0
