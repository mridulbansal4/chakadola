"""End-to-end vision MOI pipeline: M-01 detect -> track -> M-02 kinematics -> M-07 ANPR -> F-14 redaction."""

from __future__ import annotations

import time

import cv2
import numpy as np

from . import config
from .anpr import anpr_for_track, locate_plates
from .detector import make_detector
from .hazards import fire_smoke
from .kinematics import analyze_tracks
from .privacy import encode_and_hash, log_dpdp, redact, save_redacted
from .tracker import ByteTrackLite

SYNTHETIC_NOTE = ("Validated ONLY on procedurally generated synthetic clips (CoERS Rule 02); "
                  "no real-world accuracy is claimed.")


def estimate_condition(frames: list[np.ndarray]) -> str:
    g = cv2.cvtColor(frames[len(frames) // 2], cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(frames[len(frames) // 2], cv2.COLOR_BGR2HSV)
    if g.mean() < 70:
        return "NIGHT_GLARE"
    if hsv[..., 1].mean() < 30 and g.std() < 30:
        return "DENSE_FOG"
    lap = cv2.Laplacian(g, cv2.CV_32F)
    if hsv[..., 1].mean() < 45 and float((lap > 60).mean()) > 0.01:
        return "MONSOON_RAIN"
    return "DAY"


def image_quality(frames: list[np.ndarray]) -> float:
    g = cv2.cvtColor(frames[len(frames) // 2], cv2.COLOR_BGR2GRAY)
    q = 0.55 + 0.45 * min(1.0, float(g.std()) / 45.0)
    if g.mean() < 70:
        q *= 0.8
    return float(np.clip(q, 0.5, 1.0))


def _keyframes(n: int, f0: int | None, fps: float) -> tuple[list[int], int]:
    if f0 is None:
        ks = [n // 4, n // 2, 3 * n // 4, n - 1]
        return ks, ks[1]
    ks = [int(np.clip(f0 + d * fps, 0, n - 1)) for d in (-2.0, 0.0, 1.5, 5.0)]
    return ks, ks[2]


def analyze(frames: list[np.ndarray], fps: float, clip_id: str | None = None, condition: str | None = None,
            plate: np.ndarray | None = None, backend: str | None = None, save: bool | None = None) -> dict:
    t_all = time.perf_counter()
    lat: dict[str, float] = {}
    if not frames:
        raise ValueError("no decodable frames")
    t = time.perf_counter()
    det = make_detector(backend)
    det.prime(frames, plate)
    trk = ByteTrackLite(fps)
    stab = []
    for i, f in enumerate(frames):
        dets, sf = det.detect(f)
        stab.append(sf)
        trk.step(i, dets)
    lat["detect_track_ms"] = (time.perf_counter() - t) * 1000
    t = time.perf_counter()
    cal = config.calibration(clip_id)
    H = config.homography_i2w(clip_id)
    cw = tuple(cal.get("carriageway_y_m", [-2.2, 14.0]))
    q = image_quality(frames)
    kin = analyze_tracks(trk.all, H, fps, len(frames), cw, quality=q, width=frames[0].shape[1])
    is_crash = bool(kin["is_crash"])
    f0 = kin["f0"] if is_crash else None
    tracks = {str(tr.tid): tr for tr in trk.all}
    strike = tracks.get(str(kin["striking_tid"]).split(".")[0]) if is_crash else None
    site_box = None
    if strike is not None:
        post = [o for o in strike.obs if f0 <= o.frame <= f0 + 1.5 * fps] or strike.obs[-1:]
        site_box = post[-1].box
    hz = fire_smoke(stab, site_box, f0, fps)
    lat["kinematics_ms"] = (time.perf_counter() - t) * 1000
    # M-07 ANPR: ONLY the offending (striking) vehicle, pre-impact crops
    t = time.perf_counter()
    anpr = dict(vrn=None, confidence=0.0, status="NOT_RUN_NO_CRASH")
    if strike is not None:
        pre = [(o.frame, o.box) for o in strike.obs if o.frame < f0 and o.box[0] > 2
               and o.box[0] + o.box[2] < frames[0].shape[1] - 2][-6:]
        anpr = anpr_for_track(stab, pre)
    lat["anpr_ms"] = (time.perf_counter() - t) * 1000
    # F-14: redact storyboard keyframes in RAM, hash, (optionally) persist ONLY redacted bytes
    t = time.perf_counter()
    ks, primary = _keyframes(len(frames), f0, fps)
    story, prim = [], None
    for k in ks:
        keep = None
        if strike is not None:
            ob = [o for o in strike.obs if o.frame == k]
            if ob:
                ps = locate_plates(stab[k], ob[0].box)
                keep = ps[0] if ps and anpr["vrn"] else None
        red, info = redact(stab[k], keep)
        data, digest = encode_and_hash(red)
        item = dict(frame=k, t_s=round(k / fps, 2), sha256=digest, **info)
        if save if save is not None else config.SAVE_KEYFRAMES:
            item["path"] = save_redacted(data, digest, config.RUNTIME_DIR)
        story.append(item)
        if k == primary and prim is None:
            prim = item
    prim = prim or story[0]
    lat["privacy_ms"] = (time.perf_counter() - t) * 1000
    log_dpdp(f"clip:{clip_id}" if clip_id else "upload", prim["faces_blurred"], prim["plates_blurred"],
             prim["sha256"])
    cond = condition or estimate_condition(frames)
    dv = round(float(kin["drop_kmh"]), 1) if is_crash else 0.0
    stall = float(kin["stall_s"]) if is_crash else 0.0
    rollover = bool(kin["rollover"]) if is_crash else False
    lat["total_ms"] = (time.perf_counter() - t_all) * 1000
    seed = config.seed_clips().get(clip_id or "", {})
    return {
        "is_crash": is_crash,
        "confidence": float(kin["confidence"]) if kin.get("candidate") else 0.0,
        "delta_v_kmh": dv,
        "peak_g": round(float(kin["peak_g"]), 2) if is_crash else 0.0,
        "rider_ejection_flag": bool(kin["ejection"]) if is_crash else False,
        "ejection_distance_m": float(kin["ejection_distance_m"]) if is_crash else 0.0,
        "rollover_flag": rollover,
        "fire_smoke_flag": bool(hz["fire_smoke_flag"]) if is_crash else False,
        "entrapment_flag": bool(is_crash and (rollover or (dv > 45 and stall >= 1.0))),
        "motionless_on_carriageway_s": round(stall, 2),
        "motionless_over_5s_flag": stall > 5.0,
        "time_to_detect_s": round((kin["confirm_frame"] - f0) / fps, 2) if is_crash else None,
        "offending_vrn_anpr": anpr["vrn"],
        "anpr": anpr,
        "faces_blurred": prim["faces_blurred"],
        "plates_blurred": prim["plates_blurred"],
        "redacted_frame_sha256": prim["sha256"],
        "faces_plates_redacted_in_ram": True,
        "dpdp_sec7f_logged": True,
        "keyframes": story,
        "condition": cond,
        "condition_source": "seed" if condition else "estimated",
        "detector_backend": det.name,
        "background_source": getattr(det, "bg_source", "n/a"),
        "frames": len(frames), "fps": fps,
        "impact_t_s": round(f0 / fps, 2) if is_crash else None,
        "kinematics_debug": {k: v for k, v in kin.items() if k not in ("site_m",)} | {"site_m": kin["site_m"]},
        "fire_smoke_detail": hz,
        "clip_id": clip_id,
        "camera_or_sensor_id": cal.get("camera_id", "SYNTH-NH16-CAM-default"),
        "chainage_nh": seed.get("chainage_nh"), "lat": seed.get("lat"), "lon": seed.get("lon"),
        "latency_ms": {k: round(v, 1) for k, v in lat.items()},
        "synthetic_validation_note": SYNTHETIC_NOTE,
    }


def analyze_clip(clip_id: str, backend: str | None = None, save: bool | None = None) -> dict:
    from .video_io import load_clip

    frames, fps, plate = load_clip(clip_id)
    cond = config.seed_clips().get(clip_id, {}).get("condition")
    out = analyze(frames, fps, clip_id=clip_id, condition=cond, plate=plate, backend=backend, save=save)
    out["synthetic_clip"] = True
    return out
