"""End-to-end vision MOI pipeline: M-01 detect -> track -> M-02/M-02b kinematics -> M-07 ANPR -> F-14 redaction."""

from __future__ import annotations

import base64
import copy
import hashlib
import math
import threading
import time

import cv2
import numpy as np

from . import config
from .anpr import anpr_for_track_with_boxes, empty_anpr, locate_plates, read_plate
from .dashcam_flow import analyze_dashcam
from .detector import make_detector
from .hazards import fire_smoke
from .kinematics import analyze_tracks
from .privacy import encode_and_hash, log_dpdp, redact, redact_with_boxes, save_redacted
from .tracker import ByteTrackLite, iou
from .video_io import clip_path

SYNTHETIC_NOTE = (
    "Validated ONLY on procedurally generated synthetic clips (CoERS Rule 02); "
    "no real-world accuracy is claimed."
)
REAL_DASHCAM_NOTE = (
    "Scored with real YOLO11n ONNX + M-02b DashcamCrashNet on "
    "qutegocentric/Australian_Roads_Dashcam_Driving (CC BY-NC 4.0). Live inference reports `ens_prob` "
    "(deployed full-dataset head) alongside `oof_fold` + `oof_prob` (strictly held-out 5-fold CV score "
    "for benchmark clips); delta_v/peak_g are uncalibrated optical-flow + looming proxies (CoERS Rule 02)."
)

_KIN_DEBUG_DROP = {
    "site_m",
    "step_idx",
    "t_s",
    "crash_prob_curve",
    "flow_shock_curve",
    "looming_curve",
    "step_detections",
    "tracks",
}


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


def _encode_jpeg_b64(img: np.ndarray, quality: int = 70) -> tuple[str, str]:
    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, int(quality)])
    if not ok:
        raise RuntimeError("JPEG encode failed")
    raw = buf.tobytes()
    return base64.b64encode(raw).decode("ascii"), hashlib.sha256(raw).hexdigest()


def _to_bgr_640x360(f: np.ndarray) -> np.ndarray:
    if not isinstance(f, np.ndarray) or f.ndim < 2 or f.shape[0] <= 0 or f.shape[1] <= 0:
        raise ValueError("invalid frame array")
    if f.ndim == 2:
        f = cv2.cvtColor(f, cv2.COLOR_GRAY2BGR)
    elif f.ndim == 3 and f.shape[2] == 1:
        f = cv2.cvtColor(f, cv2.COLOR_GRAY2BGR)
    elif f.ndim == 3 and f.shape[2] == 4:
        f = cv2.cvtColor(f, cv2.COLOR_BGRA2BGR)
    elif f.ndim != 3 or f.shape[2] != 3:
        raise ValueError(f"unsupported frame shape {f.shape}; expected 1, 3, or 4 channels")
    if f.dtype != np.uint8:
        f = np.clip(f, 0, 255).astype(np.uint8)
    return f if (f.shape[1] == 640 and f.shape[0] == 360) else cv2.resize(f, (640, 360))


def _normalize_canvas(
    frames: list[np.ndarray], plate: np.ndarray | None
) -> tuple[list[np.ndarray], np.ndarray | None]:
    norm_frames = [_to_bgr_640x360(f) for f in frames]
    norm_plate = _to_bgr_640x360(plate) if plate is not None else None
    return norm_frames, norm_plate


def _select_anpr_obs(strike, f0: int, fps: float, width: int = 640) -> list[tuple[int, tuple]]:
    """Select up to 8 sharpest-candidate vehicle observations in `[f0 - 2.0*fps .. f0 + 1.5*fps]`."""
    lo_f = f0 - 2.0 * fps
    hi_f = f0 + 1.5 * fps
    windowed = [
        (o.frame, o.box)
        for o in strike.obs
        if lo_f <= o.frame <= hi_f and o.box[0] > 2 and o.box[0] + o.box[2] < width - 2
    ]
    if not windowed:
        windowed = [
            (o.frame, o.box)
            for o in strike.obs
            if o.frame <= hi_f and o.box[0] > 2 and o.box[0] + o.box[2] < width - 2
        ]
    windowed.sort(key=lambda fb: abs(fb[0] - f0))
    return sorted(windowed[:8], key=lambda fb: fb[0])


