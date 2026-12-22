# Third-Party Attribution & Legal Notices - CHAKADOLA (`ଚକାଡୋଳା`)

**Project:** CHAKADOLA (`ଚକାଡୋଳା`) - Golden-Hour Trauma Orchestration, Capacitated `CoERS TPL` + `e-RaktKosh` Routing & `<5-Min` `PM-RAHAT` Pre-Authorization OS  
**Competition:** IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop `#1849206`, Theme 03: *Emergency Care that Saves Crash Victims*)  
**Original Source License:** [Apache License, Version 2.0 (`Apache-2.0`)](./LICENSE)

This `NOTICE.md` file is provided in compliance with **Apache License 2.0 Section 4(d)**, **IIT Madras CoERS Road Safety Hackathon 2027 Rule 01** (*Originality & Attribution*), and **Official Hackathon FAQ #15** (*Permitted Datasets, Libraries & Pre-Trained Models*). All original source code in `crates/`, `services/`, `apps/`, `packages/`, `db/`, `infra/`, `scripts/`, and `tests/` was authored for CHAKADOLA and is licensed under `Apache-2.0`. Bundled or referenced third-party datasets, pre-trained model weights, synthetic speech assets, geospatial extracts, and open-source software libraries retain their respective upstream licenses and attributions below.

---

## 1. Bundled & Evaluated Datasets (`CoERS Rule 01 & Rule 02`)

