# Stratified evaluation (CoERS Rule 02) - SYNTHETIC DATA ONLY

> ALL numbers are measured on procedurally generated SYNTHETIC clips/IMU traces rendered by this repo; they are NOT real-world accuracy and must not be quoted as such. Degradation in night/rain/fog is expected and kept visible.

| Stratum | Clips | Recall [95% CI] | Precision | FPR [95% CI] | dv MAE km/h | ANPR exact | Wrong VRN | Face blur cov. | TTD s | p50/p95 ms |
|---|---|---|---|---|---|---|---|---|---|---|
| DAY | 15 | 0.889 [0.565, 0.98] | 1.0 | 0.0 [0.0, 0.39] | 2.0 | 0.778 | 0 | 1.0 | 1.17 | 1128.1/1731.2 |
| NIGHT_GLARE | 15 | 0.667 [0.354, 0.879] | 1.0 | 0.0 [0.0, 0.39] | 15.3 | 0.0 | 0 | 0.933 | 1.3 | 1110.7/1693.0 |
| MONSOON_RAIN | 15 | 0.667 [0.354, 0.879] | 1.0 | 0.0 [0.0, 0.39] | 12.1 | 0.0 | 0 | 1.0 | 1.54 | 1204.8/1624.8 |
| DENSE_FOG | 15 | 0.556 [0.267, 0.811] | 1.0 | 0.0 [0.0, 0.39] | 12.8 | 0.0 | 0 | 1.0 | 1.07 | 858.9/1002.5 |

## RURAL_DEAD_ZONE (no camera -> vision N/A, IMU-only M-03 path)

```json
{
  "vision": "N/A - no camera; detection falls to M-03 phone IMU (+AIS-140/2G SMS, not evaluated here)",
  "imu_only_crash_recall": 0.9833,
  "imu_only_crash_recall_wilson95": [
    0.962,
    0.993
  ],
  "model_latency_ms_mean": 0.877,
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

## Visible failures

- DAY/rollover/seed1014: missed crash
- NIGHT_GLARE/rear_end/seed1013: missed crash
- NIGHT_GLARE/ejection/seed1117: missed crash
- NIGHT_GLARE/ejection/seed1214: missed crash
- MONSOON_RAIN/rollover/seed1040: missed crash
- MONSOON_RAIN/rollover/seed1137: missed crash
- MONSOON_RAIN/rollover/seed1234: missed crash
- DENSE_FOG/ejection/seed1046: missed crash
- DENSE_FOG/rollover/seed1053: missed crash
- DENSE_FOG/rollover/seed1150: missed crash
- DENSE_FOG/rollover/seed1247: missed crash
