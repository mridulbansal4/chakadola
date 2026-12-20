"""M-02b DashcamCrashNet feature extractor, ONNX runtime scorer, and kinematic proxy estimator.

Addresses moving forward-facing dashcams and uncalibrated roadside cameras where fixed overhead
gantry IPM homography (`kinematics.py`) does not apply. Combines:
  1. Native-rate (~15 Hz) 160x90 road-band ego-motion phase-correlation shockwave & jerk impulses
  2. Sampled (~4 Hz) dense Farneback optical-flow residual velocity, divergence, vorticity (curl),
     and frame-to-frame optical-flow acceleration fields
  3. Real Ultralytics YOLO11n ONNX + ByteTrackLite multi-object interaction signals: inverse TTC
     looming rate, pairwise vehicle IoU & closing proximity, size-weighted track acceleration,
     angular trajectory deflection, aspect-ratio deformation, and YOLO-ROI localized flow shock.
"""

from __future__ import annotations

import json
from functools import lru_cache

import cv2
import numpy as np

from . import config
from .detector import Det, make_detector
from .tracker import ByteTrackLite, iou

T_CANON = 40
SEQ_CHANNELS = 24
CLIP_FEATURES_DIM = 28

VEHICLE_CLASSES = {"car", "truck", "bus", "motorcycle"}
VRU_CLASSES = {"person", "bicycle", "motorcycle"}

# Road-band crop in 160x90 downsampled space: excludes top sky glare [0:12] and static hood/timestamp [78:90]
FLOW_W, FLOW_H = 160, 90
ROI_Y0, ROI_Y1 = 12, 78


def _road_gray(frame: np.ndarray) -> np.ndarray:
    small = cv2.resize(frame, (FLOW_W, FLOW_H), interpolation=cv2.INTER_AREA)
    g = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
    return g[ROI_Y0:ROI_Y1, :].astype(np.float32)


def _robust_z(x: np.ndarray) -> np.ndarray:
    med = float(np.median(x))
    q75, q25 = np.percentile(x, [75, 25])
    scale = max(float(q75 - q25), float(np.std(x)) * 0.5, 1e-3)
    return np.clip((x - med) / scale, -4.0, 12.0).astype(np.float32)


