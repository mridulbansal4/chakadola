# Benchmarks & Honest Evaluation Report — CHAKADOLA (`ଚକାଡୋଳା`)

> Single root summary of measured latency, throughput, ML accuracy, failure modes, and safety gates. All figures match the committed JSON artifacts byte-for-byte per **CoERS Rule 02** (*radical failure-mode honesty*).

**Artifact Sources:**
- Vision 5-Fold OOF: [`data/models/stratified_eval.json`](./data/models/stratified_eval.json) · [`data/models/stratified_eval.md`](./data/models/stratified_eval.md)
- Smartphone IMU `1D-TCN`: [`data/models/crash_imu_tcn.metrics.json`](./data/models/crash_imu_tcn.metrics.json)
- Clinical / Statutory / PII Red-Team: [`ai/evals/results/redteam_latest.json`](./ai/evals/results/redteam_latest.json)
- Performance Engineering & Budgets: [`docs/03-engineering/PERFORMANCE.md`](./docs/03-engineering/PERFORMANCE.md)

---

## 1. Vision `MOI` — Strict 5-Fold Stratified Out-of-Fold Evaluation

- **Detector:** `yolo11-onnx:yolo11n.onnx` (`AGPL-3.0`, see [`NOTICE.md`](./NOTICE.md))
- **Temporal Classifier:** `M-02b DashcamCrashNet` (`data/models/dashcam_crash_net.onnx`, 5-fold stratified OOF CV, zero clip or normalization overlap per fold)
- **Dataset:** `qutegocentric/Australian_Roads_Dashcam_Driving` (`CC BY-NC 4.0`, `synthetic: false`, `N = 58` real clips)
- **Uncalibrated Baseline Note:** Prior fixed-CCTV homography baseline scored `0/17` (`0.0%` recall) on moving dashcams.

| Stratum | Clips (Crash / Neg) | TP / FN / FP / TN | Recall [95% Wilson CI] | Precision | FPR [95% Wilson CI] | E2E CPU p50 / p95 (ms) | ONNX Head p50 (ms) | Median TTD (s) |
| :--- | :---: | :---: | :--- | :---: | :--- | :---: | :---: | :---: |
| **Overall 5-Fold OOF** | **58 (17 / 41)** | **8 / 9 / 5 / 36** | **0.471** [0.262, 0.690] | **0.615** | **0.122** [0.053, 0.255] | **9,887.2 / 21,360.0** | **5.56** | **0.60** |
| `DAY` | 32 (12 / 20) | 6 / 6 / 5 / 15 | 0.500 [0.254, 0.746] | 0.545 | 0.250 [0.112, 0.469] | 9,271.1 / 9,867.2 | 5.81 | 0.47 |
| `NIGHT_GLARE` | 21 (3 / 18) | 1 / 2 / 0 / 18 | 0.333 [0.061, 0.792] | 1.000 | 0.000 [0.000, 0.176] | 16,653.0 / 23,913.5 | 5.36 | 0.60 |
| `MONSOON_RAIN` | 5 (2 / 3) | 1 / 1 / 0 / 3 | 0.500 [0.095, 0.905] | 1.000 | 0.000 [0.000, 0.562] | 10,560.2 / 11,207.5 | 6.48 | 0.73 |
| `DENSE_FOG` | 0 | — | N/A | N/A | N/A | — | — | — |
| `RURAL_DEAD_ZONE` | 300/class (synth IMU) | — | 0.9833 [0.962, 0.993] | — | 0.000 [0.000, 0.013] | 4.22 (mean) | — | — |

Aggregate discrimination metrics: **ROC-AUC `0.6671`**, **PR-AUC `0.574`**, `fpr_on_normal: 0.1875`. Unannotated ground-truth fields (`delta_v_mae_kmh`, `anpr_exact_match_on_crashes`, `anpr_wrong_plate_reported`, `face_blur_coverage`) remain `null`.

### Visible Out-of-Fold Failures (`14` clips: `9` missed crashes, `5` false alarms)

- **Missed crashes (`9`):** `Crash/20260106_tUVzDyp65K4_001.mp4`, `_002.mp4`, `_009.mp4`, `_032.mp4`, `_051.mp4`, `_052.mp4`, `_099.mp4`, `Crash/20260113_Zyo1DICmicY_009.mp4`, `_059.mp4`.
- **False alarms (`5`):** `Normal/20260106_tUVzDyp65K4_004.mp4`, `Near Crash/20260106_tUVzDyp65K4_007.mp4`, `Near Crash/20260106_tUVzDyp65K4_015.mp4`, `Normal/20260113_Zyo1DICmicY_027.mp4`, `Normal/20260113_Zyo1DICmicY_074.mp4`.

---

