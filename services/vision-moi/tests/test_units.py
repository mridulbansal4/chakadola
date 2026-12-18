from __future__ import annotations

import numpy as np

from vision_moi.config import homography_i2w
from vision_moi.hazards import fire_smoke
from vision_moi.synth.scene import w2i
from vision_moi.tracker import KalmanCV


def test_ipm_homography_roundtrip():
    import cv2

    H = homography_i2w("A")
    pts = np.array([[5.0, 1.75], [20.0, 8.75], [12.0, 12.25]])
    img = w2i(pts)
    back = cv2.perspectiveTransform(img.reshape(-1, 1, 2), H).reshape(-1, 2)
    assert np.allclose(back, pts, atol=0.05)


def test_kalman_cv_converges_to_velocity():
    kf = KalmanCV(0, 0, dt=1 / 15)
    for i in range(1, 30):
        kf.predict()
        kf.update(i * 2.0, 0.5 * i)
    assert abs(kf.s[2] - 30.0) < 1.5 and abs(kf.s[3] - 7.5) < 1.0


def _frames(n=60):
    return [np.full((200, 300, 3), 90, np.uint8) for _ in range(n)]


def test_fire_flag_on_flickering_flame_not_on_hazard_blink():
    rng = np.random.default_rng(0)
    fr = _frames()
    for i in range(20, 60):  # persistent, flickering flame above the vehicle box
        r = int(18 + rng.integers(-4, 5))
        import cv2

        cv2.circle(fr[i], (150, 80), r, (20, 120, 255), -1)
    assert fire_smoke(fr, (120, 90, 60, 40), 15, 15.0)["fire_smoke_flag"] is True
    fr2 = _frames()
    for i in range(20, 60):  # blinking amber hazard lamps: off half the time
        if (i // 5) % 2 == 0:
            import cv2

            cv2.circle(fr2[i], (150, 100), 15, (0, 170, 255), -1)
    assert fire_smoke(fr2, (120, 90, 60, 40), 15, 15.0)["fire_smoke_flag"] is False