def _match_offending_plate_iou(
    frame: np.ndarray,
    f_idx: int,
    veh_box: tuple[int, int, int, int],
    matched_boxes: list[tuple[int, tuple[int, int, int, int], tuple[int, int, int, int]]],
    target_vrn: str | None,
) -> tuple | None:
    """Match verified offending plate across timeline frames via relative geometry + IoU (0 extra OCR calls)."""
    if not target_vrn or not matched_boxes:
        return None
    for vf, p_box, _ in matched_boxes:
        if vf == f_idx:
            return p_box
    rxs, rys, rws, rhs = [], [], [], []
    for _, (px, py, pw, ph), (vx, vy, vw, vh) in matched_boxes:
        rxs.append((px - vx) / max(1.0, float(vw)))
        rys.append((py - vy) / max(1.0, float(vh)))
        rws.append(pw / max(1.0, float(vw)))
        rhs.append(ph / max(1.0, float(vh)))
    bx, by, bw, bh = veh_box
    proj_box = (
        int(round(bx + float(np.mean(rxs)) * bw)),
        int(round(by + float(np.mean(rys)) * bh)),
        max(1, int(round(float(np.mean(rws)) * bw))),
        max(1, int(round(float(np.mean(rhs)) * bh))),
    )
    cands = locate_plates(frame, veh_box)
    if not cands:
        return None
    best = max(cands, key=lambda c: iou(c, proj_box))
    if iou(best, proj_box) >= 0.20:
        return best
    return None


_ANALYZE_CACHE: dict[tuple[str, str, int], dict] = {}
_INSPECT_CACHE: dict[tuple[str, int, str, int], dict] = {}
_CACHE_META_LOCK = threading.Lock()
_KEY_LOCKS: dict[tuple, threading.Lock] = {}


def _get_key_lock(key: tuple) -> threading.Lock:
    with _CACHE_META_LOCK:
        lk = _KEY_LOCKS.get(key)
        if lk is None:
            lk = threading.Lock()
            _KEY_LOCKS[key] = lk
        return lk


def _verified_offending_plate(
    frame: np.ndarray, strike_box: tuple[int, int, int, int], target_vrn: str | None
) -> tuple | None:
    """Only exempt a candidate plate from DPDP Gaussian blur if its OCR VRN matches `target_vrn`."""
    if not target_vrn:
        return None
    for p in locate_plates(frame, strike_box):
        px, py, pw, ph = p
        crop = frame[py : py + ph, px : px + pw]
        if crop.size == 0:
            continue
        vrn, _ = read_plate(crop)
        if vrn == target_vrn:
            return p
    return None


