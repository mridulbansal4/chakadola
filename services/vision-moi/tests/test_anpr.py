from __future__ import annotations

from vision_moi.anpr import locate_plates, read_plate
from vision_moi.synth.scene import plate_image


def test_template_ocr_reads_synthetic_plate():
    for text, scale in (("OD02BX4819", 0.46), ("OD33AK7310", 0.40), ("OD05CW2264", 0.35)):
        vrn, conf = read_plate(plate_image(text, scale))
        assert vrn == text and conf > 0.8


def test_locate_plate_in_frame():
    import numpy as np

    img = np.full((200, 300, 3), 90, np.uint8)
    p = plate_image("OD19KT3381", 0.45)
    img[50:50 + p.shape[0], 80:80 + p.shape[1]] = p
    boxes = locate_plates(img)
    assert len(boxes) == 1 and abs(boxes[0][0] - 80) <= 2


def test_offending_vehicle_plate_on_clip(clip_results):
    a = clip_results["B"]["anpr"]
    assert a["vrn"] == "OD02BX4819" and a["status"] == "READ" and "synthetic-plate" in a["engine"]
    assert clip_results["E"]["anpr"]["status"] == "NOT_RUN_NO_CRASH"