def _edge_gap_norm(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> float:
    """Signed normalized gap between two [cx, cy, bw, bh] boxes (<0 means overlapping)."""
    acx, acy, aw, ah = a
    bcx, bcy, bw, bh = b
    gx = abs(acx - bcx) - 0.5 * (aw + bw)
    gy = abs(acy - bcy) - 0.5 * (ah + bh)
    if gx <= 0.0 and gy <= 0.0:
        return max(gx, gy)
    return float(np.hypot(max(0.0, gx), max(0.0, gy)))


def _resample_time(arr_2d: np.ndarray, target_t: int = T_CANON) -> np.ndarray:
    """Linearly resample [C, K] -> [C, target_t]."""
    c, k = arr_2d.shape
    if k == target_t:
        return arr_2d.astype(np.float32)
    if k <= 1:
        return np.repeat(arr_2d, target_t, axis=1).astype(np.float32)
    src = np.linspace(0.0, 1.0, k)
    dst = np.linspace(0.0, 1.0, target_t)
    out = np.empty((c, target_t), dtype=np.float32)
    for i in range(c):
        out[i] = np.interp(dst, src, arr_2d[i])
    return out


def _native_ego_shockwave(
    frames: list[np.ndarray], fps: float
) -> tuple[np.ndarray, np.ndarray, np.ndarray, list[np.ndarray]]:
    """Compute native-rate (~15 Hz) camera translation shockwave and motion-compensated high-freq diff."""
    n = len(frames)
    dt = 1.0 / max(fps, 1.0)
    grays = [_road_gray(f) for f in frames]
    rh, rw = grays[0].shape
    win = cv2.createHanningWindow((rw, rh), cv2.CV_32F)

    vx = np.zeros(n, dtype=np.float32)
    vy = np.zeros(n, dtype=np.float32)
    mc_diff = np.zeros(n, dtype=np.float32)

    for i in range(1, n):
        (dx, dy), resp = cv2.phaseCorrelate(grays[i - 1], grays[i], win)
        if resp < 0.015 or np.hypot(dx, dy) > 45.0:
            dx, dy = 0.0, 0.0
        vx[i] = float((dx / rw) / dt)
        vy[i] = float((dy / rh) / dt)
        # Motion-compensated interior frame difference
        sx, sy = int(np.clip(round(dx), -12, 12)), int(np.clip(round(dy), -8, 8))
        y0_a, y1_a = max(0, -sy), min(rh, rh - sy)
        x0_a, x1_a = max(0, -sx), min(rw, rw - sx)
        prev_patch = grays[i - 1][y0_a:y1_a, x0_a:x1_a]
        curr_patch = grays[i][y0_a + sy : y1_a + sy, x0_a + sx : x1_a + sx]
        if prev_patch.size > 0 and prev_patch.shape == curr_patch.shape:
            diff = np.abs(curr_patch - prev_patch) / 255.0
            mc_diff[i] = float(np.percentile(diff, 96) / dt)

    if n >= 2:
        vx[0] = vx[1]
        vy[0] = vy[1]
        mc_diff[0] = mc_diff[1]
    cam_acc = np.zeros(n, dtype=np.float32)
    cam_jerk = np.zeros(n, dtype=np.float32)
    if n >= 3:
        ax = np.diff(vx, prepend=vx[0]) / dt
        ay = np.diff(vy, prepend=vy[0]) / dt
        # Vertical pitch jolt weighted 1.25x (curb/bumper impacts pitch dashcams sharply)
        cam_acc = np.hypot(ax, 1.25 * ay).astype(np.float32)
        cam_acc[:2] = 0.0
        jx = np.diff(ax, prepend=ax[0]) / dt
        jy = np.diff(ay, prepend=ay[0]) / dt
        cam_jerk = np.hypot(jx, 1.25 * jy).astype(np.float32)
        cam_jerk[:3] = 0.0
    return cam_acc, cam_jerk, mc_diff, grays


def extract_dashcam_signals(
    frames: list[np.ndarray],
    fps: float,
    det=None,
    max_yolo_steps: int = 36,
) -> dict:
    """Extract physics-grounded multi-object + optical-flow temporal signals from `frames`."""
    n = len(frames)
    if n < 2:
        raise ValueError("Need >= 2 frames for dashcam flow analysis")
    fh, fw = frames[0].shape[:2]
    det = det or make_detector("auto")

    # 1. Native-rate shockwave across all frames (captures sub-100ms mechanical impact jolts)
    cam_acc_nat, cam_jerk_nat, mc_diff_nat, grays = _native_ego_shockwave(frames, fps)

    # 2. Uniform step grid for YOLO11n + dense Farneback optical flow (~3.5-5 Hz)
    k_steps = min(n, max(8, int(max_yolo_steps)))
    step_idx = np.linspace(0, n - 1, k_steps, dtype=int)
    # Deduplicate if n < k_steps
    step_idx = np.unique(step_idx)
    k_steps = len(step_idx)
    t_s = step_idx.astype(np.float32) / max(fps, 1.0)
    eff_step_fps = float((k_steps - 1) / max(float(t_s[-1] - t_s[0]), 0.1)) if k_steps > 1 else fps

    rh, rw = grays[0].shape
    yy, xx = np.mgrid[0:rh, 0:rw].astype(np.float32)
    # Radial unit vectors from approximate focus of expansion (center-horizon of road crop)
    rx = xx - (rw * 0.5)
    ry = yy - (rh * 0.22)
    rnorm = np.hypot(rx, ry) + 1e-3
    rx /= rnorm
    ry /= rnorm

    trk = ByteTrackLite(eff_step_fps, high=0.36, birth=0.30, max_age=6)
    step_dets: list[list[Det]] = []

    # Per-step raw channels (16 channels)
    raw = np.zeros((16, k_steps), dtype=np.float32)
    prev_u_res: np.ndarray | None = None
    prev_v_res: np.ndarray | None = None
    # Track state history keyed by tid: (step_k, t_sec, cx, cy, scale, aspect, vx, vy)
    trk_hist: dict[int, tuple[int, float, float, float, float, float, float, float]] = {}

    for k, f_i in enumerate(step_idx.tolist()):
        dets, _ = det.detect(frames[f_i])
        step_dets.append(dets)
        trk.step(f_i, dets)

        # Bin native shockwave into [prev_mid .. next_mid] around step_idx[k]
        lo = 0 if k == 0 else (int(step_idx[k - 1]) + f_i) // 2
        hi = n if k == k_steps - 1 else (f_i + int(step_idx[k + 1])) // 2 + 1
        hi = max(lo + 1, hi)
        c_acc = float(np.max(cam_acc_nat[lo:hi]))
        c_jerk = float(np.max(cam_jerk_nat[lo:hi]))
        m_diff = float(np.max(mc_diff_nat[lo:hi]))

        dt_s = float(t_s[k] - t_s[k - 1]) if k > 0 else (1.0 / max(eff_step_fps, 1.0))
        dt_s = max(dt_s, 1e-3)

        ego_fwd = 0.0
        res_p95 = 0.0
        res_patch_max = 0.0
        div_p95 = 0.0
        curl_p95 = 0.0
        flow_acc_p95 = 0.0
        flow_acc_map: np.ndarray | None = None

        if k > 0:
            prev_g = grays[int(step_idx[k - 1])]
            curr_g = grays[f_i]
            flow = cv2.calcOpticalFlowFarneback(prev_g, curr_g, None, 0.5, 2, 11, 2, 5, 1.1, 0)
            u = (flow[..., 0] / rw) / dt_s
            v = (flow[..., 1] / rh) / dt_s

            # Ego forward expansion speed (positive when moving forward)
            ego_fwd = float(np.clip(np.median((u * rx + v * ry)[rh // 4 :]), -0.5, 3.0))

            u_med = float(np.median(u))
            v_med = float(np.median(v))
            u_res = u - u_med
            v_res = v - v_med
            mag_res = np.hypot(u_res, v_res)
            res_p95 = float(np.percentile(mag_res, 95))

            # 6x8 coarse spatial grid max of residual flow
            gh, gw = rh // 6, rw // 8
            cropped_mag = mag_res[: gh * 6, : gw * 8].reshape(6, gh, 8, gw).mean(axis=(1, 3))
            res_patch_max = float(cropped_mag.max())

            du_dx = np.gradient(u_res, axis=1)
            dv_dy = np.gradient(v_res, axis=0)
            du_dy = np.gradient(u_res, axis=0)
            dv_dx = np.gradient(v_res, axis=1)
            div_pos = np.maximum(0.0, du_dx + dv_dy)
            curl_abs = np.abs(dv_dx - du_dy)
            div_p95 = float(np.percentile(div_pos, 95))
            curl_p95 = float(np.percentile(curl_abs, 95))

            if prev_u_res is not None and prev_v_res is not None:
                f_acc = np.hypot(u_res - prev_u_res, v_res - prev_v_res) / dt_s
                flow_acc_map = f_acc + 1.5 * curl_abs
                flow_acc_p95 = float(np.percentile(f_acc, 95))
            else:
                flow_acc_map = mag_res + 1.5 * curl_abs
            prev_u_res, prev_v_res = u_res, v_res

        # Multi-object YOLO11n + ByteTrack features
        veh_boxes: list[tuple[float, float, float, float, float]] = []
        vru_max_s = 0.0
        roi_shock = 0.0

        for d in dets:
            bx, by, bw_px, bh_px = d.box
            cx_n = (bx + 0.5 * bw_px) / fw
            cy_n = (by + 0.5 * bh_px) / fh
            bw_n = bw_px / fw
            bh_n = bh_px / fh
            s_n = float(np.sqrt(max(1e-6, bw_n * bh_n)))
            central_w = float(np.clip(1.25 - 1.3 * abs(cx_n - 0.5), 0.25, 1.0))
            if d.cls in VRU_CLASSES:
                vru_max_s = max(vru_max_s, s_n * central_w)
            if d.cls in VEHICLE_CLASSES or d.cls == "object":
                veh_boxes.append((cx_n, cy_n, bw_n, bh_n, s_n))
            # Localized optical-flow shock inside dilated YOLO box
            if flow_acc_map is not None and s_n >= 0.035:
                rx0 = int(np.clip((cx_n - 0.7 * bw_n) * rw, 0, rw - 2))
                rx1 = int(np.clip((cx_n + 0.7 * bw_n) * rw, rx0 + 2, rw))
                ry_top = ((by - 0.2 * bh_px) / fh) * FLOW_H - ROI_Y0
                ry_bot = ((by + 1.2 * bh_px) / fh) * FLOW_H - ROI_Y0
                ry0 = int(np.clip(ry_top, 0, rh - 2))
                ry1 = int(np.clip(ry_bot, ry0 + 2, rh))
                patch = flow_acc_map[ry0:ry1, rx0:rx1]
                if patch.size >= 4:
                    roi_shock = max(roi_shock, float(np.percentile(patch, 90)) * min(1.0, s_n / 0.07))

        veh_count = min(len(veh_boxes), 10) / 10.0
        max_veh_s = max((b[4] for b in veh_boxes), default=0.0)

        # Pairwise vehicle IoU & proximity-weighted convergence
        pair_iou_max = 0.0
        pair_prox_max = 0.0
        for i_a in range(len(veh_boxes)):
            ax_c, ay_c, aw_n, ah_n, as_n = veh_boxes[i_a]
            box_a = (ax_c - 0.5 * aw_n, ay_c - 0.5 * ah_n, aw_n, ah_n)
            for i_b in range(i_a + 1, len(veh_boxes)):
                bx_c, by_c, bw_n, bh_n, bs_n = veh_boxes[i_b]
                # Ignore tiny distant horizon pairs unless very close
                if max(as_n, bs_n) < 0.04:
                    continue
                box_b = (bx_c - 0.5 * bw_n, by_c - 0.5 * bh_n, bw_n, bh_n)
                ov = float(iou(box_a, box_b))
                pair_iou_max = max(pair_iou_max, ov)
                gap = _edge_gap_norm((ax_c, ay_c, aw_n, ah_n), (bx_c, by_c, bw_n, bh_n))
                mean_s = 0.5 * (as_n + bs_n) + 0.02
                prox = float(np.exp(-max(0.0, gap) / (0.35 * mean_s)))
                pair_prox_max = max(pair_prox_max, prox * min(1.0, max(as_n, bs_n) / 0.08))

        # Per-track kinematics: looming 1/TTC, velocity jump, angle deflection, aspect rate
        looming_max = 0.0
        trk_acc_max = 0.0
        trk_deflect_max = 0.0
        trk_aspect_rate = 0.0
        pair_closing_energy = 0.0

        active_vels: list[tuple[float, float, float, float, float, float, float]] = []
        for tr in trk.active:
            if not tr.obs or tr.obs[-1].frame != f_i:
                continue
            ob = tr.obs[-1]
            bx, by, bw_px, bh_px = ob.box
            cx_n = (bx + 0.5 * bw_px) / fw
            cy_n = (by + 0.5 * bh_px) / fh
            bw_n = bw_px / fw
            bh_n = bh_px / fh
            s_n = float(np.sqrt(max(1e-6, bw_n * bh_n)))
            ar = float(bw_n / max(bh_n, 1e-3))
            size_w = float(np.clip(s_n / 0.07, 0.15, 1.5))
            central_w = float(np.clip(1.2 - 1.1 * abs(cx_n - 0.5), 0.3, 1.0))

            if tr.tid in trk_hist:
                _, t_prev, cx_p, cy_p, s_p, ar_p, vx_p, vy_p = trk_hist[tr.tid]
                dt_tr = max(float(t_s[k]) - t_prev, 1e-3)
                max_dt_tr = max(1.0, 2.5 / max(eff_step_fps, 0.25))
                if dt_tr <= max_dt_tr:
                    vx_c = (cx_n - cx_p) / dt_tr
                    vy_c = (cy_n - cy_p) / dt_tr
                    ds_dt = (s_n - s_p) / dt_tr
                    ttc_inv = max(0.0, ds_dt / (s_p + 0.035)) * central_w * size_w
                    looming_max = max(looming_max, float(ttc_inv))
                    asp_r = abs(float(np.log(max(ar, 0.1) / max(ar_p, 0.1)))) / dt_tr
                    if s_n >= 0.04:
                        trk_aspect_rate = max(trk_aspect_rate, asp_r * size_w)
                    if len(tr.obs) >= 3:
                        acc_m = float(np.hypot(vx_c - vx_p, vy_c - vy_p) / dt_tr) * size_w
                        trk_acc_max = max(trk_acc_max, acc_m)
                        sp_p = float(np.hypot(vx_p, vy_p))
                        sp_c = float(np.hypot(vx_c, vy_c))
                        if sp_p > 0.05 and sp_c > 0.03 and s_n >= 0.04:
                            cos_th = (vx_c * vx_p + vy_c * vy_p) / (sp_p * sp_c + 1e-6)
                            deflect = float(1.0 - np.clip(cos_th, -1.0, 1.0)) * min(1.5, sp_p / 0.15) * size_w
                            trk_deflect_max = max(trk_deflect_max, deflect)
                    trk_hist[tr.tid] = (k, float(t_s[k]), cx_n, cy_n, s_n, ar, vx_c, vy_c)
                    if tr.cls in VEHICLE_CLASSES or tr.cls == "object":
                        active_vels.append((cx_n, cy_n, bw_n, bh_n, s_n, vx_c, vy_c))
                    continue
            trk_hist[tr.tid] = (k, float(t_s[k]), cx_n, cy_n, s_n, ar, 0.0, 0.0)

        # Pairwise tracked vehicle closing kinetic interaction (critical for non-ego highway/roundabout crashes)
        for i_a in range(len(active_vels)):
            ax_c, ay_c, aw_n, ah_n, as_n, avx, avy = active_vels[i_a]
            for i_b in range(i_a + 1, len(active_vels)):
                bx_c, by_c, bw_n, bh_n, bs_n, bvx, bvy = active_vels[i_b]
                if max(as_n, bs_n) < 0.04:
                    continue
                gap = _edge_gap_norm((ax_c, ay_c, aw_n, ah_n), (bx_c, by_c, bw_n, bh_n))
                mean_s = 0.5 * (as_n + bs_n) + 0.02
                prox = float(np.exp(-max(0.0, gap) / (0.30 * mean_s)))
                rel_sp = float(np.hypot(avx - bvx, avy - bvy))
                pair_closing_energy = max(pair_closing_energy, prox * rel_sp)

        raw[0, k] = np.log1p(c_acc)
        raw[1, k] = np.log1p(c_jerk * 0.25)
        raw[2, k] = np.log1p(m_diff)
        raw[3, k] = ego_fwd
        raw[4, k] = np.log1p(res_p95 * 4.0)
        raw[5, k] = np.log1p(res_patch_max * 4.0)
        raw[6, k] = np.log1p(div_p95 * 10.0)
        raw[7, k] = np.log1p(curl_p95 * 10.0)
        raw[8, k] = np.log1p(flow_acc_p95 * 0.5)
        raw[9, k] = np.log1p(roi_shock * 0.5)
        raw[10, k] = veh_count
        raw[11, k] = max_veh_s
        raw[12, k] = vru_max_s
        raw[13, k] = np.log1p(looming_max)
        raw[14, k] = max(pair_iou_max * 2.5, np.log1p(pair_closing_energy * 4.0))
        raw[15, k] = np.log1p(trk_acc_max * 0.5 + trk_deflect_max * 2.0 + trk_aspect_rate * 0.8)

    # 8 within-clip robust z-score surge channels (invariant to camera mount, night noise, and rain wipers)
    surge_indices = [0, 1, 2, 7, 8, 9, 13, 14]
    surges = np.stack([_robust_z(raw[idx]) for idx in surge_indices], axis=0)
    seq_step = np.concatenate([raw, surges], axis=0)  # [24, k_steps]
    seq_canon = _resample_time(seq_step, T_CANON)  # [24, T_CANON]

    # Normalized [0..1] UI curves at `step_idx`
    flow_shock_raw = 0.35 * raw[0] + 0.25 * raw[1] + 0.20 * raw[8] + 0.20 * raw[7]
    flow_shock_curve = np.clip(flow_shock_raw / 3.2, 0.0, 1.0).astype(np.float32)
    looming_raw = 0.45 * raw[13] + 0.35 * raw[14] + 0.20 * raw[9]
    looming_curve = np.clip(looming_raw / 2.2, 0.0, 1.0).astype(np.float32)

    # Candidate peak index k* (avoiding very first step startup transient)
    composite = (
        0.22 * surges[0]
        + 0.20 * surges[1]
        + 0.16 * surges[4]
        + 0.16 * surges[5]
        + 0.13 * surges[6]
        + 0.13 * surges[7]
    )
    if k_steps > 3:
        k_star = 1 + int(np.argmax(composite[1:]))
    else:
        k_star = int(np.argmax(composite))

    # Pre vs Post regime features around k_star
    pre_slice = slice(max(0, k_star - max(3, k_steps // 4)), max(1, k_star))
    post_slice = slice(min(k_steps - 1, k_star + 1), min(k_steps, k_star + 1 + max(3, k_steps // 4)))
    ego_pre = float(np.mean(raw[3, pre_slice])) if pre_slice.stop > pre_slice.start else float(np.mean(raw[3]))
    ego_post = float(np.mean(raw[3, post_slice])) if post_slice.stop > post_slice.start else float(np.mean(raw[3]))
    ego_drop = (ego_pre - ego_post) / (abs(ego_pre) + 0.08)
    ego_stopped_frac = float(np.mean(np.abs(raw[3]) < 0.04))

    veh_s_pre = float(np.median(raw[11, pre_slice])) if pre_slice.stop > pre_slice.start else 0.0
    veh_s_post = float(np.max(raw[11, post_slice])) if post_slice.stop > post_slice.start else 0.0
    wreck_persist = veh_s_post - veh_s_pre

    comp_pos = np.maximum(0.0, composite)
    impulse_conc = float(comp_pos.max() / (comp_pos.mean() + 0.25))
    peak_rel_pos = float(k_star / max(1, k_steps - 1))

    # Build 28-dim clip summary vector
    clip_vec = np.array(
        [
            float(raw[0].max()),
            float(surges[0].max()),
            float(raw[1].max()),
            float(surges[1].max()),
            float(raw[2].max()),
            float(surges[2].max()),
            float(raw[4].max()),
            float(raw[5].max()),
            float(raw[6].max()),
            float(raw[7].max()),
            float(surges[3].max()),
            float(raw[8].max()),
            float(surges[4].max()),
            float(raw[9].max()),
            float(surges[5].max()),
            float(raw[10].mean()),
            float(raw[11].max()),
            float(raw[12].max()),
            float(raw[13].max()),
            float(surges[6].max()),
            float(raw[14].max()),
            float(surges[7].max()),
            float(raw[15].max()),
            float(ego_drop),
            float(ego_stopped_frac),
            float(wreck_persist),
            float(impulse_conc),
            float(peak_rel_pos),
        ],
        dtype=np.float32,
    )

    return {
        "step_idx": step_idx,
        "t_s": t_s,
        "seq_step": seq_step,
        "seq_features": seq_canon,
        "clip_features": clip_vec,
        "step_detections": step_dets,
        "tracks": trk.all,
        "flow_shock_curve": flow_shock_curve,
        "looming_curve": looming_curve,
        "composite_surge": composite.astype(np.float32),
        "k_star": k_star,
        "eff_step_fps": eff_step_fps,
    }


@lru_cache(maxsize=1)
def _dashcam_session():
    import onnxruntime as ort

    if not config.DASHCAM_MODEL_PATH.is_file():
        return None
    so = ort.SessionOptions()
    so.intra_op_num_threads = 1
    so.inter_op_num_threads = 1
    return ort.InferenceSession(str(config.DASHCAM_MODEL_PATH), so, providers=["CPUExecutionProvider"])


@lru_cache(maxsize=1)
def dashcam_metrics() -> dict:
    if not config.DASHCAM_METRICS_PATH.is_file():
        return {}
    try:
        return json.loads(config.DASHCAM_METRICS_PATH.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def dashcam_model_ready() -> bool:
    return config.DASHCAM_MODEL_PATH.is_file()


def resolve_clip_oof_meta(
    clip_id: str | None = None,
    upload_sha256: str | None = None,
) -> tuple[int | None, float | None]:
    """Return `(oof_fold, oof_prob)` from the 5-fold CV manifest for bundled or SHA-256-matched benchmark clips."""
    src_rel: str | None = None
    manifest_clips = config.clips_manifest().get("clips", [])
    if clip_id:
        manifest_map = {c.get("clip_id"): c for c in manifest_clips}
        src_rel = manifest_map.get(clip_id, {}).get("source_file")
    if not src_rel and upload_sha256:
        sha_norm = upload_sha256.strip().lower()
        for c in manifest_clips:
            if str(c.get("sha256", "")).lower() == sha_norm:
                src_rel = c.get("source_file")
                break
        if not src_rel:
            raw_manifest_p = config.REPO_ROOT / "ai" / "datasets" / "vision_raw" / "download_manifest.json"
            if raw_manifest_p.is_file():
                try:
                    rm = json.loads(raw_manifest_p.read_text(encoding="utf-8"))
                    for rc in rm.get("clips", []):
                        if str(rc.get("sha256", "")).lower() == sha_norm:
                            src_rel = rc.get("rel")
                            break
                except (OSError, ValueError):
                    pass
    if not src_rel:
        return None, None
    dm = dashcam_metrics()
    fold_idx = dm.get("fold_assignment", {}).get(src_rel)
    oof_map = {r.get("clip"): r.get("oof_prob") for r in dm.get("oof_predictions", []) if isinstance(r, dict)}
    oof_p = oof_map.get(src_rel)
    return (int(fold_idx) if fold_idx is not None else None), (round(float(oof_p), 4) if oof_p is not None else None)


def predict_dashcam_crash_detail(
    seq_features: np.ndarray,
    clip_features: np.ndarray,
    n_steps: int,
    fold_idx: int | None = None,
) -> tuple[float, np.ndarray, float, float, np.ndarray | None]:
    """Run M-02b DashcamCrashNet ONNX model returning `(active_prob, curve, thr, ens_prob, fold_probs_vec)`."""
    sess = _dashcam_session()
    meta = dashcam_metrics()
    thr = float(meta.get("decision_threshold", 0.50))

    if sess is not None:
        outs = sess.run(
            None,
            {
                "seq_features": seq_features[None].astype(np.float32),
                "clip_features": clip_features[None].astype(np.float32),
            },
        )
        ens_prob = float(outs[0][0])
        ens_curve = np.asarray(outs[1][0], dtype=np.float32)
        fold_vec = np.asarray(outs[2][0], dtype=np.float32) if len(outs) >= 3 else None
        if fold_idx is not None and len(outs) >= 4 and 0 <= fold_idx < outs[2].shape[1]:
            prob = float(outs[2][0, fold_idx])
            curve_canon = np.asarray(outs[3][0, fold_idx], dtype=np.float32)
        else:
            prob = ens_prob
            curve_canon = ens_curve
        curve = _resample_time(curve_canon[None, :], n_steps)[0]
        return prob, np.clip(curve, 0.0, 1.0), thr, ens_prob, fold_vec

    shock_z = float(max(clip_features[1], clip_features[3], clip_features[12], clip_features[14]))
    inter_z = float(max(clip_features[19], clip_features[21]))
    raw_score = float(1.0 / (1.0 + np.exp(-(0.45 * (shock_z - 3.2) + 0.45 * (inter_z - 2.8)))))
    step_curve = 1.0 / (1.0 + np.exp(-(0.5 * (seq_features[16] + seq_features[21]) - 2.5)))
    curve = _resample_time(step_curve[None, :], n_steps)[0]
    return raw_score, np.clip(curve, 0.0, 1.0), 0.50, raw_score, None


def predict_dashcam_crash(
    seq_features: np.ndarray,
    clip_features: np.ndarray,
    n_steps: int,
    fold_idx: int | None = None,
) -> tuple[float, np.ndarray, float]:
    """Run M-02b DashcamCrashNet ONNX model (or physics fallback if model missing)."""
    prob, curve, thr, _, _ = predict_dashcam_crash_detail(seq_features, clip_features, n_steps, fold_idx=fold_idx)
    return prob, curve, thr


def analyze_dashcam(
    frames: list[np.ndarray],
    fps: float,
    det=None,
    quality: float = 1.0,
    fold_idx: int | None = None,
    max_yolo_steps: int = 36,
    clip_id: str | None = None,
    upload_sha256: str | None = None,
) -> dict:
    """Full YOLO11n + ByteTrackLite + Optical-Flow + M-02b DashcamCrashNet kinematic analysis."""
    sig = extract_dashcam_signals(frames, fps, det=det, max_yolo_steps=max_yolo_steps)
    step_idx: np.ndarray = sig["step_idx"]
    k_steps = len(step_idx)
    prob, model_curve, thr, ens_prob, fold_vec = predict_dashcam_crash_detail(
        sig["seq_features"], sig["clip_features"], n_steps=k_steps, fold_idx=fold_idx
    )
    oof_fold, oof_prob = resolve_clip_oof_meta(clip_id, upload_sha256=upload_sha256)
    if oof_fold is None and fold_idx is not None:
        oof_fold = int(fold_idx)
    if oof_prob is None and oof_fold is not None and fold_vec is not None and 0 <= oof_fold < len(fold_vec):
        oof_prob = round(float(fold_vec[oof_fold]), 4)
    in_sample_fit = bool(oof_prob is not None and oof_prob < thr <= ens_prob)

    # Blend temporal attention curve with physical surge so per-frame waveform peaks sharply at impact T0.
    # Suppress Conv1d zero-padding / codec-cut boundary transient in the initial warmup (< min(1.0s, 18% span)).
    dur_s = float(sig["t_s"][-1]) if k_steps > 0 else (len(frames) / max(fps, 1.0))
    warmup_s = min(1.0, 0.18 * max(dur_s, 0.5))
    k_warmup = int(np.searchsorted(sig["t_s"], warmup_s)) if k_steps > 5 else 1
    k_warmup = int(np.clip(k_warmup, 1, max(1, k_steps // 3)))

    surge_norm = 1.0 / (1.0 + np.exp(-(sig["composite_surge"] - 1.5) * 0.85))
    raw_curve = (0.45 * model_curve + 0.55 * surge_norm).astype(np.float32)
    if k_warmup > 0 and k_steps > 4:
        taper = np.linspace(0.25, 0.65, k_warmup, dtype=np.float32)
        raw_curve[:k_warmup] *= taper
    peak_c = max(float(raw_curve.max()), 1e-4)
    # Calibrate curve peak toward clip crash probability for coherent UI display
    crash_curve = np.clip(raw_curve * (max(prob, 0.08) / peak_c), 0.01, 0.995).astype(np.float32)

    is_crash = bool(prob >= thr)
    k_impact = (
        (k_warmup + int(np.argmax(crash_curve[k_warmup:])))
        if k_steps > k_warmup + 1
        else int(np.argmax(crash_curve))
    )
    f0 = int(step_idx[k_impact])
    confirm_k = min(k_steps - 1, k_impact + max(1, int(round(0.6 * sig["eff_step_fps"]))))
    confirm_frame = int(step_idx[confirm_k])

    # Identify primary involved / offending vehicle track near f0
    striking_tid: str | None = None
    best_trk_score = -1.0
    fh, fw = frames[0].shape[:2]
    for tr in sig["tracks"]:
        near_obs = [o for o in tr.obs if abs(o.frame - f0) <= max(6, int(0.8 * fps))]
        if not near_obs:
            continue
        ob = min(near_obs, key=lambda o: abs(o.frame - f0))
        bx, by, bw_px, bh_px = ob.box
        cx_n = (bx + 0.5 * bw_px) / fw
        s_n = float(np.sqrt(max(1e-6, (bw_px / fw) * (bh_px / fh))))
        sc = s_n * (1.2 - abs(cx_n - 0.5)) * (1.3 if tr.cls in VEHICLE_CLASSES else 0.7)
        if sc > best_trk_score:
            best_trk_score = sc
            striking_tid = str(tr.tid)

    # Uncalibrated kinematic proxies (strictly 0.0 when is_crash is False)
    clip_vec = sig["clip_features"]
    if is_crash:
        # Combine optical-flow jolt, scene flow deceleration, looming 1/TTC, and pair collision energy
        shock_energy = float(clip_vec[0] * 0.35 + clip_vec[11] * 0.30 + clip_vec[18] * 0.20 + clip_vec[20] * 0.25)
        est_dv = float(np.clip(18.0 + 22.0 * shock_energy + 14.0 * max(0.0, float(clip_vec[23])), 16.0, 92.0))
        est_g = float(np.clip(2.1 + 2.4 * float(clip_vec[0]) + 1.5 * float(clip_vec[2]) + 0.04 * est_dv, 2.2, 18.5))
        curl_peak = float(clip_vec[9])
        rollover = bool(curl_peak > 1.85 and float(clip_vec[22]) > 1.55)
        ejection = bool(float(clip_vec[17]) > 0.14 and float(clip_vec[22]) > 1.35)
        ej_dist = round(float(2.4 + 3.5 * float(clip_vec[17])), 2) if ejection else 0.0
        # Post-impact stillness / persisting blockage duration
        post_low_motion = sig["seq_step"][3, k_impact:] < 0.08
        stall_s = round(float(post_low_motion.sum()) / max(sig["eff_step_fps"], 1.0), 2)
        stall_s = max(stall_s, round(float(max(0.0, clip_vec[25]) * 6.0), 2))
    else:
        est_dv = 0.0
        est_g = 0.0
        rollover = False
        ejection = False
        ej_dist = 0.0
        stall_s = 0.0

    conf_out = round(float(np.clip(prob * (0.92 + 0.08 * quality), 0.0, 0.995)), 3)
    return {
        "candidate": True,
        "is_crash": is_crash,
        "confidence": conf_out,
        "raw_crash_prob": round(float(prob), 4),
        "ens_prob": round(float(ens_prob), 4),
        "oof_fold": oof_fold,
        "oof_prob": oof_prob,
        "in_sample_fit": in_sample_fit,
        "decision_threshold": round(thr, 3),
        "kinematic_mode": "optical_flow_looming_proxy",
        "temporal_model": (
            "M-02b DashcamCrashNet-5Fold-ONNX" if dashcam_model_ready() else "M-02b physics-surge-fallback"
        ),
        "drop_kmh": round(est_dv, 1),
        "pre_kmh": round(est_dv * 1.25, 1) if is_crash else 0.0,
        "peak_g": round(est_g, 2),
        "contact": bool(is_crash and float(clip_vec[20]) > 0.35),
        "partner": None,
        "rollover": rollover,
        "ejection": ejection,
        "ejection_distance_m": ej_dist,
        "stall_s": stall_s,
        "confirm_frame": confirm_frame if is_crash else None,
        "f0": f0 if is_crash else None,
        "peak_frame": f0,
        "striking_tid": striking_tid if is_crash else None,
        "site_m": None,
        "step_idx": step_idx,
        "t_s": sig["t_s"],
        "crash_prob_curve": crash_curve,
        "flow_shock_curve": sig["flow_shock_curve"],
        "looming_curve": sig["looming_curve"],
        "step_detections": sig["step_detections"],
        "tracks": sig["tracks"],
    }