def analyze(
    frames: list[np.ndarray],
    fps: float,
    clip_id: str | None = None,
    condition: str | None = None,
    plate: np.ndarray | None = None,
    backend: str | None = None,
    save: bool | None = None,
    fold_idx: int | None = None,
    upload_sha256: str | None = None,
) -> dict:
    t_all = time.perf_counter()
    lat: dict[str, float] = {}
    if not frames or len(frames) < 2:
        raise ValueError("need at least 2 decodable frames")
    fps_val = float(fps)
    if not math.isfinite(fps_val) or fps_val <= 0.0:
        raise ValueError("fps must be a finite positive number")
    fps = fps_val

    norm_frames, norm_plate = _normalize_canvas(frames, plate)
    t = time.perf_counter()
    det = make_detector(backend)
    det.prime(norm_frames, norm_plate)
    q = image_quality(norm_frames)
    cal = config.calibration(clip_id)

    if det.name.startswith("yolo"):
        kin = analyze_dashcam(
            norm_frames,
            fps,
            det=det,
            quality=q,
            fold_idx=fold_idx,
            max_yolo_steps=36,
            clip_id=clip_id,
            upload_sha256=upload_sha256,
        )
        stab = norm_frames
        all_tracks = kin["tracks"]
        kinematic_mode = kin["kinematic_mode"]
        temporal_model = kin["temporal_model"]
        lat["detect_track_ms"] = (time.perf_counter() - t) * 1000
        t = time.perf_counter()
        step_tol = max(1, int(round(len(norm_frames) / 36.0)))
    else:
        trk = ByteTrackLite(fps)
        stab = []
        for i, f in enumerate(norm_frames):
            dets, sf = det.detect(f)
            stab.append(sf)
            trk.step(i, dets)
        lat["detect_track_ms"] = (time.perf_counter() - t) * 1000
        t = time.perf_counter()
        H = config.homography_i2w(clip_id)
        cw = tuple(cal.get("carriageway_y_m", [-2.2, 14.0]))
        kin = analyze_tracks(trk.all, H, fps, len(norm_frames), cw, quality=q, width=640)
        all_tracks = trk.all
        kinematic_mode = "calibrated_homography"
        temporal_model = "M-02 IPM-Homography"
        step_tol = 0

    is_crash = bool(kin["is_crash"])
    f0 = kin["f0"] if is_crash else None
    tracks = {str(tr.tid): tr for tr in all_tracks}
    strike = (
        tracks.get(str(kin["striking_tid"]).split(".")[0])
        if (is_crash and kin.get("striking_tid") is not None)
        else None
    )
    site_box = None
    if strike is not None and f0 is not None:
        post = [o for o in strike.obs if f0 <= o.frame <= f0 + 1.5 * fps] or strike.obs[-1:]
        site_box = post[-1].box
    hz = fire_smoke(stab, site_box, f0, fps)
    lat["kinematics_ms"] = (time.perf_counter() - t) * 1000

    # M-07 ANPR: ONLY the offending (striking) vehicle, [f0 - 2.0*fps .. f0 + 1.5*fps] crops
    t = time.perf_counter()
    anpr = empty_anpr("NOT_RUN_NO_CRASH")
    matched_plates: list[tuple[int, tuple[int, int, int, int], tuple[int, int, int, int]]] = []
    if is_crash:
        if strike is not None and f0 is not None:
            pre = _select_anpr_obs(strike, f0, fps, width=640)
            if pre:
                anpr, matched_plates = anpr_for_track_with_boxes(stab, pre)
            else:
                anpr = empty_anpr("HIT_AND_RUN_UNKNOWN_VRN")
        else:
            anpr = empty_anpr("HIT_AND_RUN_UNKNOWN_VRN")
    lat["anpr_ms"] = (time.perf_counter() - t) * 1000

    # F-14: redact storyboard keyframes in RAM, hash, (optionally) persist ONLY redacted bytes
    t = time.perf_counter()
    ks, primary = _keyframes(len(norm_frames), f0, fps)
    story, prim = [], None
    for k in ks:
        keep = None
        if strike is not None and anpr["vrn"]:
            ob = [o for o in strike.obs if abs(o.frame - k) <= step_tol]
            if ob:
                nearest_ob = min(ob, key=lambda o: abs(o.frame - k))
                keep = _match_offending_plate_iou(stab[k], k, nearest_ob.box, matched_plates, anpr["vrn"])
                if keep is None:
                    keep = _verified_offending_plate(stab[k], nearest_ob.box, anpr["vrn"])
        red, info = redact(stab[k], keep)
        data, digest = encode_and_hash(red)
        item = dict(frame=k, t_s=round(k / fps, 2), sha256=digest, **info)
        if save if save is not None else config.SAVE_KEYFRAMES:
            item["path"] = save_redacted(data, digest, config.RUNTIME_DIR)
        story.append(item)
        if k == primary and prim is None:
            prim = item
    prim = prim or story[0]
    total_faces = sum(int(s["faces_blurred"]) for s in story)
    total_plates = sum(int(s["plates_blurred"]) for s in story)
    lat["privacy_ms"] = (time.perf_counter() - t) * 1000
    log_dpdp(
        f"clip:{clip_id}" if clip_id else "upload",
        total_faces,
        total_plates,
        prim["sha256"],
    )
    cond = condition or estimate_condition(norm_frames)
    dv = round(float(kin["drop_kmh"]), 1) if is_crash else 0.0
    stall = float(kin["stall_s"]) if is_crash else 0.0
    rollover = bool(kin["rollover"]) if is_crash else False
    ejection = bool(kin["ejection"]) if is_crash else False
    ttd = (
        round(max(0.0, (kin["confirm_frame"] - f0) / fps), 2)
        if (is_crash and kin.get("confirm_frame") is not None and f0 is not None)
        else None
    )
    lat["total_ms"] = (time.perf_counter() - t_all) * 1000
    seed = config.seed_clips().get(clip_id or "", {})
    kin_dbg = {k: v for k, v in kin.items() if k not in _KIN_DEBUG_DROP} | {"site_m": kin.get("site_m")}
    conf_val = float(kin["confidence"]) if kin.get("candidate") else 0.0
    return {
        "is_crash": is_crash,
        "confidence": conf_val,
        "ens_prob": kin.get("ens_prob", conf_val),
        "oof_fold": kin.get("oof_fold"),
        "oof_prob": kin.get("oof_prob"),
        "in_sample_fit": bool(kin.get("in_sample_fit", False)),
        "delta_v_kmh": dv,
        "peak_g": round(float(kin["peak_g"]), 2) if is_crash else 0.0,
        "rider_ejection_flag": ejection,
        "ejection_flag": ejection,
        "ejection_distance_m": float(kin["ejection_distance_m"]) if is_crash else 0.0,
        "rollover_flag": rollover,
        "fire_smoke_flag": bool(hz["fire_smoke_flag"]) if is_crash else False,
        "entrapment_flag": bool(is_crash and (rollover or (dv > 45 and stall >= 1.0))),
        "motionless_on_carriageway_s": round(stall, 2),
        "motionless_over_5s_flag": stall > 5.0,
        "time_to_detect_s": ttd,
        "offending_vrn_anpr": anpr["vrn"],
        "anpr": anpr,
        "faces_blurred": total_faces,
        "plates_blurred": total_plates,
        "redacted_frame_sha256": prim["sha256"],
        "sha256_digest": prim["sha256"],
        "faces_plates_redacted_in_ram": True,
        "dpdp_sec7f_logged": True,
        "keyframes": story,
        "condition": cond,
        "condition_source": "seed" if condition else "estimated",
        "detector_backend": det.name,
        "temporal_model": temporal_model,
        "kinematic_mode": kinematic_mode,
        "background_source": getattr(det, "bg_source", "n/a"),
        "frames": len(norm_frames),
        "fps": fps,
        "impact_t_s": round(f0 / fps, 2) if (is_crash and f0 is not None) else None,
        "kinematics_debug": kin_dbg,
        "fire_smoke_detail": hz,
        "clip_id": clip_id,
        "camera_or_sensor_id": cal.get("camera_id", "NH16-CAM-DEFAULT"),
        "chainage_nh": seed.get("chainage_nh"),
        "lat": seed.get("lat"),
        "lon": seed.get("lon"),
        "latency_ms": {k: round(v, 1) for k, v in lat.items()},
        "synthetic_validation_note": REAL_DASHCAM_NOTE if det.name.startswith("yolo") else SYNTHETIC_NOTE,
    }


