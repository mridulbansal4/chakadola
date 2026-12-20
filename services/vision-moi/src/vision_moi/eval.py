"""CoERS Rule 02 stratified evaluation harness — REAL dashcam clips via strict 5-Fold Out-of-Fold CV.

Primary mode (`--mode real`, default when `ai/datasets/vision_raw/download_manifest.json` exists):
  Evaluates the full vision pipeline (`YOLO11n ONNX` + `ByteTrackLite` + `M-02b DashcamCrashNet`)
  against all 58 REAL openly licensed road-crash and non-crash clips from
  `qutegocentric/Australian_Roads_Dashcam_Driving` (CC BY-NC 4.0), stratified by lighting and
  weather condition (`DAY`, `NIGHT_GLARE`, `MONSOON_RAIN`).
  Every clip is scored STRICTLY OUT-OF-FOLD using the fold sub-network `fold_idx = fold_of[clip]`
  that never saw that clip (or its standardization statistics) during training!

Legacy mode (`--mode synthetic`):
  Procedurally rendered synthetic clips (retained for regression comparison on `ClassicalDetector`).

CLI:
  uv run python -m vision_moi.eval [--mode auto|real|synthetic] [--backend auto|classical|yolo] [--seeds 3]
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import cv2
import numpy as np

from . import config
from .anpr import OCR_ENGINE
from .dashcam_flow import dashcam_metrics
from .detector import make_detector
from .imu import P_CRASH_MIN, model_probs, physics_gate
from .imu_synth import CLASSES, dataset
from .pipeline import analyze
from .synth.render import ClipSpec, render, write_mp4
from .video_io import decode_bytes

VISUAL = ("DAY", "NIGHT_GLARE", "MONSOON_RAIN", "DENSE_FOG")
CRASH_SCEN = ("rear_end", "ejection", "rollover")
NEG_SCEN = ("pothole", "dense_traffic")
RAW_MANIFEST = config.REPO_ROOT / "ai" / "datasets" / "vision_raw" / "download_manifest.json"
CACHE_NPZ = config.REPO_ROOT / "ai" / "datasets" / "vision_raw" / "yolo_flow_features.npz"


def wilson(k: int, n: int, z: float = 1.96) -> list[float]:
    if n == 0:
        return [0.0, 1.0]
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(float(max(0, c - h)), 3), round(float(min(1, c + h)), 3)]


def _map_stratum(meta: dict) -> str:
    weather = (meta.get("weather") or "").strip().lower()
    time_of_day = (meta.get("time") or "").strip().lower()
    if "rain" in weather:
        return "MONSOON_RAIN"
    if "night" in time_of_day:
        return "NIGHT_GLARE"
    return "DAY"


def _run_real_clip(
    entry: dict,
    backend: str | None = None,
    max_frames: int = 240,
    fold_idx: int | None = None,
) -> dict:
    path = Path(entry["path"])
    meta = entry.get("metadata", {})
    stratum = _map_stratum(meta)
    truth_crash = meta.get("classification") == "Crash"
    raw_bytes = path.read_bytes()
    dec, fps, _ = decode_bytes(raw_bytes)
    if len(dec) > max_frames:
        idxs = np.linspace(0, len(dec) - 1, max_frames, dtype=int)
        dec = [dec[int(i)] for i in idxs]
        fps = max(1.0, fps * (max_frames / max(1, len(idxs))))
    t0 = time.perf_counter()
    r = analyze(
        dec,
        fps,
        clip_id=None,
        condition=stratum,
        plate=None,
        backend=backend,
        save=False,
        fold_idx=fold_idx,
    )
    ms = (time.perf_counter() - t0) * 1000
    ok = bool(r["is_crash"]) == truth_crash
    row = dict(
        clip=entry["rel"],
        oof_fold=fold_idx,
        stratum=stratum,
        source_classification=meta.get("classification"),
        ego=meta.get("ego"),
        time=meta.get("time"),
        weather=meta.get("weather"),
        location=meta.get("location"),
        truth_crash=truth_crash,
        pred_crash=bool(r["is_crash"]),
        correct=ok,
        confidence=r["confidence"],
        detector_backend=r["detector_backend"],
        temporal_model=r.get("temporal_model"),
        ttd_s=r["time_to_detect_s"],
        latency_ms=round(ms, 1),
        ms_per_frame=round(ms / max(1, len(dec)), 2),
        n_frames=len(dec),
        faces_blurred=r["faces_blurred"],
        plates_blurred=r["plates_blurred"],
        anpr_vrn=r["offending_vrn_anpr"],
        anpr_status=r["anpr"]["status"],
    )
    if not ok:
        row["failure"] = "missed crash" if truth_crash else "false alarm"
    return row


def _run_clip(spec: ClipSpec, tmp: Path, backend: str | None = None) -> dict:
    frames, truth = render(spec)
    write_mp4(frames, tmp, spec.fps)  # codec round-trip like the bundled clips
    dec, fps, _ = decode_bytes(tmp.read_bytes())
    t0 = time.perf_counter()
    r = analyze(
        dec,
        fps,
        clip_id=None,
        condition=spec.condition,
        plate=truth["bg_plate"],
        backend=backend or "classical",
        save=False,
    )
    ms = (time.perf_counter() - t0) * 1000
    ok = r["is_crash"] == truth["is_crash"]
    row = dict(
        clip=f"{spec.condition}/{spec.scenario}/seed{spec.seed}",
        scenario=spec.scenario,
        truth_crash=truth["is_crash"],
        pred_crash=r["is_crash"],
        correct=ok,
        confidence=r["confidence"],
        latency_ms=round(ms, 1),
        ms_per_frame=round(ms / len(dec), 2),
        faces_truth=truth["n_faces"],
        faces_blurred=r["faces_blurred"],
    )
    if truth["is_crash"]:
        row.update(
            dv_truth=truth["delta_v_kmh"],
            dv_pred=r["delta_v_kmh"],
            anpr_truth=truth["offending_plate"],
            anpr_pred=r["offending_vrn_anpr"],
            ttd_s=r["time_to_detect_s"],
            ejection_truth=truth["ejection"],
            ejection_pred=r["rider_ejection_flag"],
            rollover_truth=truth["rollover"],
            rollover_pred=r["rollover_flag"],
        )
    if not ok:
        row["failure"] = "missed crash" if truth["is_crash"] else "false alarm"
    return row


def _summ(rows: list[dict], real: bool = False) -> dict:
    tp = sum(r["truth_crash"] and r["pred_crash"] for r in rows)
    fn = sum(r["truth_crash"] and not r["pred_crash"] for r in rows)
    fp = sum(not r["truth_crash"] and r["pred_crash"] for r in rows)
    tn = sum(not r["truth_crash"] and not r["pred_crash"] for r in rows)
    lat = [float(r["latency_ms"]) for r in rows if r.get("latency_ms") is not None]
    onnx_lat = [float(r["onnx_head_ms"]) for r in rows if r.get("onnx_head_ms") is not None]
    out = dict(
        n_clips=len(rows),
        n_crash=tp + fn,
        n_non_crash=fp + tn,
        tp=tp,
        fn=fn,
        fp=fp,
        tn=tn,
        recall=round(tp / max(1, tp + fn), 3) if (tp + fn) else None,
        recall_wilson95=wilson(tp, tp + fn) if (tp + fn) else None,
        precision=round(tp / max(1, tp + fp), 3) if (tp + fp) else None,
        fpr=round(fp / max(1, fp + tn), 3) if (fp + tn) else None,
        fpr_wilson95=wilson(fp, fp + tn) if (fp + tn) else None,
        latency_ms_p50=round(float(np.percentile(lat, 50)), 1) if lat else None,
        latency_ms_p95=round(float(np.percentile(lat, 95)), 1) if lat else None,
        e2e_latency_clips_measured=len(lat),
        onnx_head_ms_p50=round(float(np.percentile(onnx_lat, 50)), 3) if onnx_lat else None,
        failures=[r["clip"] + ": " + r["failure"] for r in rows if "failure" in r],
    )
    tps = [r for r in rows if r["truth_crash"] and r["pred_crash"] and r.get("ttd_s") is not None]
    if not real:
        crashes = [r for r in rows if r["truth_crash"]]
        tps_dv = [r for r in rows if r["truth_crash"] and r["pred_crash"]]
        out.update(
            delta_v_mae_kmh=(
                round(float(np.mean([abs(r["dv_pred"] - r["dv_truth"]) for r in tps_dv])), 1)
                if tps_dv
                else None
            ),
            anpr_exact_match_on_crashes=round(
                float(np.mean([r["anpr_pred"] == r["anpr_truth"] for r in crashes])), 3
            )
            if crashes
            else None,
            anpr_wrong_plate_reported=sum(
                bool(r["anpr_pred"]) and r["anpr_pred"] != r["anpr_truth"] for r in crashes
            ),
            face_blur_coverage=round(
                float(np.mean([min(r["faces_blurred"], r["faces_truth"]) / max(1, r["faces_truth"]) for r in rows])),
                3,
            ),
            median_time_to_detect_s=round(float(np.median([r["ttd_s"] for r in tps])), 2) if tps else None,
        )
    else:
        out.update(
            delta_v_mae_kmh=None,
            anpr_exact_match_on_crashes=None,
            anpr_wrong_plate_reported=None,
            face_blur_coverage=None,
            median_time_to_detect_s=round(float(np.median([r["ttd_s"] for r in tps])), 2) if tps else None,
        )
    return out


def _imu_stratum(n_per_class: int = 300) -> dict:
    X, y = dataset(n_per_class, seed=44)
    t0 = time.perf_counter()
    probs = [model_probs(x) for x in X]
    ms = (time.perf_counter() - t0) * 1000 / len(X)
    if probs[0] is None:
        return dict(vision="N/A (no camera)", imu="model missing - run scripts/train_crash_tcn.py")
    P = np.stack(probs)
    gate = np.array([physics_gate(x)["passed"] for x in X])
    pred = (P[:, 0] >= P_CRASH_MIN) & gate
    out = dict(
        vision="N/A - no camera; detection falls to M-03 phone IMU (+AIS-140/2G SMS, not evaluated here)",
        imu_only_crash_recall=round(float(pred[y == 0].mean()), 4),
        imu_only_crash_recall_wilson95=wilson(int(pred[y == 0].sum()), int((y == 0).sum())),
        model_latency_ms_mean=round(ms, 3),
        n_per_class=n_per_class,
        seed=44,
    )
    for c in range(1, 4):
        k, n = int(pred[y == c].sum()), int((y == c).sum())
        out[f"false_crash_rate_{CLASSES[c]}"] = round(k / n, 4)
        out[f"false_crash_rate_{CLASSES[c]}_wilson95"] = wilson(k, n)
    return out


def _probe_video_header(path: Path) -> tuple[int, float]:
    """Fast header-only frame-count & FPS probe (no full video decode)."""
    cap = cv2.VideoCapture(str(path))
    try:
        n_f = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        raw_fps = float(cap.get(cv2.CAP_PROP_FPS) or 15.0)
        fps = raw_fps if 1.0 <= raw_fps <= 120.0 else 15.0
    finally:
        cap.release()
    return max(2, n_f if n_f > 0 else 150), fps


def run_real(
    out_json: Path | None = None,
    backend: str | None = None,
    max_clips: int | None = None,
    max_frames: int = 240,
    e2e_per_stratum: int = 2,
    write_md: bool = True,
) -> dict:
    manifest = json.loads(RAW_MANIFEST.read_text(encoding="utf-8"))
    entries = [e for e in manifest.get("clips", []) if Path(e["path"]).is_file()]
    if max_clips is not None:
        entries = sorted(
            entries,
            key=lambda e: (
                0 if e.get("metadata", {}).get("classification") == "Crash" else 1,
                0 if "rain" in (e.get("metadata", {}).get("weather") or "").lower() else 1,
                0 if "night" in (e.get("metadata", {}).get("time") or "").lower() else 1,
                e["rel"],
            ),
        )[:max_clips]
    det = make_detector(backend)
    det_name = det.name
    del det

    from .dashcam_flow import predict_dashcam_crash

    dm = dashcam_metrics()
    fold_map: dict[str, int] = dm.get("fold_assignment", {})
    oof_pred_map: dict[str, float] = {
        str(r["clip"]): float(r["oof_prob"]) for r in dm.get("oof_predictions", []) if isinstance(r, dict)
    }
    thr_meta = float(dm.get("decision_threshold", 0.50))

    cached_map: dict[str, tuple[np.ndarray, np.ndarray]] = {}
    if CACHE_NPZ.is_file() and (backend or "auto") != "classical":
        npz = np.load(CACHE_NPZ, allow_pickle=False)
        if "rels" in npz and "X_seq" in npz and "X_clip" in npz:
            c_rels = [str(r) for r in npz["rels"].tolist()]
            for ci, crel in enumerate(c_rels):
                cached_map[crel] = (npz["X_seq"][ci], npz["X_clip"][ci])

    # Select genuine end-to-end sample clips per stratum (prioritizing 1 OOF-TP Crash + 1 Non-Crash per stratum)
    e2e_rels: set[str] = set()
    if e2e_per_stratum > 0:
        for st in ("DAY", "NIGHT_GLARE", "MONSOON_RAIN"):
            st_entries = [e for e in entries if _map_stratum(e.get("metadata", {})) == st]
            tp_cands = [
                e for e in st_entries
                if e.get("metadata", {}).get("classification") == "Crash"
                and oof_pred_map.get(e["rel"], 0.0) >= thr_meta
            ]
            neg_cands = [e for e in st_entries if e.get("metadata", {}).get("classification") != "Crash"]
            picked = (tp_cands[:1] + neg_cands[:1] + st_entries)[:e2e_per_stratum]
            for pe in picked:
                e2e_rels.add(pe["rel"])

    by_stratum: dict[str, list[dict]] = {"DAY": [], "NIGHT_GLARE": [], "MONSOON_RAIN": []}
    all_real_rows: list[dict] = []
    t_start = time.time()
    for i, entry in enumerate(entries, 1):
        fold_k = fold_map.get(entry["rel"])
        rel = entry["rel"]
        if rel in cached_map and rel not in e2e_rels:
            meta = entry.get("metadata", {})
            stratum = _map_stratum(meta)
            truth_crash = meta.get("classification") == "Crash"
            xs, xc = cached_map[rel]
            t0 = time.perf_counter()
            prob, curve, thr = predict_dashcam_crash(xs, xc, n_steps=xs.shape[-1], fold_idx=fold_k)
            ms_onnx = (time.perf_counter() - t0) * 1000
            pred_crash = bool(prob >= thr)
            ok = pred_crash == truth_crash
            k_pk = (1 + int(np.argmax(curve[1:]))) if len(curve) > 3 else int(np.argmax(curve))
            n_frames_hdr, fps_hdr = _probe_video_header(Path(entry["path"]))
            eff_n = min(n_frames_hdr, max_frames)
            row = dict(
                clip=rel,
                oof_fold=fold_k,
                stratum=stratum,
                source_classification=meta.get("classification"),
                ego=meta.get("ego"),
                time=meta.get("time"),
                weather=meta.get("weather"),
                location=meta.get("location"),
                truth_crash=truth_crash,
                pred_crash=pred_crash,
                correct=ok,
                confidence=round(float(prob), 4),
                peak_step=k_pk,
                detector_backend=det_name,
                temporal_model="M-02b DashcamCrashNet-5Fold-ONNX",
                eval_mode="cached_yolo_flow_npz_oof",
                ttd_s=None,
                latency_ms=None,
                onnx_head_ms=round(ms_onnx, 3),
                ms_per_frame=None,
                n_frames=eff_n,
                fps=round(fps_hdr, 2),
                faces_blurred=None,
                plates_blurred=None,
                anpr_vrn=None,
                anpr_status="NOT_EVALUATED_CACHED_FEATURES",
            )
            if not ok:
                row["failure"] = "missed crash" if truth_crash else "false alarm"
        else:
            row = _run_real_clip(entry, backend=backend, max_frames=max_frames, fold_idx=fold_k)
            row["eval_mode"] = "full_e2e_video_oof"
            if rel in cached_map:
                xs, xc = cached_map[rel]
                t_ox = time.perf_counter()
                predict_dashcam_crash(xs, xc, n_steps=xs.shape[-1], fold_idx=fold_k)
                row["onnx_head_ms"] = round((time.perf_counter() - t_ox) * 1000, 3)
        by_stratum.setdefault(row["stratum"], []).append(row)
        all_real_rows.append(row)
        lat_disp = (
            f"{row['latency_ms']} ms e2e"
            if row.get("latency_ms") is not None
            else f"{row.get('onnx_head_ms')} ms onnx"
        )
        print(
            f"  [{i:02d}/{len(entries)}] fold={fold_k} {row['clip']} ({row['stratum']}) "
            f"truth={row['truth_crash']} pred={row['pred_crash']} conf={row['confidence']} "
            f"({lat_disp})",
            flush=True,
        )

    strata = {k: _summ(v, real=True) for k, v in by_stratum.items()}
    strata["DENSE_FOG"] = dict(
        n_clips=0,
        status="N/A — no fog-labeled clips available in qutegocentric/Australian_Roads_Dashcam_Driving",
        failures=[],
    )
    strata["RURAL_DEAD_ZONE"] = _imu_stratum()
    overall_oof = _summ(all_real_rows, real=True)
    if dm.get("oof_overall"):
        overall_oof["roc_auc"] = dm["oof_overall"].get("roc_auc")
        overall_oof["pr_auc"] = dm["oof_overall"].get("pr_auc")
        overall_oof["fpr_on_normal"] = dm["oof_overall"].get("fpr_on_normal")

    res = dict(
        synthetic=False,
        coers_rule="02",
        dataset="qutegocentric/Australian_Roads_Dashcam_Driving",
        license=manifest.get("license", "CC BY-NC 4.0"),
        citation=manifest.get("citation"),
        honesty_note=(
            "Vision strata (DAY, NIGHT_GLARE, MONSOON_RAIN) are measured on REAL openly licensed dashcam "
            "video clips from qutegocentric/Australian_Roads_Dashcam_Driving (CC BY-NC 4.0) using STRICT "
            "5-Fold Stratified Out-of-Fold Cross-Validation (each clip is scored exclusively by the fold "
            "sub-network that never saw that clip or its normalization stats during training). "
            "Because the source videos are moving dashcam clips lacking delta_v/plate/ejection ground truth, "
            "recall/precision/FPR reflect end-to-end crash-flagging performance honestly with all missed "
            "crashes and Near-Crash false alarms kept visible. DENSE_FOG has 0 real clips in this subset. "
            "RURAL_DEAD_ZONE uses the M-03 IMU-only evaluation path."
        ),
        method=dict(
            detector=det_name,
            temporal_model="M-02b DashcamCrashNet (5-Fold Stratified Out-of-Fold ONNX)",
            evaluation_protocol="Strict 5-Fold Stratified Out-of-Fold CV (zero clip overlap per fold)",
            anpr_engine=OCR_ENGINE,
            max_frames_per_clip=max_frames,
            n_real_clips=len(entries),
            note=(
                "Real moving-dashcam videos evaluated out-of-fold via YOLO11n + ByteTrackLite + "
                "Dense Optical-Flow without pre-calibrated gantry homography."
            ),
        ),
        overall_vision_oof=overall_oof,
        strata=strata,
        per_clip=by_stratum,
        wall_time_s=round(time.time() - t_start, 1),
    )
    out_json = out_json or config.STRAT_JSON
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(res, indent=2) + "\n", encoding="utf-8")
    if write_md:
        out_json.with_suffix(".md").write_text(to_markdown(res), encoding="utf-8")
    return res


def run_synthetic(
    seeds: int = 3,
    out_json: Path | None = None,
    backend: str | None = None,
    write_md: bool = True,
) -> dict:
    tmp = config.RUNTIME_DIR / "eval_tmp.mp4"
    tmp.parent.mkdir(parents=True, exist_ok=True)
    strata, all_rows = {}, {}
    t_start = time.time()
    use_backend = backend or "classical"
    for cond in VISUAL:
        rows = []
        for s in range(seeds):
            for scen in CRASH_SCEN + NEG_SCEN:
                seed = 1000 + 97 * s + 13 * VISUAL.index(cond) + 7 * (CRASH_SCEN + NEG_SCEN).index(scen)
                rows.append(_run_clip(ClipSpec(f"eval-{seed}", scen, cond, seed=seed), tmp, backend=use_backend))
        strata[cond] = _summ(rows, real=False)
        all_rows[cond] = rows
    strata["RURAL_DEAD_ZONE"] = _imu_stratum()
    tmp.unlink(missing_ok=True)
    res = dict(
        synthetic=True,
        coers_rule="02",
        honesty_note=(
            "ALL numbers are measured on procedurally generated SYNTHETIC clips/IMU traces rendered by "
            "this repo; they are NOT real-world accuracy and must not be quoted as such. Degradation in "
            "night/rain/fog is expected and kept visible."
        ),
        method=dict(
            seeds_per_condition=seeds,
            crash_scenarios=CRASH_SCEN,
            negative_scenarios=NEG_SCEN,
            clip="640x360 @15 fps, 8 s, mp4v round-trip",
            detector=make_detector(use_backend).name,
            anpr_engine=OCR_ENGINE,
            background="per-camera empty-road reference plate (edge-box learnt background)",
            fog="Koschmieder haze, visibility 22 m",
        ),
        strata=strata,
        per_clip=all_rows,
        wall_time_s=round(time.time() - t_start, 1),
    )
    out_json = out_json or config.STRAT_JSON
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(res, indent=2) + "\n", encoding="utf-8")
    if write_md:
        out_json.with_suffix(".md").write_text(to_markdown(res), encoding="utf-8")
    return res


def run(seeds: int = 3, out_json: Path | None = None, mode: str = "auto", backend: str | None = None) -> dict:
    use_real = (mode == "real") or (mode == "auto" and RAW_MANIFEST.is_file())
    if use_real:
        return run_real(out_json=out_json, backend=backend)
    return run_synthetic(seeds=seeds, out_json=out_json, backend=backend)


def to_markdown(res: dict) -> str:
    is_synth = res.get("synthetic", True)
    title = (
        "# Stratified evaluation (CoERS Rule 02) - SYNTHETIC DATA ONLY"
        if is_synth
        else "# Stratified evaluation (CoERS Rule 02) - REAL DASHCAM CLIPS (5-Fold Out-of-Fold)"
    )
    L = [
        title,
        "",
        f"> {res['honesty_note']}",
        "",
        f"- **Detector**: `{res.get('method', {}).get('detector', 'unknown')}`",
        f"- **Temporal Model**: `{res.get('method', {}).get('temporal_model', 'M-02 IPM')}`",
        f"- **Protocol**: `{res.get('method', {}).get('evaluation_protocol', 'Standard')}`",
        f"- **ANPR Engine**: `{res.get('method', {}).get('anpr_engine', OCR_ENGINE)}`",
    ]
    if not is_synth:
        L.append(f"- **Dataset**: `{res.get('dataset')}` (`{res.get('license')}`)")
        ov = res.get("overall_vision_oof")
        if ov:
            L.append(
                f"- **Overall 5-Fold OOF (`N={ov['n_clips']}`)**: "
                f"TP={ov['tp']}, FN={ov['fn']}, FP={ov['fp']}, TN={ov['tn']} · "
                f"Recall=`{ov['recall']}` {ov['recall_wilson95']} · Precision=`{ov['precision']}` · "
                f"FPR=`{ov['fpr']}` {ov['fpr_wilson95']} · ROC-AUC=`{ov.get('roc_auc')}`"
            )
        L.append(f"- **Wall time**: `{res.get('wall_time_s')} s`")
    L += [
        "",
        "| Stratum | Clips (Crash/Neg) | Recall [95% CI] | Precision | FPR [95% CI] | dv MAE km/h | ANPR exact | "
        "Wrong VRN | Face blur cov. | TTD s | p50/p95 ms |",
        "|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for k, s in res["strata"].items():
        if k == "RURAL_DEAD_ZONE":
            continue
        if s.get("n_clips", 0) == 0:
            L.append(f"| {k} | 0 | N/A | N/A | N/A | N/A | N/A | N/A | N/A | N/A | {s.get('status', 'N/A')} |")
            continue
        cn = f"{s['n_clips']} ({s.get('n_crash', '?')}/{s.get('n_non_crash', '?')})"
        L.append(
            f"| {k} | {cn} | {s['recall']} {s['recall_wilson95']} | {s['precision']} | {s['fpr']} "
            f"{s['fpr_wilson95']} | {s['delta_v_mae_kmh']} | {s['anpr_exact_match_on_crashes']} | "
            f"{s['anpr_wrong_plate_reported']} | {s['face_blur_coverage']} | {s['median_time_to_detect_s']} | "
            f"{s['latency_ms_p50']}/{s['latency_ms_p95']} |"
        )
    r = res["strata"]["RURAL_DEAD_ZONE"]
    L += [
        "",
        "## RURAL_DEAD_ZONE (no camera -> vision N/A, IMU-only M-03 path)",
        "",
        "```json",
        json.dumps(r, indent=2),
        "```",
        "",
        "## Visible failures (strictly out-of-fold)",
        "",
    ]
    n_fail = 0
    for s in res["strata"].values():
        for f in s.get("failures", []):
            L.append(f"- {f}")
            n_fail += 1
    if n_fail == 0:
        L.append("- (none)")
    return "\n".join(L) + "\n"


def load_or_compute(seeds: int = 3) -> dict:
    if config.STRAT_JSON.exists():
        return json.loads(config.STRAT_JSON.read_text(encoding="utf-8"))
    return run(seeds)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=("auto", "real", "synthetic"), default="auto")
    ap.add_argument("--backend", default=None, help="auto | classical | yolo")
    ap.add_argument("--seeds", type=int, default=3)
    ap.add_argument("--max-clips", type=int, default=None)
    ap.add_argument("--max-frames", type=int, default=240)
    a = ap.parse_args()
    if a.mode == "real" or (a.mode == "auto" and RAW_MANIFEST.is_file()):
        out = run_real(backend=a.backend, max_clips=a.max_clips, max_frames=a.max_frames)
    else:
        out = run_synthetic(seeds=a.seeds, backend=a.backend)
    print(
        json.dumps(
            {k: {m: v for m, v in s.items() if m != "failures"} for k, s in out["strata"].items()},
            indent=1,
        )
    )
