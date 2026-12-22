# Stratified evaluation (CoERS Rule 02) - REAL DASHCAM CLIPS (5-Fold Out-of-Fold)

> Vision strata (`DAY`, `NIGHT_GLARE`, `MONSOON_RAIN`) are measured on REAL openly licensed dashcam video clips from `qutegocentric/Australian_Roads_Dashcam_Driving` (`CC BY-NC 4.0`) using STRICT 5-Fold Stratified Out-of-Fold Cross-Validation (each clip is scored exclusively by the fold sub-network that never saw that clip or its normalization stats during training). Because the source videos are moving dashcam clips lacking `delta_v`/plate/ejection ground truth, recall/precision/FPR reflect end-to-end crash-flagging performance honestly with all missed crashes and Near-Crash false alarms kept visible. `DENSE_FOG` has `0` real clips in this subset. `RURAL_DEAD_ZONE` uses the `M-03` IMU-only evaluation path.

- **Detector**: `yolo11-onnx:yolo11n.onnx`
- **Temporal Model**: `M-02b DashcamCrashNet (5-Fold Stratified Out-of-Fold ONNX)`
- **Protocol**: `Strict 5-Fold Stratified Out-of-Fold CV (zero clip overlap per fold)`
- **ANPR Engine**: `rapidocr-onnxruntime (PP-OCRv4 ONNX) + Indian RTO FSM`
- **Dataset**: `qutegocentric/Australian_Roads_Dashcam_Driving` (`CC BY-NC 4.0`)
- **Overall 5-Fold OOF (`N=58`)**: `TP=8, FN=9, FP=5, TN=36` · Recall=`0.471` `[0.262, 0.690]` · Precision=`0.615` · FPR=`0.122` `[0.053, 0.255]` · ROC-AUC=`0.6671` · PR-AUC=`0.574` · E2E 4-thread CPU `p50/p95 = 9887.2 / 21360.0 ms` · ONNX head `p50 = 5.559 ms`
- **Wall time**: `117.4 s`

| Stratum | Clips (Crash/Neg) | Recall [95% CI] | Precision | FPR [95% CI] | dv MAE km/h | ANPR exact | Wrong VRN | Face blur cov. | TTD s | E2E CPU p50/p95 ms (ONNX head p50 ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| DAY | 32 (12/20) | 0.500 [0.254, 0.746] | 0.545 | 0.250 [0.112, 0.469] | None | None | None | None | 0.47 | 9271.1 / 9867.2 (5.806) |
| NIGHT_GLARE | 21 (3/18) | 0.333 [0.061, 0.792] | 1.000 | 0.000 [0.000, 0.176] | None | None | None | None | 0.60 | 16653.0 / 23913.5 (5.357) |
| MONSOON_RAIN | 5 (2/3) | 0.500 [0.095, 0.905] | 1.000 | 0.000 [0.000, 0.562] | None | None | None | None | 0.73 | 10560.2 / 11207.5 (6.477) |
| DENSE_FOG | 0 | N/A | N/A | N/A | N/A | N/A | N/A | N/A | N/A | N/A - no fog-labeled clips available in qutegocentric/Australian_Roads_Dashcam_Driving |

## RURAL_DEAD_ZONE (no camera -> vision N/A, IMU-only M-03 path)

```json
{
  "vision": "N/A - no camera; detection falls to M-03 phone IMU (+AIS-140/2G SMS, not evaluated here)",
  "imu_only_crash_recall": 0.9833,
  "imu_only_crash_recall_wilson95": [
    0.962,
    0.993
  ],
  "model_latency_ms_mean": 4.221,
  "n_per_class": 300,
  "seed": 44,
  "false_crash_rate_POTHOLE_OR_SPEEDBUMP": 0.0,
  "false_crash_rate_POTHOLE_OR_SPEEDBUMP_wilson95": [
    0.0,
    0.013
  ],
  "false_crash_rate_PHONE_DROP": 0.0,
  "false_crash_rate_PHONE_DROP_wilson95": [
    0.0,
    0.013
  ],
  "false_crash_rate_NORMAL": 0.0,
  "false_crash_rate_NORMAL_wilson95": [
    0.0,
    0.013
  ]
}
```

## Visible failures (strictly out-of-fold)

- Crash/20260106_tUVzDyp65K4_001.mp4: missed crash
- Crash/20260106_tUVzDyp65K4_002.mp4: missed crash
- Normal/20260106_tUVzDyp65K4_004.mp4: false alarm
- Near Crash/20260106_tUVzDyp65K4_007.mp4: false alarm
- Crash/20260106_tUVzDyp65K4_009.mp4: missed crash
- Near Crash/20260106_tUVzDyp65K4_015.mp4: false alarm
- Crash/20260106_tUVzDyp65K4_032.mp4: missed crash
- Crash/20260106_tUVzDyp65K4_051.mp4: missed crash
- Crash/20260106_tUVzDyp65K4_052.mp4: missed crash
- Crash/20260106_tUVzDyp65K4_099.mp4: missed crash
- Crash/20260113_Zyo1DICmicY_009.mp4: missed crash
- Normal/20260113_Zyo1DICmicY_027.mp4: false alarm
- Crash/20260113_Zyo1DICmicY_059.mp4: missed crash
- Normal/20260113_Zyo1DICmicY_074.mp4: false alarm