def analyze_clip(clip_id: str, backend: str | None = None, save: bool | None = None) -> dict:
    from .video_io import load_clip

    should_save = save if save is not None else config.SAVE_KEYFRAMES
    p = clip_path(clip_id)
    if not should_save and p.is_file():
        det_name = make_detector(backend).name
        cache_key = (clip_id, det_name, p.stat().st_mtime_ns)
        with _CACHE_META_LOCK:
            cached = _ANALYZE_CACHE.get(cache_key)
        if cached is not None:
            out = copy.deepcopy(cached)
            log_dpdp(
                f"clip:{clip_id}",
                out["faces_blurred"],
                out["plates_blurred"],
                out["redacted_frame_sha256"],
            )
            out["cache_hit"] = True
            return out
        with _get_key_lock(("analyze", *cache_key)):
            with _CACHE_META_LOCK:
                cached = _ANALYZE_CACHE.get(cache_key)
            if cached is not None:
                out = copy.deepcopy(cached)
                log_dpdp(
                    f"clip:{clip_id}",
                    out["faces_blurred"],
                    out["plates_blurred"],
                    out["redacted_frame_sha256"],
                )
                out["cache_hit"] = True
                return out
            frames, fps, plate = load_clip(clip_id)
            cond = config.seed_clips().get(clip_id, {}).get("condition")
            out = analyze(frames, fps, clip_id=clip_id, condition=cond, plate=plate, backend=backend, save=save)
            manifest_clips = {c["clip_id"]: c for c in config.clips_manifest().get("clips", [])}
            out["synthetic_clip"] = bool(manifest_clips.get(clip_id, {}).get("synthetic", False))
            with _CACHE_META_LOCK:
                _ANALYZE_CACHE[cache_key] = copy.deepcopy(out)
            out["cache_hit"] = False
            return out

    frames, fps, plate = load_clip(clip_id)
    cond = config.seed_clips().get(clip_id, {}).get("condition")
    out = analyze(frames, fps, clip_id=clip_id, condition=cond, plate=plate, backend=backend, save=save)
    manifest_clips = {c["clip_id"]: c for c in config.clips_manifest().get("clips", [])}
    out["synthetic_clip"] = bool(manifest_clips.get(clip_id, {}).get("synthetic", False))
    out["cache_hit"] = False
    return out


