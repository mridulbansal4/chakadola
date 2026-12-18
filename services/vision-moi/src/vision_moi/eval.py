"""CoERS Rule 02 stratified evaluation harness - SYNTHETIC data only, failures kept visible.

Strata: DAY, NIGHT_GLARE, MONSOON_RAIN, DENSE_FOG (Koschmieder haze, visibility < 25 m) run the full
vision pipeline on freshly rendered clips (several seeds x crash/non-crash scenarios, mp4 round-trip);
RURAL_DEAD_ZONE has no camera, so vision is N/A and the M-03 IMU-only path is evaluated instead.

CLI:  uv run python -m vision_moi.eval [--seeds 3]
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import numpy as np

from . import config
from .imu import P_CRASH_MIN, model_probs, physics_gate
from .imu_synth import CLASSES, dataset
from .pipeline import analyze
from .synth.render import ClipSpec, render, write_mp4
from .video_io import decode_bytes

VISUAL = ("DAY", "NIGHT_GLARE", "MONSOON_RAIN", "DENSE_FOG")
CRASH_SCEN = ("rear_end", "ejection", "rollover")
NEG_SCEN = ("pothole", "dense_traffic")


def wilson(k: int, n: int, z: float = 1.96) -> list[float]:
    if n == 0:
        return [0.0, 1.0]
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(float(max(0, c - h)), 3), round(float(min(1, c + h)), 3)]


def _run_clip(spec: ClipSpec, tmp: Path) -> dict:
    frames, truth = render(spec)
    write_mp4(frames, tmp, spec.fps)  # codec round-trip like the bundled clips
    dec, fps, _ = decode_bytes(tmp.read_bytes())
    t0 = time.perf_counter()
    r = analyze(dec, fps, clip_id=None, condition=spec.condition, plate=truth["bg_plate"], save=False)
    ms = (time.perf_counter() - t0) * 1000
    ok = r["is_crash"] == truth["is_crash"]
    row = dict(clip=f"{spec.condition}/{spec.scenario}/seed{spec.seed}", scenario=spec.scenario,
               truth_crash=truth["is_crash"], pred_crash=r["is_crash"], correct=ok,
               confidence=r["confidence"], latency_ms=round(ms, 1), ms_per_frame=round(ms / len(dec), 2),
               faces_truth=truth["n_faces"], faces_blurred=r["faces_blurred"])
    if truth["is_crash"]:
        row.update(dv_truth=truth["delta_v_kmh"], dv_pred=r["delta_v_kmh"],
                   anpr_truth=truth["offending_plate"], anpr_pred=r["offending_vrn_anpr"],
                   ttd_s=r["time_to_detect_s"], ejection_truth=truth["ejection"],
                   ejection_pred=r["rider_ejection_flag"],
                   rollover_truth=truth["rollover"], rollover_pred=r["rollover_flag"])
    if not ok:
        row["failure"] = "missed crash" if truth["is_crash"] else "false alarm"
    return row


def _summ(rows: list[dict]) -> dict:
    tp = sum(r["truth_crash"] and r["pred_crash"] for r in rows)
    fn = sum(r["truth_crash"] and not r["pred_crash"] for r in rows)
    fp = sum(not r["truth_crash"] and r["pred_crash"] for r in rows)
    tn = sum(not r["truth_crash"] and not r["pred_crash"] for r in rows)
    tps = [r for r in rows if r["truth_crash"] and r["pred_crash"]]
    crashes = [r for r in rows if r["truth_crash"]]
    lat = [r["latency_ms"] for r in rows]
    return dict(
        n_clips=len(rows), tp=tp, fn=fn, fp=fp, tn=tn,
        recall=round(tp / max(1, tp + fn), 3), recall_wilson95=wilson(tp, tp + fn),
        precision=round(tp / max(1, tp + fp), 3) if tp + fp else None,
        fpr=round(fp / max(1, fp + tn), 3), fpr_wilson95=wilson(fp, fp + tn),
        delta_v_mae_kmh=round(float(np.mean([abs(r["dv_pred"] - r["dv_truth"]) for r in tps])), 1) if tps else None,
        anpr_exact_match_on_crashes=round(float(np.mean([r["anpr_pred"] == r["anpr_truth"] for r in crashes])), 3)
        if crashes else None,
        anpr_wrong_plate_reported=sum(bool(r["anpr_pred"]) and r["anpr_pred"] != r["anpr_truth"] for r in crashes),
        face_blur_coverage=round(float(np.mean([min(r["faces_blurred"], r["faces_truth"]) / max(1, r["faces_truth"])
                                                for r in rows])), 3),
        median_time_to_detect_s=round(float(np.median([r["ttd_s"] for r in tps])), 2) if tps else None,
        latency_ms_p50=round(float(np.percentile(lat, 50)), 1), latency_ms_p95=round(float(np.percentile(lat, 95)), 1),
        failures=[r["clip"] + ": " + r["failure"] for r in rows if "failure" in r],
    )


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
    out = dict(vision="N/A - no camera; detection falls to M-03 phone IMU (+AIS-140/2G SMS, not evaluated here)",
               imu_only_crash_recall=round(float(pred[y == 0].mean()), 4),
               imu_only_crash_recall_wilson95=wilson(int(pred[y == 0].sum()), int((y == 0).sum())),
               model_latency_ms_mean=round(ms, 3), n_per_class=n_per_class, seed=44)
    for c in range(1, 4):
        k, n = int(pred[y == c].sum()), int((y == c).sum())
        out[f"false_crash_rate_{CLASSES[c]}"] = round(k / n, 4)
        out[f"false_crash_rate_{CLASSES[c]}_wilson95"] = wilson(k, n)
    return out


def run(seeds: int = 3, out_json: Path | None = None) -> dict:
    tmp = config.RUNTIME_DIR / "eval_tmp.mp4"
    tmp.parent.mkdir(parents=True, exist_ok=True)
    strata, all_rows = {}, {}
    t_start = time.time()
    for cond in VISUAL:
        rows = []
        for s in range(seeds):
            for scen in CRASH_SCEN + NEG_SCEN:
                seed = 1000 + 97 * s + 13 * VISUAL.index(cond) + 7 * (CRASH_SCEN + NEG_SCEN).index(scen)
                rows.append(_run_clip(ClipSpec(f"eval-{seed}", scen, cond, seed=seed), tmp))
        strata[cond] = _summ(rows)
        all_rows[cond] = rows
    strata["RURAL_DEAD_ZONE"] = _imu_stratum()
    tmp.unlink(missing_ok=True)
    res = dict(
        synthetic=True, coers_rule="02",
        honesty_note=("ALL numbers are measured on procedurally generated SYNTHETIC clips/IMU traces rendered by "
                      "this repo; they are NOT real-world accuracy and must not be quoted as such. Degradation in "
                      "night/rain/fog is expected and kept visible."),
        method=dict(seeds_per_condition=seeds, crash_scenarios=CRASH_SCEN, negative_scenarios=NEG_SCEN,
                    clip="640x360 @15 fps, 8 s, mp4v round-trip", detector="classical MOG2 (see detector.py)",
                    background="per-camera empty-road reference plate (edge-box learnt background)",
                    fog="Koschmieder haze, visibility 22 m"),
        strata=strata, per_clip=all_rows, wall_time_s=round(time.time() - t_start, 1),
    )
    out_json = out_json or config.STRAT_JSON
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(res, indent=2))
    out_json.with_suffix(".md").write_text(to_markdown(res))
    return res


def to_markdown(res: dict) -> str:
    L = ["# Stratified evaluation (CoERS Rule 02) - SYNTHETIC DATA ONLY", "", f"> {res['honesty_note']}", "",
         "| Stratum | Clips | Recall [95% CI] | Precision | FPR [95% CI] | dv MAE km/h | ANPR exact | "
         "Wrong VRN | Face blur cov. | TTD s | p50/p95 ms |", "|---|---|---|---|---|---|---|---|---|---|---|"]
    for k, s in res["strata"].items():
        if k == "RURAL_DEAD_ZONE":
            continue
        L.append(f"| {k} | {s['n_clips']} | {s['recall']} {s['recall_wilson95']} | {s['precision']} | {s['fpr']} "
                 f"{s['fpr_wilson95']} | {s['delta_v_mae_kmh']} | {s['anpr_exact_match_on_crashes']} | "
                 f"{s['anpr_wrong_plate_reported']} | {s['face_blur_coverage']} | {s['median_time_to_detect_s']} | "
                 f"{s['latency_ms_p50']}/{s['latency_ms_p95']} |")
    r = res["strata"]["RURAL_DEAD_ZONE"]
    L += ["", "## RURAL_DEAD_ZONE (no camera -> vision N/A, IMU-only M-03 path)", "", "```json",
          json.dumps(r, indent=2), "```", "", "## Visible failures", ""]
    for s in res["strata"].values():
        for f in s.get("failures", []):
            L.append(f"- {f}")
    return "\n".join(L) + "\n"


def load_or_compute(seeds: int = 3) -> dict:
    if config.STRAT_JSON.exists():
        return json.loads(config.STRAT_JSON.read_text())
    return run(seeds)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--seeds", type=int, default=3)
    a = ap.parse_args()
    out = run(a.seeds)
    print(json.dumps({k: {m: v for m, v in s.items() if m != "failures"} for k, s in out["strata"].items()},
                     indent=1))
