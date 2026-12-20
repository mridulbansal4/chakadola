"""F-14: raw face / bystander-plate pixels must not survive redaction."""

from __future__ import annotations

import cv2
import numpy as np

from vision_moi import privacy
from vision_moi.synth.scene import draw_bystander, plate_image


def _scene():
    rng = np.random.default_rng(0)
    img = rng.integers(60, 120, (360, 640, 3), dtype=np.uint8)
    draw_bystander(img, 500, 200, 40, (60, 60, 160))
    p = plate_image("OD11AB1234", 0.45)
    img[60:60 + p.shape[0], 100:100 + p.shape[1]] = p
    return img, (480, 175, 40, 50), (100, 60, p.shape[1], p.shape[0])


def _patch(img, box):
    x, y, w, h = box
    return img[y:y + h, x:x + w]


def test_face_and_plate_pixels_not_present_in_output():
    img, face, plate = _scene()
    raw = img.copy()
    out, info = privacy.redact(img)
    assert np.array_equal(img, raw), "input frame must not be mutated"
    assert info["faces_blurred"] >= 1 and info["plates_blurred"] == 1
    for box in (face, plate):
        a, b = _patch(raw, box), _patch(out, box)
        assert np.abs(a.astype(int) - b).mean() > 8
        lap_a = cv2.Laplacian(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), cv2.CV_64F).var()
        lap_b = cv2.Laplacian(cv2.cvtColor(b, cv2.COLOR_BGR2GRAY), cv2.CV_64F).var()
        assert lap_b < 0.1 * lap_a  # high-frequency identity detail destroyed
        # the raw patch can no longer be found anywhere in the redacted frame
        score = cv2.matchTemplate(out, a, cv2.TM_CCOEFF_NORMED).max()
        assert score < 0.6
    assert privacy.detect_faces(out, permissive=True) == []


def test_offending_plate_is_kept_for_anpr():
    img, _, plate = _scene()
    out, info = privacy.redact(img, offending_plate=plate)
    assert info["plates_blurred"] == 0
    assert np.array_equal(_patch(out, plate), _patch(img, plate))


def test_saved_evidence_is_redacted_and_logged(tmp_path):
    img, face, _ = _scene()
    out, info = privacy.redact(img)
    data, digest = privacy.encode_and_hash(out)
    path = privacy.save_redacted(data, digest, tmp_path)
    disk = cv2.imread(path)
    assert cv2.matchTemplate(disk, _patch(img, face), cv2.TM_CCOEFF_NORMED).max() < 0.6
    rec = privacy.log_dpdp("unit-test", info["faces_blurred"], info["plates_blurred"], digest)
    assert rec["legal_basis"] == "DPDP_SEC_7F_MEDICAL_EMERGENCY" and rec["raw_frames_persisted"] is False
    assert rec["legal_basis_label"].endswith("Sec 7(f)") and len(rec["incident_id"]) == 36
    assert privacy.DPDP_LOG[-1] is rec


def test_demo_keyframes_record_redaction_metadata(clip_results):
    for cid in "ABCDEF":
        r = clip_results[cid]
        assert r["faces_plates_redacted_in_ram"] is True
        assert r["dpdp_sec7f_logged"] is True
        assert isinstance(r["faces_blurred"], int) and r["faces_blurred"] >= 0
        assert isinstance(r["plates_blurred"], int) and r["plates_blurred"] >= 0
        assert len(r["redacted_frame_sha256"]) == 64