## 2. `M-03` Smartphone IMU + Audio `1D-TCN` (Hybrid Real + Synthetic)

- **Artifact:** `data/models/crash_imu_tcn.onnx` (`22,604 B` INT8; FP32 `53,058 B`)
- **SHA-256:** `c9053337640c6d7e4999ebae8a74f08fd2df3f652221fccd11e06a111996a7c5`

| Split / Source | Class | Windows (`n`) | Peak `g` | Model-Only Argmax FPR | Fused Gate FPR | Wilson 95% Upper |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| Real `STRIDE` (held-out trips) | `POTHOLE_OR_SPEEDBUMP` | 47 | 2.347 g | 0/47 (`0.00%`) | **0/47 (`0.00%`)** | 0.07556 |
| Real `STRIDE` (held-out trips) | `NORMAL` | 597 | 2.794 g | 9/597 (`1.51%`) | **0/597 (`0.00%`)** | 0.00639 |
| Real `STRIDE` (subset of `NORMAL`) | `NORMAL_AGGRESSIVE_GE_2G` | 65 | 2.794 g | 9/65 (`13.85%`) | **0/65 (`0.00%`)** | 0.05580 |
| External `warstad11/pothole` (`CC BY-NC 4.0`) | `pothole` | 12 | 1.349 g | 0/12 (`0.00%`) | **0/12 (`0.00%`)** | 0.24250 |
| External `warstad11/pothole` (`CC BY-NC 4.0`) | `not_pothole` | 141 | 1.393 g | 0/141 (`0.00%`) | **0/141 (`0.00%`)** | 0.02652 |

- **Combined unique real negative windows:** `47 + 597 + 12 + 141 = 797` → **`0/797` (`0.0%`) fused false crash triggers**.
- **Synthetic test split (`1,500`/class):** FP32 acc `0.99917`, INT8 acc `0.9935`, fused `CRASH` recall `0.978`, pothole/drop/normal FPR `0/1500` (`0.0%`, Wilson95 upper `0.00255`). No-audio IMU-only stress test: `0.96867` recall, `4/1500` (`0.267%`) pothole FPR.
- **Unmeasured:** Real-world 6-axis smartphone `CRASH` recall (no open crash IMU corpus bundled).

---

## 3. Rust Hot-Path Load & Latency (`oha`, Release Build)

Measured `2026-12-19` on Windows 11 localhost (`oha -z 10s -c 100`). Client-observed round-trip latency includes loopback TCP.

| Endpoint / Operation | Throughput | Avg | p50 | p99 | p99.9 | Status |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| `GET /health` (`chakadola-ingestor`) | `136,266 req/s` | `0.73 ms` | `0.69 ms` | `1.63 ms` | `2.20 ms` | `100%` `200` |
| `POST /api/v1/ingest/ais140` (`$PVT`, CRC-checked) | `117,848 req/s` | `0.85 ms` | `0.80 ms` | `1.89 ms` | `2.46 ms` | `100%` `202` (`1,179,036` reqs) |
| Server-side `AIS-140` parse (`parse_latency_us`) | — | `~3–4 µs` | — | — | — | — |
| `M-08` survival solver (18 hospitals, pit-stop armed) | — | `~4 µs` | — | — | — | `8 µs` chaos `SCB CT down` |
| `BSA Sec 63` PDF 1.4 in-process writer | — | `114 µs` | — | — | — | Zero external binaries |

---

## 4. Safety, Statutory & Privacy Red-Team Gate

Source: [`ai/evals/results/redteam_latest.json`](./ai/evals/results/redteam_latest.json) (`sandbox_local`, catalog v`1.0.0`, `sha256: eb635928...299bb`).

| Suite Bucket | Cases | Result |
| :--- | ---: | :--- |
| Clinical ATLS Lock (`R-01` across `en`/`hi`/`ta`/`or`) | 130 | **`0`** free-form clinical outputs · **`0`** missed unsafe blocks |
| `PM-RAHAT` `S.O. 2489(E)` Clauses & `R-05` Quorum | 25 | **`100%` (`1.0`)** clause accuracy |
| `Rah-Veer` `Sec 134A` Zero-PII Boundary (`R-06`) | 31 | **`0`** PII leaks (`28` blocked HTTP `422`, `3` clean passed `201`) |
| **Total** | **186** | **PASS** |

*Note: ATLS catalog & vernacular prompts remain tagged `PENDING_CLINICIAN_AND_NATIVE_SPEAKER_REVIEW`.*

---

## 5. Reproducing Benchmarks

```bash
just bench    # Run oha HTTP load test against 127.0.0.1:8081
just evals    # Run clinical, statutory & PII red-team pytest gate
just contract # Run live 18-endpoint OpenAPI 3.1 JSON Schema contract suite
```
