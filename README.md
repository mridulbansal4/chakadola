<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./packages/design-tokens/brand/chakadola-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./packages/design-tokens/brand/chakadola-logo-light.svg" />
    <img alt="CHAKADOLA (ଚକାଡୋଳା) — Lord Jagannath's Unblinking Eye · Odisha Golden-Hour Trauma OS" src="./packages/design-tokens/brand/chakadola-logo-adaptive.svg" width="100%" />
  </picture>
</p>

# CHAKADOLA (`ଚକାଡୋଳା`)
> **The Eyelid-Less, All-Seeing Golden-Hour Trauma Orchestration, Capacitated `CoERS TPL` Routing & `<5-Min` `PM-RAHAT` Cashless Pre-Authorization OS for Indian Roads**
> **Competition:** [IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027](https://coers.iitm.ac.in/road-safety-hackathon-2027/) (Unstop `#1849206`) · **Theme 03:** *Emergency Care that Saves Crash Victims* · **Finale Venue:** PanIIT Odisha Summit 2027, Mayfair Sanctuary, Bhubaneswar (9 January 2027)

[![Rust 1.88+](https://img.shields.io/badge/Rust-1.88%2B_Axum_Tokio-000000?logo=rust)](./docs/03-engineering/TECH_STACK.md)
[![Google ADK 2.17.1](https://img.shields.io/badge/Google_ADK-2.17.1_Gemini_2.5_Flash-4285F4?logo=googlecloud)](./docs/04-ai/MODELS.md)
[![LangGraph 1.3.4](https://img.shields.io/badge/LangGraph-1.3.4_Deterministic_ATLS-1C3C3C)](./docs/04-ai/PROMPTS.md)
[![Next.js 15.5](https://img.shields.io/badge/Next.js-15.5_Sarvam_x_Gemini_UI-4250D5?logo=nextdotjs)](./DESIGN.md)
[![GCP Mumbai](https://img.shields.io/badge/GCP-asia--south1_Mumbai-0F9D58?logo=googlecloud)](./docs/05-ops/INFRASTRUCTURE.md)
[![OpenAPI 3.1](https://img.shields.io/badge/OpenAPI-3.1.0_47_Paths_%2818_Core%29-6BA539)](./api/openapi.yaml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)

> *In Odia tradition, **Chakadola (`ଚକାଡୋଳା`)** is Mahaprabhu Shree Jagannath—whose round, eyelid-less eyes never blink and never sleep so no fallen soul on the Grand Road goes unseen. CHAKADOLA brings that exact unblinking vigilance to India's highways during Minutes `0` to `60` after a crash.*

---

## 1. Theme and Problem Definition (CoERS README Section 01)

- **Selected Theme:** **Theme 03 — Emergency Care that Saves Crash Victims**
- **Exact Problem:** India's road crash severity climbed from `21.6` (2005) to **`36.3` deaths per 100 accidents in 2024** (`1,77,175` deaths) and **`36.7` in 2025** (`1,84,769` deaths = **506 deaths/day**; **`50.7` deaths per 100 crashes in host-state Odisha**). Victims die post-crash because **three disconnected systems fail silently during the Golden Hour**:
  1. **Double-Transfer Mortality:** `108` ambulances route by shortest Euclidean distance even though **only `1.9%` of highway receiving hospitals have full trauma readiness**, dropping severe TBI (`GCS ≤ 8`) and hemorrhagic-shock victims at nearest clinics lacking a working CT scanner, neurosurgeon, or `O-Negative` blood—causing fatal secondary transfers.
  2. **The `19.3%` National `PM-RAHAT` Cashless Police-Timeout Cliff:** Under MoRTH's Feb 2026 `PM-RAHAT` scheme (`Section 162 MV Act`, `Gazette S.O. 2489(E)`), `₹1.5 Lakh` surgical packages on NHA `TMS 2.0` stay locked until local police verify the crash on `eDAR` within **24h/48h**—causing **`4,332` of the first `22,481` victims (`19.3%`: `3,674` police verification timeouts + `658` rejections; Lok Sabha `AU3077`, July 2026, and a DGP-escalated crisis in Odisha in Oct 2026)** to lose cashless care!
  3. **Platinum-10 Bystander Fear & Dead-Zone Silence:** `~50%` of crash deaths occur in the first 10–15 minutes, yet **Clause 7.1 of the ₹25,000 `Rah-Veer` Good Samaritan Scheme** forces bystanders to disclose their full name, phone, and home address to local police (`33%` refuse out of fear of police harassment), while nighttime rural 2W ditch crashes in zero-4G zones go undiscovered.

---

## 2. Solution Overview & Who Uses It (CoERS README Section 02)

**CHAKADOLA** is **NOT** a passive crash-analytics dashboard (IIT Madras CoERS already deployed `Sanjaya` and Odisha's `RATH`). It is the **active, sub-second cyber-physical nervous system** connecting existing roadside cameras/sensors directly into CoERS's and India's Digital Public Infrastructure (`eDAR`, `CoERS TPL`, `VEERA`, `NHA TMS 2.0`, `ABDM HFR`, `e-RaktKosh UHI`, `112/108`, and Odisha's `30,000` trained `Rakshaks`):

| Actor | Surface | What CHAKADOLA Does for Them |
| :--- | :--- | :--- |
| **Roadside *Rakshaks* & Bystanders (`P-01`)** | Zero-Install Offline PWA (`:3001`) / `112` Voice | Mobilizes 3 nearest `Rakshaks` (`≤1.5 km`) in `<15s`, coaches hemorrhage/airway control via **0%-hallucination Odia/Tamil/Hindi ATLS voice prompts**, and mints an **`Ed25519` Zero-PII `Rah-Veer` token** (unlocking `₹25,000` PFMS DBT without giving phone/address to police!). |
| **`108 EMAS` Pilots & EMTs (`P-02`)** | Night-Command Cab Console (`#0B0D12`) | Replaces Euclidean clinic guessing with **`<4 ms` Capacitated `CoERS TPL` + `e-RaktKosh` Survival-Maximizing Routing** (including an **8-Min Airway Stabilize-and-Roll CHC Pit-Stop** rule) + `300m` `ATCS` green-corridor preemption. |
| **Hospital ER CMOs & Billing Desks (`P-03`)** | Unified ER Trauma Desk (`:3000`) | Delivers a 15-min-ahead kinematic Mechanism-of-Injury (`MOI`) pre-alert, soft-locks CT/OT + `O-Neg` blood, and maintains live `TPL` state via a **1-tap 8-hour shift heartbeat**. |
| **Jurisdictional Police SHOs (`P-04`)** | 90-Second `eDAR` Verification Drawer | Auto-packages multi-sensor cryptographic crash proof + `VAHAN` MVAF insurance bucket so the SHO approves the **`eDAR Victim ID` in `<5 minutes` with 1 tap**—eliminating the `19.3%` `PM-RAHAT` ₹1.5L timeout! |

---

## 3. How It Works — End-to-End Architecture (CoERS README Section 03)

```mermaid
flowchart LR
    subgraph SENSE["1. Multi-Modal Trigger & Edge Privacy"]
        CCTV["Roadside RTSP / Dashcam<br/>YOLO11n ONNX + M-02b Optical Flow<br/>In-RAM DPDP Face/Plate Blur"]
        AIS["Commercial AIS-140<br/>$EPB Alert 10/19 TCP & 2G SMS"]
        PWA["Rakshak / Victim Offline PWA<br/>22.6 KB INT8 1D-TCN + 160B CHK1 SMS"]
    end

    subgraph RUST["2. Rust Hot-Path Crates (Rustyard <5ms)"]
        ING["chakadola-ingestor (:8081)<br/>Axum AIS-140 + SSE Bus (<1.8ms)"]
        RTR["chakadola-router (:8082)<br/>TPL + e-RaktKosh Survival Solver<br/>+ 8-Min Airway Pit-Stop (<4ms)"]
        CRP["chakadola-crypto (:8082)<br/>RFC 6962 Merkle + BSA Sec 63 PDF<br/>+ Ed25519 Zero-PII Rah-Veer"]
    end

    subgraph AI["3. Google ADK 2.17.1 + LangGraph 1.3.4 (:8080)"]
        ADK["Google ADK + Gemini 2.5 Flash<br/>Scene MOI Verifier & ER Copilot"]
        LGF["LangGraph Deterministic FSMs<br/>ATLS 4-Step Triage (0% Hallucination)<br/>& PM-RAHAT S.O. 2489(E) Clock"]
        VOC["3-Tier Indic Voice (or/ta/hi/en)<br/><18ms 64-WAV Bank + Sarvam + Bhashini"]
    end

    subgraph DPI["4. National & Odisha DPI Actuation"]
        TPL["CoERS TPL + ABDM HFR<br/>+ e-RaktKosh UHI (nic2008:86906)"]
        RAHAT["CoERS eDAR <-> NHA TMS 2.0<br/>₹1.5L PM-RAHAT Pre-Auth (<5m)"]
        CAD["112 ERSS + 108 EMAS + VEERA<br/>+ Sanjaya / Odisha RATH GeoJSON"]
    end

    CCTV & AIS & PWA --> ING
    ING --> ADK & LGF
    LGF <--> VOC
    ADK & LGF --> RTR
    RTR <--> TPL
    LGF & ING --> CRP
    CRP --> RAHAT
    RTR --> CAD
```

Full architectural specifications: [`ARCHITECTURE.md`](./docs/03-engineering/ARCHITECTURE.md) · [`TECH_STACK.md`](./docs/03-engineering/TECH_STACK.md) · [`DATA_MODEL.md`](./docs/03-engineering/DATA_MODEL.md) · [`API_SPEC.md`](./docs/03-engineering/API_SPEC.md) · [`api/openapi.yaml`](./api/openapi.yaml).

---

## 4. Setup and Run (CoERS README Section 04)

One command, zero API keys (`DPI_ADAPTER_MODE=sandbox_local`, **CoERS Rule 03**). Needs Docker only:

```bash
docker compose up --build -d       # PostGIS + ingestor + router + vision + orchestrator + web + PWA
python scripts/wait_for_stack.py   # waits until every service is healthy
```

If port 5432 is already used by a local PostgreSQL, publish PostGIS elsewhere: `POSTGIS_HOST_PORT=55432 docker compose up --build -d`.

| Surface | URL |
| :--- | :--- |
| Antigravity Platform Overview, 3D Architecture & Odisha 8-Authority DPI Inspector | `http://localhost:3000` (`/` — interactive 3D optical/corridor/Kavach-Tag stage, sacred meaning & Rule 02 training slider) |
| Live NH-16 Command Console, ER (`/er`), SHO (`/sho`), Audit (`/audit`), Bystander (`/bystander`), Simulator (`/simulator`) & Benchmarks (`/benchmarks`) | `http://localhost:3000/console` (press **`⌘J` / `Ctrl+J`** anywhere for the 1-click **Judge Verify** rubric modal) |
| Vision & ML Lab (YOLO11n + flow + DPDP blur, 1-click `.mp4` upload self-test, 1D-TCN oscilloscope, `M-09`/`M-10`, 4-language ATLS WAV audition) | `http://localhost:3000/vision` |
| Offline Rakshak PWA (works in airplane mode after one load) | `http://localhost:3001` (`?fast=1` shortens the 15 s cancel countdown for demos) |
| Gateway + OpenAPI docs | `http://localhost:8080/health` · `http://localhost:8080/docs` |
| Rust ingestor / router (loopback-bound) | `http://127.0.0.1:8081/health` · `http://127.0.0.1:8082/health` (AIS-140 raw TCP on `127.0.0.1:9140`) |
| Vision service (loopback-bound) | `http://127.0.0.1:8083/health` |

Developer gates (need Rust stable, Python 3.12 + `uv`, Node 24 + `pnpm`, `just`):

```bash
just rust        # cargo fmt --check, clippy -D warnings, cargo test
just py          # ruff + pytest for agent-orchestrator and vision-moi
just web         # typecheck + tests + build for web console and PWA
just contract    # live 18-endpoint OpenAPI contract suite (stack must be running)
just evals       # clinical / statutory / PII red-team gate
just bench       # oha load test of the ingestor
pnpm --filter @chakadola/web test:a11y            # axe WCAG 2.2 AA (stack running)
pnpm --filter @chakadola/rakshak-pwa test:e2e     # offline service-worker E2E
just package-submission                           # Unstop #1849206 bundle + PDFs + SHA256SUMS in dist-submission/
just verify-submission                            # Verify zip exclusions, %PDF-1.4 headers & checksums
```

`DPI_ADAPTER_MODE=hybrid_live_ai` enables Vertex AI (`asia-south1`), Sarvam and Bhashini when their credentials are set in
`.env`; any live failure falls back to the deterministic sandbox and is reported in `/health`.

---

## 5. Datasets, Video Clips & Optional Hardware BOM (CoERS README Section 05)

All datasets are public, open-access, and legally credited per **CoERS Rule 01 & FAQ #15** (full manifest in [`DATASETS_AND_CLIPS_MANIFEST.md`](./docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md) and root [`NOTICE.md`](./NOTICE.md)):

> **Status in this build (Rule 01/02 honesty):** Three real open-access sources are now **actually downloaded, verified, and wired** into this build (raw multi-GB archives stay in gitignored `ai/datasets/`):
> 1. **Real road-video clips** — `qutegocentric/Australian_Roads_Dashcam_Driving` (`CC BY-NC 4.0`, 58 clips evaluated; 6 transcoded demo `.mp4` clips in `data/demo_clips/`, **3.40 MB** across `.mp4`s / **5.14 MB** incl. background plates & manifest, `synthetic: false`).
> 2. **Real smartphone IMU road-anomaly traces** — **STRIDE** (`DOI: 10.6084/m9.figshare.25460755.v4`, 93.7 MB, Figshare API license field null) for `M-03` hybrid training & held-out trip evaluation, plus **`warstad11/pothole`** (`CC BY-NC 4.0`, 24.2 MB) as an external benchmark only (**`0/797` unique real negative windows** falsely flagged as crashes). `CRASH` and `PHONE_DROP` classes remain physics-synthetic (`vision_moi/imu_synth.py`).
> 3. **Offline 4-language ATLS voice bank** — **64/64 WAV files** (`en`/`hi`/`ta` via `edge-tts`, `or` via `facebook/mms-tts-ory`, `CC-BY-NC-4.0`, **4.89 MB** WAVs / **4.92 MB** incl. `manifest.json` in `data/audio_bank/`).
>
> The larger Indian/CCTV tables below (`CADP`, `CCD`, `UVH-26`, `IDD`, `MIVIA`, `MIMIC-IV-ED`) remain *intended* future sources (not bundled here). Hospital names are real public institutions but `hfr_id`s are demo surrogates, and no OSRM graph is bundled (a documented ETA model is used).

| Asset / Dataset | License & Source | Role in CHAKADOLA |
| :--- | :--- | :--- |
| **`CADP` (1,416 CCTV Crash Videos, 205 Spatio-Temporal Annotations)** | Academic Research — [Shah et al., IEEE AVSS](https://ankitshah009.github.io/accident-forecasting-traffic-camera/) | Primary fixed-CCTV crash `MOI` kinematics & Time-to-Detect benchmark. |
| **`CarCrashDataset` (1,500 Crash + 3,000 Normal Clips)** | **MIT License** — [`Cogito2012/CarCrashDataset`](https://github.com/Cogito2012/CarCrashDataset) | Stratified Day / Night / Rain evaluation for **CoERS Rule 02**. |
| **`UVH-26` (26,646 Indian 1080p CCTV Frames, 1.8M Boxes)** | CC-BY-4.0 — [AIM @ IISc Hugging Face](https://huggingface.co/datasets/iisc-aim/UVH-26) | 14-class Indian mixed-traffic vehicle (`2W`, `3W`, `Truck`, `Bus`) detector weights. |
| **`MIVIA Road Audio Events` (32 kHz Crash & Skid WAVs)** | Academic — [Univ. of Salerno MIVIA](https://mivia.unisa.it/datasets/audio-analysis/mivia-road-audio-events-data-set/) | Acoustic impact + tire-skid spectrogram confirmation gate. |
| **`STRIDE` South-Asian IMU + `warstad11/pothole`** | Open Research / CC BY-NC 4.0 — [Figshare `25460755.v4`](https://doi.org/10.6084/m9.figshare.25460755.v4) | Negative-mining `1D-TCN` (`22.6 KB` INT8 ONNX) to `0.0%` (`0/47`) held-out pothole FPR. |
| **`PhysioNet MIMIC-IV-ED Demo v2.2`** | Open Access (ODC-By) — [PhysioNet](https://physionet.org/content/mimic-iv-ed-demo/2.2/ed/) | Calibrating Shock-Index & trauma acuity routing weights (`M-05`). |
| **Geofabrik Odisha `OSM` + 18 NH-16 `HFR` Hospitals** | ODbL — OpenStreetMap / Public Hospital Directory | `96 km` seeded NH-16 Balugaon–Tangi–Khordha–Bhubaneswar–SCB Cuttack corridor. |
| **Optional `Kavach-Tag` (`₹690`) & `Rakshak-Box` (`₹1,450`) Hardware** | Open Hardware CERN-OHL-P — [`HARDWARE.md`](./docs/03-engineering/HARDWARE.md) · [`hardware/kavach-tag/`](./hardware/kavach-tag/) | Verified Dec 2026 Indian BOM (`ESP32-C3 + LSM6DS3TR-C + INMP441 + A7670C 4G/2G + SX1262 865MHz LoRa + LiFePO4`), PlatformIO C++ firmware & KiCad netlist. |

---

## 6. Measured Results & Honest Failure-Mode Envelope (CoERS Rule 02 Mandatory Disclosure)

> **Read this first.** Every number below matches [`data/models/stratified_eval.json`](./data/models/stratified_eval.json) and [`data/models/crash_imu_tcn.metrics.json`](./data/models/crash_imu_tcn.metrics.json) byte-for-byte (live on `http://localhost:3000/benchmarks`).
> Vision strata (`DAY`, `NIGHT_GLARE`, `MONSOON_RAIN`) are measured on **58 real dashcam clips** (`qutegocentric/Australian_Roads_Dashcam_Driving`, `CC BY-NC 4.0`) using `yolo11-onnx:yolo11n.onnx` (`AGPL-3.0`, see [`NOTICE.md`](./NOTICE.md)) + **`M-02b DashcamCrashNet`** under **strict 5-Fold Stratified Out-of-Fold (`OOF`) cross-validation** (zero clip or normalization overlap per fold):
> - **Overall 5-fold OOF recall is `47.1%` (`8/17` crashes detected; `9/17` = `52.9%` subtle/distant collisions missed)**, with **`12.2%` overall FPR (`5/41`)** and **`25.0%` `DAY` FPR (`5/20` false alarms on hard `Near Crash` / roundabout clips)** at **`9887.2 ms` p50 (`21360.0 ms` p95)** 4-thread CPU video decode+flow latency (**`5.56 ms` p50** ONNX classifier head; ROC-AUC `0.6671`, PR-AUC `0.574`, median TTD `0.6 s`). *(Prior to adding `M-02b` ego-compensated optical flow, the uncalibrated fixed-CCTV homography heuristic missed `17/17` = `0.0%` recall on moving dashcams.)*
> - **Why Rule 02 failure honesty directly justifies `CHAKADOLA`'s architecture:** A `52.9%` single-camera miss rate on subtle dashcam impacts and a `25.0%` daytime near-crash FPR prove why vision alone must neither miss rural crashes nor spam `108` ambulances — directly motivating `R-04` non-visual failover (`AIS-140` `$EPB` + `M-03` smartphone `1D-TCN` + `2G` `CHK1` SMS) and `R-05` multi-sensor physical quorum.
> - `M-03` IMU is **hybrid** (real `STRIDE` potholes/normal drives + external `warstad11/pothole` benchmark at `0.0%` fused FPR, paired with synthetic physics-based `CRASH`/`PHONE_DROP`). Real-world `CRASH` recall remains **unmeasured**.

### 6.1 Vision `MOI` stratified 5-fold OOF evaluation (real, 58 clips from `Australian_Roads_Dashcam_Driving`, `CC BY-NC 4.0`)

| Condition | Clips (Crash / Neg) | Recall [95% Wilson CI] | FPR [95% Wilson CI] | E2E CPU p50 / p95 (ms) | Notes |
| :--- | :---: | :--- | :--- | :---: | :--- |
| **Overall Vision OOF (`M-02b`)** | **58 (17 / 41)** | **0.471** [0.262, 0.690] | **0.122** [0.053, 0.255] | **9887.2** / 21360.0 | `8/17` detected (`52.9%` subtle crashes missed); ONNX head `5.56 ms`; precision `0.615`; ROC-AUC `0.6671` |
| Clear day (`DAY`) | 32 (12 / 20) | **0.500** [0.254, 0.746] | **0.250** [0.112, 0.469] | 9271.1 / 9867.2 | `6/12` detected (`6` missed); `5/20` false alarms on hard `Near Crash` / intersection clips |
| Night glare (`NIGHT_GLARE`) | 21 (3 / 18) | **0.333** [0.061, 0.792] | **0.000** [0.000, 0.176] | 16653.0 / 23913.5 | `1/3` detected (`2` high-beam glare crashes missed); `0/18` false alarms |
| Monsoon rain (`MONSOON_RAIN`) | 5 (2 / 3) | **0.500** [0.095, 0.905] | **0.000** [0.000, 0.562] | 10560.2 / 11207.5 | `1/2` detected (`1` wet-road crash missed); `0/3` false alarms |
| Dense fog (`DENSE_FOG`) | 0 | N/A | N/A | — | No fog-labeled clips in open dataset |
| Rural dead zone (no camera) | 300/class (synth IMU) | **0.9833** [0.962, 0.993] | **0.000** [0.000, 0.013] | 4.221 (mean) | `M-03` IMU-only synthetic path (`seed=44`) |

Source: [`data/models/stratified_eval.json`](./data/models/stratified_eval.json) & [`data/models/stratified_eval.md`](./data/models/stratified_eval.md) (all `9` missed crash clips and `5` false-alarm clips listed by filename). Unannotated `delta_v`, plate, and face-blur ground truth are left `null`. `rapidocr-onnxruntime==1.4.4` is wired as primary ANPR OCR with legacy template OCR fallback.

### 6.2 `M-03` crash IMU+audio 1D-TCN (hybrid real STRIDE + synthetic, 22.6 KB INT8 ONNX)

Model: `22,604` B INT8 ONNX (`53,058` B FP32), exact parity in `data/models/` and `apps/rakshak-pwa/public/models/` (SHA-256 `c9053337640c6d7e4999ebae8a74f08fd2df3f652221fccd11e06a111996a7c5`).
- **Held-out REAL STRIDE test (zero session overlap, `DOI: 10.6084/m9.figshare.25460755.v4`):**
  - `POTHOLE_OR_SPEEDBUMP` (47 windows, peak 2.347 g): model-only FPR `0/47 (0.0%)`, fused FPR **`0/47 (0.0%, Wilson95 upper 0.07556)`**.
  - `NORMAL` driving (597 windows, peak 2.794 g): model-only argmax FPR `9/597 (1.51%)`, `P>=0.82` FPR `7/597 (1.17%)`, fused FPR **`0/597 (0.0%, Wilson95 upper 0.00639)`**.
  - `2. Aggressive >= 2.0 g` (`65` high-g stress subset of the `597` `NORMAL` windows above, peak 2.794 g): model-only FPR `9/65 (13.85%)`, fused FPR **`0/65 (0.0%, Wilson95 upper 0.0558)`**.
- **External cross-continent benchmark (`warstad11/pothole`, `CC BY-NC 4.0`, zero training use):** `pothole` `0/12 (0.0%, Wilson95 upper 0.2425)`, `not_pothole` `0/141 (0.0%, Wilson95 upper 0.02652)` — totaling **`0/797` (`0.0%`) unique real-world negative windows** (`47 + 597 + 12 + 141 = 797`) falsely triggering a crash alert.
- **Held-out SYNTHETIC test (1,500/class):** FP32 acc `0.99917`, INT8 acc `0.9935`, fused `CRASH` recall **`0.978`**, fused pothole/drop/normal FPR `0/1500 (0.0%, Wilson95 upper 0.00255)`. No-audio IMU-only stress test: `0.96867` recall, `4/1500 (0.267%)` pothole FPR. **Real-world `CRASH` recall is UNMEASURED** (no open 6-axis smartphone crash corpus bundled).
Source: [`data/models/crash_imu_tcn.metrics.json`](./data/models/crash_imu_tcn.metrics.json).

### 6.3 Latency & throughput (measured)

| Path | Result |
| :--- | :--- |
| AIS-140 ingest, `oha -z 10s -c 100` (release, localhost) | 117,848 req/s · p50 0.80 ms · **p99 1.89 ms** · p99.9 2.46 ms · 100% `202` |
| AIS-140 parse (server-side `parse_latency_us`) | ~3–4 µs |
| `M-08` survival solver, 18 hospitals, pit-stop armed | mean 4 µs (release), 5–20 µs per replay; chaos "SCB CT down" re-route 8 µs |
| BSA Sec 63 PDF generation | 114 µs (live endpoint) |
| Gateway end-to-end (contract suite) | ingest 3 ms · triage turn 16 ms · route 17 ms · PM-RAHAT pre-auth→SHO approval 3 ms · judge replay 1.25 s (vision dominates) |

### 6.4 Judge replay outcomes (`API-17`, live stack, seeded NH-16 corridor)

| Clip | Legacy nearest-hospital lane | CHAKADOLA lane |
| :--- | :--- | :--- |
| A day rear-end | Khordha DHH (CT down) → secondary transfer · 98.6 min · P=0.50 | AIIMS Bhubaneswar direct · 59.2 min · P=0.70 |
| B 2W ejection (Tangi) | CHC Tangi → secondary transfer · 150.5 min · P=0.03 | 8-min airway pit-stop at CHC Tangi → AIIMS · 120.5 min · P=0.07 |
| C night glare | CHC Phulnakhara → transfer · 79.3 min · P=0.59 | KIMS · 38.3 min · P=0.79 |
| D monsoon rollover | AMRI · 21.8 min | AMRI · 21.8 min (no gain — nearest was already capable) |
| E pothole / F dense traffic | no dispatch (hard negatives correctly rejected) | no dispatch |

Survival probabilities come from an **illustrative, uncalibrated logistic model** (documented in `crates/chakadola-router`);
ETAs use haversine × 1.35 at 50/65 km/h unless an OSRM endpoint is configured. They show *relative* routing behaviour, not
clinical outcomes. Legacy PM-RAHAT unlock (19.4 h) is the cited national median, not a measurement; CHAKADOLA's ~3 min is a
scripted SHO tap.

### 6.5 Verification gates (all green at submission)

| Gate | Result |
| :--- | :--- |
| Rust `cargo fmt --check` + `clippy -D warnings` + `cargo test --workspace` | 80 tests pass (incl. RFC 6962 consistency proptests, Merkle restart rehydration, domain-separated `CHK-RAHVEER-CLAIM-v1|`, VEERA co-dispatch, AIS-140 TCP DoS & `CHK1` SMS guards) |
| Orchestrator `ruff` + `pytest` | 124+ pass, incl. **184-case** red-team & fuzz guard: **0** free-form clinical outputs, **0** PII leaks, **100%** S.O. 2489(E) clause accuracy |
| Vision `ruff` + `pytest` | 44 pass (crash A–D detected, E–F rejected, face/plate pixels redacted in RAM, zero `/tmp` disk spill) |
| Web `tsc` + design lint + vitest + `next build` + `axe` a11y | 53+ pass, **9 Next.js 15.5 routes** (`/` Antigravity overview & 3D architecture, `/console` live NH-16 mesh, `/er`, `/sho`, `/audit`, `/vision`, `/bystander`, `/simulator`, `/benchmarks`), **WCAG 2.2 AA**, 0 raw hex / `transition: all` / gradients / hover jumps |
| PWA `tsc` + vitest + build + Playwright offline | 78 unit + 1 offline E2E (Odia triage, per-incident Ed25519 key, 8-field `CHK1` 2G-SMS URI with network cut) · precache 5.69 MB / 12 MB |
| Live OpenAPI contract suite (`just contract`) | **18/18** canonical `API-01..API-18` endpoints validated against `api/openapi.yaml` (`47` total public paths documented) |
| PostGIS | all 14 entities (E-01..E-14) written; `DEFAULT` partition on `ais140_packet_logs`; append-only trigger rejects `UPDATE`/`DELETE`/`TRUNCATE` on the Merkle ledger |

### 6.6 What is NOT done / known limitations

- **Real crash-video domain gap & missing Indian CCTV**: `data/demo_clips/` uses 6 real dashcam clips from `qutegocentric/Australian_Roads_Dashcam_Driving` (`CC BY-NC 4.0`, `synthetic: false`), and `stratified_eval.json` evaluates 58 real clips via `M-02b DashcamCrashNet` strict 5-fold OOF (`8/17 = 47.1%` recall; `9/17 = 52.9%` subtle crashes missed; `5/20 = 25.0%` `DAY` FPR on hard near-crashes; `0.0%` recall on the uncalibrated fixed-CCTV homography baseline). `CADP`/`CCD`/`UVH-26` (fixed-camera Indian CCTV, 2W ejection, fog) were not bundled due to auth/YouTube gates.
- **Real IMU crash traces absent**: `M-03` (`22.6 KB` INT8 ONNX) uses real `STRIDE` & `warstad11/pothole` negatives (`0.0%` fused FPR), but `CRASH` and `PHONE_DROP` are physics-synthetic; real-world `CRASH` recall is **unmeasured**.
- **Live AI path untested against real Gemini / Sarvam / Bhashini** (no keys here); `hybrid_live_ai` falls back to sandbox on any error.
- **Audio bank**: 64/64 offline 8 kHz mono WAVs bundled (**4.89 MB** WAVs / **4.92 MB** incl. `manifest.json`) across `en`/`hi`/`ta` (`edge-tts` neural voices) and `or` (`facebook/mms-tts-ory`, `CC-BY-NC-4.0`). All are synthetic demo voices, **not** physician-recorded audio.
- **Translations and the ATLS catalog are model-drafted** and marked `PENDING_CLINICIAN_AND_NATIVE_SPEAKER_REVIEW`.
- **Acuity & hazard scorers**: `M-05` acuity (`heuristic_v0`), `M-09` competing-risks trauma survival curve, and `M-10` Hawkes NH-16 ambulance staging engine use closed-form parametric physics/clinical equations rather than prospective Indian hospital registry fits.
- **hfr_id values are demo surrogates**, not verified ABDM HFR IDs; hospital capability, blood stock, responders and ATCS junctions are synthetic.
- **No OSRM graph bundled**; routing uses a documented circuity model.
- **GCP deployment not performed** (Terraform validates; needs the team's credentials/billing). **Demo video not recorded.**
- BSA Sec 63 PDF 1.4 certificate is signed in-process with a deterministic sandbox seed in `sandbox_local` mode (and panics on startup if unset/zero in `production_nic`/`hybrid_live_ai`); production needs a KMS-held node key and verified `samay1.nic.in` NTP attestation.

### 6.7 Post-Pilot Institutional Ownership & Day-1 Odisha Procurement (CoERS Rule 04)

- **Zero-Capex Overlay Operators:** CHAKADOLA plugs into existing state infrastructure without new highway gantry capex, operated jointly by **Odisha Health & Family Welfare Dept / NHM (`108 EMAS`)**, **Odisha State Transport Authority (`AIS-140` VLTD + `12,865+` trained highway `Rakshaks`)**, **Odisha Police (`eDAR`)**, and **NHAI Regional Office Bhubaneswar (`1033`)**, with independent scientific stewardship from **IIT Madras CoERS (`TPL`, `VEERA`, `Sanjaya`, `RATH`)**.
- **Day-1 Legal Sanction Path — Odisha Artificial Intelligence Policy-2025 (E&IT Dept Resolution No. `3227/E&IT` dated `18.06.2025`; Operational Guidelines gazetted `30.03.2026`) & Startup Odisha / Odisha DFPR PoC Rules:**
  - **Direct 90-Day Startup PoC Sanction (`Up to ₹10.0 Lakh` incl. GST):** Enables `OCAC` (E&IT Dept) + `DHS Odisha` to sanction a **`₹8.40 Lakh` excl. GST (`₹9.91 Lakh` incl. 18% GST, strictly inside the `₹10.0 Lakh` treasury ceiling) 90-day NH-16 pilot** (`96 km` seeded Balugaon–SCB Cuttack polyline within the `120 km` administrative corridor; `18` hospitals, `500` `Rakshaks`, `8` Police Stations) immediately post-finale without an 18-month L1 RFP.
  - **Post-Pilot Scale (`Up to ₹50.0 Lakh`) & `100%` Startup Core IP Retention:** Unlocks expedited statewide scale upon verified 90-day CoERS KPIs while preserving **100% startup ownership of core source code & trained weights** (granting Odisha a perpetual royalty-free pilot license; Day-1 Shadow PoC retrains vision weights on `CC BY 4.0` / NHAI CCTV prior to commercial scale) at **`₹18,000/km/yr`** (`₹0.78` marginal compute/SMS / `₹1.82` all-in WORM+DPI cost per incident; full legal dossier in [`PROCUREMENT.md`](./docs/07-business/PROCUREMENT.md)).

## 7. Demo Video, Pitch Deck & Navigation Index (CoERS README Section 07)

- **Master Navigation Map (`66+` Bible Documents):** **[`MAP.md`](./MAP.md)**
- **Single Source of Truth:** **[`docs/00-overview/PROJECT_BRIEF.md`](./docs/00-overview/PROJECT_BRIEF.md)**
- **Cursor Skills & Friend Handoff Execution Playbook:** **[`docs/00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md`](./docs/00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md)**
- **10-Slide Novelty-First Pitch Deck & 120s (`20s-70s-30s`) Video Script:** **[`docs/00-overview/PITCH.md`](./docs/00-overview/PITCH.md)**
- **Sarvam AI × Google Gemini × Apple Fluid Design Lock:** **[`DESIGN.md`](./DESIGN.md)**

---

## 8. Team & License (CoERS README Section 08)

- **Team Topology & RACI Matrix:** See **[`docs/08-project/TEAM.md`](./docs/08-project/TEAM.md)** (4-Lead Championship Pod / 2-Founder High-Velocity Split).
- **License & Attribution:** Original CHAKADOLA source specifications and code licensed under **[Apache License 2.0](./LICENSE)**; third-party datasets, speech assets, and pre-trained ONNX weights retain their respective upstream licenses — see **[`NOTICE.md`](./NOTICE.md)** and **[`DATASETS_AND_CLIPS_MANIFEST.md`](./docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md)**.