### 1.1 `qutegocentric/Australian_Roads_Dashcam_Driving` (Real Dashcam Crash & Hard-Negative Clips)
- **Source:** Hugging Face Datasets - [`https://huggingface.co/datasets/qutegocentric/Australian_Roads_Dashcam_Driving`](https://huggingface.co/datasets/qutegocentric/Australian_Roads_Dashcam_Driving)
- **Attribution:** QUT Egocentric Vision / Australian Roads Dashcam Driving Dataset Contributors.
- **License:** **Creative Commons Attribution-NonCommercial 4.0 International (`CC BY-NC 4.0`)** (`https://creativecommons.org/licenses/by-nc/4.0/`).
- **Usage in CHAKADOLA:** Non-commercial academic hackathon evaluation across `58` real dashcam clips (`DAY`, `NIGHT_GLARE`, `MONSOON_RAIN`) in `data/models/stratified_eval.json` (`M-02b DashcamCrashNet` strict 5-fold stratified out-of-fold cross-validation) and `6` transcoded, RAM-redacted demonstration clips (`data/demo_clips/clip_A..F.mp4`, `3.40 MB` across the 6 `.mp4` clips; `5.14 MB` incl. background plates & `MANIFEST.json`).

### 1.2 `STRIDE` - Sensor Technologies for Road Insights and Driving Evaluation (South-Asian Smartphone IMU)
- **Source & DOI:** Figshare / *Nature Scientific Data* - [`https://doi.org/10.6084/m9.figshare.25460755.v4`](https://doi.org/10.6084/m9.figshare.25460755.v4)
- **Attribution:** STRIDE Dataset Authors (*Sensor Technologies for Road Insights and Driving Evaluation*, Figshare `25460755.v4`).
- **License:** Open-access academic deposit on Figshare (Figshare API `license` metadata field is `null`; treated strictly as non-commercial academic evaluation in gitignored `ai/datasets/imu_raw/`, zero raw citizen PII).
- **Usage in CHAKADOLA:** Real South-Asian smartphone accelerometer and gyroscope recordings (`POTHOLE_OR_SPEEDBUMP` and `NORMAL` / aggressive driving trips) used with strict zero-session-overlap train/val/test splits to train and benchmark `M-03` (`data/models/crash_imu_tcn.onnx`, `22,604 B` INT8; `data/models/crash_imu_tcn.metrics.json`).

### 1.3 `warstad11/pothole` - Real-World Pothole Smartphone Sensor Benchmark
- **Source:** GitHub - [`https://github.com/warstad11/pothole`](https://github.com/warstad11/pothole)
- **Attribution:** `warstad11` (Austin, TX smartphone road-surface anomaly recordings).
- **License:** **Creative Commons Attribution-NonCommercial 4.0 International (`CC BY-NC 4.0`)**.
- **Usage in CHAKADOLA:** Held-out cross-continent external zero-shot false-positive benchmark for `M-03` (`0` training overlap; `0/12` pothole and `0/141` non-pothole false crash triggers in `data/models/crash_imu_tcn.metrics.json`).

### 1.4 OpenStreetMap (`NH-16` Tangi – Khordha – Bhubaneswar – Cuttack Corridor)
- **Source:** OpenStreetMap / Geofabrik India Eastern Zone - [`https://www.openstreetmap.org/copyright`](https://www.openstreetmap.org/copyright)
- **Attribution:** Map data `© OpenStreetMap contributors`.
- **License:** **Open Data Commons Open Database License (`ODbL v1.0`)** (`https://opendatacommons.org/licenses/odbl/1-0/`).
- **Usage in CHAKADOLA:** Corridor polyline geometry (`data/seed/odisha_nh16.json`) and vector map rendering along NH-16 in `apps/web`.

### 1.5 Referenced Phase-2 / Target Domain Datasets (Documented in `docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md`, Not Bundled in Repo Archive)
- **`CADP` (Car Accident Detection and Prediction):** Shah, A. P., Lamare, J.-B., Nguyen-Anh, T., & Hauptmann, A. (*IEEE AVSS 2018*) - Academic Research Attribution.
- **`CarCrashDataset` (`CCD`):** Bao, W., Yu, Q., & Kong, Y. (*ACM MM 2020*, `Cogito2012/CarCrashDataset`) - **MIT License**.
- **`UVH-26` (IISc Indian Traffic CCTV Dataset):** AIM @ Indian Institute of Science (`iisc-aim/UVH-26`) - **CC BY 4.0**.
- **`IDD` (India Driving Dataset):** Varma et al., IIIT Hyderabad (*WACV 2019*) - Academic Research Attribution.
- **`MIVIA Road Audio Events Dataset`:** Foggia et al., MIVIA Lab, University of Salerno (*IEEE Trans. ITS 2016*) - Academic Research Attribution.
- **`PhysioNet MIMIC-IV-ED Demo v2.2`:** Johnson et al. (`https://doi.org/10.13026/5ntk-km72`) - **ODC-By / ODbL v1.0**.

---

## 2. Pre-Rendered Multilingual ATLS Audio Bank (`data/audio_bank/`)

- **Assets:** `64` pre-rendered `8 kHz` mono PCM WAV files (`16` locked deterministic ATLS/START clinical protocol prompts × `4` languages: `or` Odia, `ta` Tamil, `hi` Hindi, `en` English; `4.89 MB` / `4,891,200 B` WAVs, `4.92 MB` incl. `data/audio_bank/manifest.json`).
- **Odia (`or`) Synthesis Model Attribution:** Generated offline using **Meta AI Massively Multilingual Speech (`facebook/mms-tts-ory`)** (Pratap et al., *"Scaling Speech Technology to 1,000+ Languages"*, *JMLR 2024*, [`https://huggingface.co/facebook/mms-tts-ory`](https://huggingface.co/facebook/mms-tts-ory)), licensed under **`CC BY-NC 4.0`**.
- **English (`en`), Hindi (`hi`), and Tamil (`ta`) Demo Synthesis:** Pre-rendered offline at build time via `edge-tts` (`en-IN-NeerjaNeural`, `hi-IN-SwaraNeural`, `ta-IN-PallaviNeural`) strictly for non-commercial hackathon demonstration (`0` runtime cloud TTS calls required in `sandbox_local` mode).
- **Clinical & Licensing Governance Note:** All bundled WAVs are non-commercial hackathon demonstration prompts explicitly tagged `PENDING_CLINICIAN_AND_NATIVE_SPEAKER_REVIEW`. Production highway deployment replaces synthetic demo WAVs with studio-recorded, trauma-surgeon-certified dual-signed Odia/Tamil/Hindi/English clinical voice recordings owned under `CC0` / `Apache-2.0`.

---

## 3. Pre-Trained AI / ONNX Model Weights (`data/models/`)

### 3.1 Ultralytics `yolo11n.onnx` (`AGPL-3.0` Weight Isolation Notice)
- **File:** `data/models/yolo11n.onnx` (SHA-256: `7d8fd1717d9d5bbab6986cd134afb620649c7a394303d55b1e09fc00804cc5c1`)
- **Upstream Source:** Ultralytics YOLO11n COCO pre-trained ONNX export ([`https://github.com/ultralytics/ultralytics`](https://github.com/ultralytics/ultralytics) / [`https://huggingface.co/webnn/yolo11n`](https://huggingface.co/webnn/yolo11n)).
- **Upstream License:** **GNU Affero General Public License v3.0 (`AGPL-3.0`)** (or Ultralytics Enterprise License for commercial deployment).
- **Hackathon & Architectural Boundary Notice:** Included solely for non-commercial academic evaluation in the **IIT Madras CoERS Road Safety Hackathon 2027** per **Official FAQ #15**. `services/vision-moi` loads this `.onnx` weight artifact strictly via the `Apache-2.0` `onnxruntime` C-API inference session (`vision_moi/yolo_onnx.py`) with zero `ultralytics` Python package code linked into runtime containers, and automatically falls back to classical `OpenCV` MOG2 motion detection (`Apache-2.0`) if `yolo11n.onnx` is removed. For B2G / commercial production deployment, operators either replace `yolo11n.onnx` with an `Apache-2.0` `RT-DETR` / custom ONNX detector or procure an Ultralytics Enterprise license.

### 3.2 First-Party Trained ONNX Models (`Apache-2.0`, Trained by CHAKADOLA)
- **`M-02b` `data/models/dashcam_crash_net.onnx` (`359,268 B`):** First-party temporal kinematics & ego-compensated optical-flow crash classifier trained in this repository (`Apache-2.0` model architecture; non-commercial `CC BY-NC 4.0` training data note per §1.1; strict 5-fold out-of-fold metrics recorded in `data/models/stratified_eval.json` & `data/models/dashcam_crash_net.metrics.json`).
- **`M-03` `data/models/crash_imu_tcn.onnx` (`22,604 B` INT8, mirrored to `apps/rakshak-pwa/public/models/crash_imu_tcn.onnx`) & `data/models/crash_imu_tcn.fp32.onnx` (`53,058 B` FP32):** First-party dilated `1D-TCN` (`12,676` parameters) trained in `services/vision-moi` (`Apache-2.0`).
- **RapidOCR (`rapidocr-onnxruntime`, optional):** PP-OCRv4 ONNX inference wrapper licensed under **`Apache-2.0`** ([`RapidAI/RapidOCR`](https://github.com/RapidAI/RapidOCR)); when absent, `services/vision-moi` falls back automatically to first-party OpenCV contour/template ANPR (`Apache-2.0`).

---

## 4. Open-Source Software Libraries (`Apache-2.0` / `MIT` / `BSD`)

CHAKADOLA builds upon the following open-source ecosystems (complete dependency graphs and exact versions locked in `Cargo.lock`, `services/*/uv.lock`, and `pnpm-lock.yaml`):

- **Rust Workspace (`crates/*`):**
  - `axum`, `tokio`, `tokio-stream`, `tower`, `tower-http`, `hyper`, `reqwest` - `MIT` / `Apache-2.0`
  - `ed25519-dalek` - `BSD-3-Clause`
  - `sha2`, `hex`, `base64` - `MIT` / `Apache-2.0`
  - `rstar` - `MIT` / `Apache-2.0`
  - `serde`, `serde_json`, `uuid`, `chrono`, `thiserror`, `tracing`, `proptest` - `MIT` / `Apache-2.0`
- **Python Services (`services/agent-orchestrator`, `services/vision-moi`):**
  - `fastapi`, `starlette`, `uvicorn`, `pydantic`, `httpx` - `MIT` / `BSD-3-Clause`
  - `google-adk`, `google-genai` - `Apache-2.0`
  - `langgraph`, `langchain-core` - `MIT`
  - `onnxruntime`, `opencv-python-headless`, `rapidocr-onnxruntime` - `MIT` / `Apache-2.0`
  - `numpy`, `psycopg`, `pynacl` - `BSD-3-Clause` / `LGPL-3.0` / `Apache-2.0` (standard client libraries unmodified)
- **Web Console & Offline `Rakshak` PWA (`apps/web`, `apps/rakshak-pwa`):**
  - `next`, `react`, `react-dom`, `tailwindcss`, `lucide-react`, `motion` - `MIT` / `ISC`
  - `maplibre-gl` - `BSD-3-Clause`
  - `vite`, `vite-plugin-pwa`, `workbox-window` - `MIT`
  - `onnxruntime-web` - `MIT`
  - `tweetnacl` (Bernstein et al. / Dmitry Chestnykh) - `Public Domain` / `Unlicense`
  - `@noble/ed25519`, `@noble/hashes` (Paul Miller) - `MIT`
  - Fonts (`Google Sans Flex`, `Plus Jakarta Sans`, `Instrument Serif`, `JetBrains Mono`, `Noto Sans Oriya`, `Noto Sans Tamil`, `Noto Sans Devanagari`) - **SIL Open Font License 1.1 (`OFL-1.1`)**

## 5. Official Institutional Emblems (Reference Only - No Official Endorsement Implied)
Self-hosted under `apps/web/public/logos/` strictly to identify the public-sector DPI authorities referenced in the CHAKADOLA hackathon architecture:
- `odisha-gov.svg` - Seal of the Government of Odisha (Wikimedia Commons, Public Domain / official state emblem)
- `emblem-of-india.svg` - State Emblem of India (Wikimedia Commons, Public Domain / Govt. of India)
- `odisha-police.svg` - Commissionerate Police Bhubaneswar–Cuttack crest (`bhubaneswarcuttackpolice.gov.in`)
- `nhm-108.png` - National Health Mission (NHM) logo (Wikipedia, MoHFW)
- `eit-ocac.png` - Odisha Computer Application Centre (OCAC) logo (`odisha.gov.in`)
- `iitm-madras.svg` - Indian Institute of Technology Madras crest (Wikipedia / IIT Madras)
- `nha-pmrahat.png` - Ayushman Bharat PM-JAY / National Health Authority logo (Wikipedia / NHA)
- `morth-rahveer.svg` - Ministry of Road Transport and Highways (MoRTH) logo (Wikimedia Commons)

## 6. Official Leadership Portraits & Team Podium Photos (Reference Only)
- **Public Leadership Portraits (`apps/web/public/leadership/`):** `narendra-modi.jpg`, `mohan-charan-majhi.webp`, `nitin-gadkari.jpg`, `mukesh-mahaling.webp`, `bibhuti-bhusan-jena.jpg`, `pk-mishra.webp`, and `anu-garg.webp` sourced from Wikimedia Commons / Wikipedia and team-supplied `niladri.mindstrix.com` originals under GODL-India or Creative Commons attribution. Shown strictly for institutional identification - no official endorsement implied.
- **Team Podium Photography (`apps/web/public/team/`):** `pune-agri.png`, `iitb-health.jpg`, `yc-bolna.jpg`, and `iqoo-finale.jpg` supplied by **Team Chanakya · MindstriX** (`niladri.mindstrix.com`) documenting prior national hackathon awards.