def inspect_frames(
    frames: list[np.ndarray],
    fps: float,
    clip_id: str | None = None,
    title: str | None = None,
    condition: str | None = None,
    plate: np.ndarray | None = None,
    backend: str | None = None,
    max_frames: int = 28,
    upload_sha256: str | None = None,
) -> dict:
    """Interactive workbench inspector (`POST /inspect`).

    Runs real YOLO11n ONNX + ByteTrackLite + M-02b DashcamCrashNet across `max_frames` sampled
    frames, redacting EVERY exported timeline frame and forensic keyframe in RAM (`DPDP Sec 7(f)`).
    """
    t0_all = time.perf_counter()
    if not frames or len(frames) < 2:
        raise ValueError("need at least 2 decodable frames")
    fps_val = float(fps)
    if not math.isfinite(fps_val) or fps_val <= 0.0:
        raise ValueError("fps must be a finite positive number")
    fps = fps_val

    norm_frames, norm_plate = _normalize_canvas(frames, plate)
    width, height = 640, 360
    max_f = int(np.clip(max_frames or 28, 8, 48))

    t_det = time.perf_counter()
    det = make_detector(backend or "yolo")
    det.prime(norm_frames, norm_plate)
    q = image_quality(norm_frames)
    kin = analyze_dashcam(
        norm_frames,
        fps,
        det=det,
        quality=q,
        max_yolo_steps=max_f,
        clip_id=clip_id,
        upload_sha256=upload_sha256,
    )
    det_ms = (time.perf_counter() - t_det) * 1000

    is_crash = bool(kin["is_crash"])
    f0 = kin["f0"] if is_crash else None
    ref_frame = int(f0 if f0 is not None else kin["peak_frame"])
    step_tol = max(1, int(round(len(norm_frames) / max(1, max_f))))

    tracks = {str(tr.tid): tr for tr in kin["tracks"]}
    strike = (
        tracks.get(str(kin["striking_tid"]).split(".")[0])
        if (is_crash and kin.get("striking_tid") is not None)
        else None
    )
    site_box = None
    if strike is not None and f0 is not None:
        post = [o for o in strike.obs if f0 <= o.frame <= f0 + 1.5 * fps] or strike.obs[-1:]
        site_box = post[-1].box
    hz = fire_smoke(norm_frames, site_box, f0, fps)

    anpr = empty_anpr("NOT_RUN_NO_CRASH")
    matched_plates: list[tuple[int, tuple[int, int, int, int], tuple[int, int, int, int]]] = []
    if is_crash:
        if strike is not None and f0 is not None:
            pre = _select_anpr_obs(strike, f0, fps, width=width)
            if pre:
                anpr, matched_plates = anpr_for_track_with_boxes(norm_frames, pre)
            else:
                anpr = empty_anpr("HIT_AND_RUN_UNKNOWN_VRN")
        else:
            anpr = empty_anpr("HIT_AND_RUN_UNKNOWN_VRN")

    # Pre-index track observations + pixel speeds by frame index
    obs_by_frame: dict[int, list[dict]] = {}
    for tr in kin["tracks"]:
        for oi, ob in enumerate(tr.obs):
            vx_px = 0.0
            vy_px = 0.0
            if oi > 0:
                prev_ob = tr.obs[oi - 1]
                dt_o = max((ob.frame - prev_ob.frame) / max(fps, 1.0), 1e-3)
                cx_curr = ob.box[0] + 0.5 * ob.box[2]
                cy_curr = ob.box[1] + 0.5 * ob.box[3]
                cx_prev = prev_ob.box[0] + 0.5 * prev_ob.box[2]
                cy_prev = prev_ob.box[1] + 0.5 * prev_ob.box[3]
                vx_px = (cx_curr - cx_prev) / dt_o
                vy_px = (cy_curr - cy_prev) / dt_o
            sp_px = float(np.hypot(vx_px, vy_px))
            obs_by_frame.setdefault(ob.frame, []).append(
                {
                    "track_id": int(tr.tid),
                    "cls": tr.cls if tr.cls != "object" else ob.cls,
                    "conf": round(float(ob.conf), 3),
                    "box": [int(v) for v in ob.box],
                    "speed_px_s": round(sp_px, 1),
                    "vx_px_s": round(float(vx_px), 1),
                    "vy_px_s": round(float(vy_px), 1),
                }
            )

    t_priv = time.perf_counter()
    step_idx: np.ndarray = kin["step_idx"]
    t_s_arr: np.ndarray = kin["t_s"]
    crash_curve: np.ndarray = kin["crash_prob_curve"]
    flow_curve: np.ndarray = kin["flow_shock_curve"]
    loom_curve: np.ndarray = kin["looming_curve"]

    timeline: list[dict] = []
    redacted_cache: dict[int, tuple[str, str, dict, list[dict]]] = {}
    total_faces = 0
    total_plates = 0

    for idx_i, f_idx in enumerate(step_idx.tolist()):
        keep_plate = None
        if strike is not None and anpr.get("vrn"):
            ob_s = [o for o in strike.obs if abs(o.frame - f_idx) <= step_tol]
            if ob_s:
                nearest_ob = min(ob_s, key=lambda o: abs(o.frame - f_idx))
                keep_plate = _match_offending_plate_iou(
                    norm_frames[f_idx], f_idx, nearest_ob.box, matched_plates, anpr["vrn"]
                )
        red_img, red_info, red_zones = redact_with_boxes(norm_frames[f_idx], keep_plate)
        b64, sha = _encode_jpeg_b64(red_img, quality=70)
        redacted_cache[f_idx] = (b64, sha, red_info, red_zones)
        total_faces += int(red_info["faces_blurred"])
        total_plates += int(red_info["plates_blurred"])

        frame_dets = obs_by_frame.get(f_idx)
        if frame_dets is None:
            frame_dets = [
                {
                    "track_id": 0,
                    "cls": d.cls,
                    "conf": round(float(d.conf), 3),
                    "box": [int(v) for v in d.box],
                    "speed_px_s": 0.0,
                    "vx_px_s": 0.0,
                    "vy_px_s": 0.0,
                }
                for d in kin["step_detections"][idx_i]
            ]

        timeline.append(
            {
                "idx": idx_i,
                "frame": int(f_idx),
                "t_s": round(float(t_s_arr[idx_i]), 2),
                "jpeg_b64": b64,
                "crash_prob": round(float(crash_curve[idx_i]), 4),
                "flow_shock": round(float(flow_curve[idx_i]), 4),
                "looming_score": round(float(loom_curve[idx_i]), 4),
                "detections": frame_dets,
                "redactions": red_zones,
            }
        )

    # 4 forensic storyboard keyframes (T-2.0s, T0, T+1.5s, T+5.0s around impact/peak)
    kf_specs = [("T-2.0s", -2.0), ("T0", 0.0), ("T+1.5s", 1.5), ("T+5.0s", 5.0)]
    keyframes: list[dict] = []
    for label, d_sec in kf_specs:
        kf = int(np.clip(round(ref_frame + d_sec * fps), 0, len(norm_frames) - 1))
        nearest_tl_idx = int(np.argmin(np.abs(step_idx - kf)))
        if abs(int(step_idx[nearest_tl_idx]) - kf) <= 2:
            kf = int(step_idx[nearest_tl_idx])
        if kf in redacted_cache:
            b64, sha, r_info, _ = redacted_cache[kf]
        else:
            keep_kf = None
            if strike is not None and anpr.get("vrn"):
                ob_kf = [o for o in strike.obs if abs(o.frame - kf) <= step_tol]
                if ob_kf:
                    nearest_kf = min(ob_kf, key=lambda o: abs(o.frame - kf))
                    keep_kf = _match_offending_plate_iou(
                        norm_frames[kf], kf, nearest_kf.box, matched_plates, anpr["vrn"]
                    )
                    if keep_kf is None:
                        keep_kf = _verified_offending_plate(norm_frames[kf], nearest_kf.box, anpr["vrn"])
            red_img, r_info, r_zones = redact_with_boxes(norm_frames[kf], keep_kf)
            b64, sha = _encode_jpeg_b64(red_img, quality=72)
            redacted_cache[kf] = (b64, sha, r_info, r_zones)
            total_faces += int(r_info["faces_blurred"])
            total_plates += int(r_info["plates_blurred"])
        keyframes.append(
            {
                "label": label,
                "frame": kf,
                "idx": nearest_tl_idx,
                "t_s": round(kf / max(fps, 1.0), 2),
                "sha256": sha,
                "jpeg_b64": b64,
                "faces_blurred": r_info["faces_blurred"],
                "plates_blurred": r_info["plates_blurred"],
            }
        )

    priv_ms = (time.perf_counter() - t_priv) * 1000
    primary_kf = keyframes[1]  # T0
    log_dpdp(
        f"inspect:{clip_id}" if clip_id else "inspect:upload",
        total_faces,
        total_plates,
        primary_kf["sha256"],
    )

    cond = condition or estimate_condition(norm_frames)
    dv = round(float(kin["drop_kmh"]), 1) if is_crash else 0.0
    stall = float(kin["stall_s"]) if is_crash else 0.0
    rollover = bool(kin["rollover"]) if is_crash else False
    ejection = bool(kin["ejection"]) if is_crash else False
    duration_s = round(len(norm_frames) / max(fps, 1.0), 2)
    sample_fps = round(len(timeline) / max(duration_s, 0.1), 2)
    total_ms = round((time.perf_counter() - t0_all) * 1000, 1)

    seed = config.seed_clips().get(clip_id or "", {})
    manifest_clips = {c["clip_id"]: c for c in config.clips_manifest().get("clips", [])}
    m_entry = manifest_clips.get(clip_id or "", {})
    resolved_title = title or m_entry.get("title") or seed.get("title") or "Uploaded dashcam clip"
    conf_val = float(kin["confidence"])

    return {
        "clip_id": clip_id,
        "title": resolved_title,
        "condition": cond,
        "detector_backend": det.name,
        "temporal_model": kin["temporal_model"],
        "kinematic_mode": kin["kinematic_mode"],
        "is_crash": is_crash,
        "confidence": conf_val,
        "ens_prob": kin.get("ens_prob", conf_val),
        "oof_fold": kin.get("oof_fold"),
        "oof_prob": kin.get("oof_prob"),
        "in_sample_fit": bool(kin.get("in_sample_fit", False)),
        "impact_t_s": round(f0 / max(fps, 1.0), 2) if (is_crash and f0 is not None) else None,
        "peak_t_s": round(ref_frame / max(fps, 1.0), 2),
        "duration_s": duration_s,
        "delta_v_kmh": dv,
        "peak_g": round(float(kin["peak_g"]), 2) if is_crash else 0.0,
        "rider_ejection_flag": ejection,
        "ejection_flag": ejection,
        "rollover_flag": rollover,
        "fire_smoke_flag": bool(hz["fire_smoke_flag"]) if is_crash else False,
        "entrapment_flag": bool(is_crash and (rollover or (dv > 45 and stall >= 1.0))),
        "motionless_on_carriageway_s": round(stall, 2),
        "offending_vrn_anpr": anpr["vrn"],
        "anpr": anpr,
        "faces_blurred": total_faces,
        "plates_blurred": total_plates,
        "redacted_frame_sha256": primary_kf["sha256"],
        "sha256_digest": primary_kf["sha256"],
        "faces_plates_redacted_in_ram": True,
        "dpdp_sec7f_logged": True,
        "width": width,
        "height": height,
        "fps": round(float(fps), 2),
        "sample_fps": sample_fps,
        "chainage_nh": seed.get("chainage_nh") or m_entry.get("chainage_nh"),
        "lat": seed.get("lat"),
        "lon": seed.get("lon"),
        "timeline": timeline,
        "keyframes": keyframes,
        "latency_ms": total_ms,
        "stage_latency_ms": {
            "detect_track_flow_ms": round(det_ms, 1),
            "privacy_encode_ms": round(priv_ms, 1),
            "total_ms": total_ms,
        },
        "synthetic_validation_note": REAL_DASHCAM_NOTE if det.name.startswith("yolo") else SYNTHETIC_NOTE,
    }


def inspect_clip(clip_id: str, max_frames: int = 28, backend: str | None = None) -> dict:
    from .video_io import load_clip

    max_f = int(np.clip(max_frames or 28, 8, 48))
    p = clip_path(clip_id)
    if p.is_file():
        det_name = make_detector(backend or "yolo").name
        cache_key = (clip_id, max_f, det_name, p.stat().st_mtime_ns)
        with _CACHE_META_LOCK:
            cached = _INSPECT_CACHE.get(cache_key)
        if cached is not None:
            t_hit = time.perf_counter()
            out = copy.deepcopy(cached)
            log_dpdp(
                f"inspect:{clip_id}",
                out["faces_blurred"],
                out["plates_blurred"],
                out["redacted_frame_sha256"],
            )
            out["cache_hit"] = True
            out["latency_ms"] = max(0.1, round((time.perf_counter() - t_hit) * 1000, 2))
            return out
        with _get_key_lock(("inspect", *cache_key)):
            with _CACHE_META_LOCK:
                cached = _INSPECT_CACHE.get(cache_key)
            if cached is not None:
                t_hit = time.perf_counter()
                out = copy.deepcopy(cached)
                log_dpdp(
                    f"inspect:{clip_id}",
                    out["faces_blurred"],
                    out["plates_blurred"],
                    out["redacted_frame_sha256"],
                )
                out["cache_hit"] = True
                out["latency_ms"] = max(0.1, round((time.perf_counter() - t_hit) * 1000, 2))
                return out
            frames, fps, plate = load_clip(clip_id)
            cond = config.seed_clips().get(clip_id, {}).get("condition")
            out = inspect_frames(
                frames,
                fps,
                clip_id=clip_id,
                condition=cond,
                plate=plate,
                backend=backend,
                max_frames=max_f,
            )
            with _CACHE_META_LOCK:
                _INSPECT_CACHE[cache_key] = copy.deepcopy(out)
            out["cache_hit"] = False
            return out

    frames, fps, plate = load_clip(clip_id)
    cond = config.seed_clips().get(clip_id, {}).get("condition")
    out = inspect_frames(
        frames,
        fps,
        clip_id=clip_id,
        condition=cond,
        plate=plate,
        backend=backend,
        max_frames=max_f,
    )
    out["cache_hit"] = False
    return out
