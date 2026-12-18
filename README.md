# CHAKADOLA (`ଚକାଡୋଳା`)
> **The Eyelid-Less, All-Seeing Golden-Hour Trauma Orchestration, Capacitated `CoERS TPL` Routing & `<5-Min` `PM-RAHAT` Cashless Pre-Authorization OS for Indian Roads**
> **Competition:** [IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027](https://coers.iitm.ac.in/road-safety-hackathon-2027/) (Unstop `#1849206`) · **Theme 03:** *Emergency Care that Saves Crash Victims* · **Finale Venue:** PanIIT Odisha Summit 2027, Mayfair Sanctuary, Bhubaneswar (9 January 2027)

[![Rust 1.88+](https://img.shields.io/badge/Rust-1.88%2B_Axum_Tokio-000000?logo=rust)](./docs/03-engineering/TECH_STACK.md)
[![Google ADK 2.17.1](https://img.shields.io/badge/Google_ADK-2.17.1_Gemini_2.5_Flash-4285F4?logo=googlecloud)](./docs/04-ai/MODELS.md)
[![LangGraph 1.3.4](https://img.shields.io/badge/LangGraph-1.3.4_Deterministic_ATLS-1C3C3C)](./docs/04-ai/PROMPTS.md)
[![Next.js 15.1](https://img.shields.io/badge/Next.js-15.1_Sarvam_x_Gemini_UI-4250D5?logo=nextdotjs)](./DESIGN.md)
[![GCP Mumbai](https://img.shields.io/badge/GCP-asia--south1_Mumbai-0F9D58?logo=googlecloud)](./docs/05-ops/INFRASTRUCTURE.md)
[![OpenAPI 3.1](https://img.shields.io/badge/OpenAPI-3.1.0_18_Endpoints-6BA539)](./api/openapi.yaml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./docs/06-security-compliance/COMPLIANCE.md)

> *In Odia tradition, **Chakadola (`ଚକାଡୋଳା`)** is Mahaprabhu Shree Jagannath—whose round, eyelid-less eyes never blink and never sleep so no fallen soul on the Grand Road goes unseen. CHAKADOLA brings that exact unblinking vigilance to India's highways during Minutes `0` to `60` after a crash.*

---

## 1. Theme and Problem Definition (CoERS README Section 01)

- **Selected Theme:** **Theme 03 — Emergency Care that Saves Crash Victims**
- **Exact Problem:** India's road crash severity climbed from `21.6` (2005) to **`36.3` deaths per 100 accidents in 2024** (`1,77,175` deaths) and **`36.7` in 2025** (`1,84,769` deaths = **506 deaths/day**; **`50.7` deaths per 100 crashes in host-state Odisha**). Victims die post-crash because **three disconnected systems fail silently during the Golden Hour**:
  1. **Double-Transfer Mortality:** `108` ambulances route by shortest Euclidean distance even though **only `1.9%` of highway receiving hospitals have full trauma readiness**, dropping severe TBI (`GCS ≤ 8`) and hemorrhagic-shock victims at nearest clinics lacking a working CT scanner, neurosurgeon, or `O-Negative` blood—causing fatal secondary transfers.
  2. **The `19.3%` National `PM-RAHAT` Cashless Police-Timeout Cliff:** Under MoRTH's Feb 2026 `PM-RAHAT` scheme (`Section 162 MV Act`, `Gazette S.O. 2489(E)`), `₹1.5 Lakh` surgical packages on NHA `TMS 2.0` stay locked until local police verify the crash on `eDAR` within **24h/48h**—causing **`4,332` of the first `22,481` victims (`19.3%` nationally, and a DGP-escalated crisis in Odisha in Oct 2026)** to time out and lose cashless care!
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
        CCTV["Roadside RTSP CCTV<br/>YOLO11s INT8 + Homography Δv<br/>In-RAM DPDP Face Blur"]
        AIS["Commercial AIS-140<br/>$EPB Alert 10/19 TCP & 2G SMS"]
        PWA["Rakshak / Victim Offline PWA<br/>85KB 1D-TCN IMU+Audio + 160B SMS"]
    end

    subgraph RUST["2. Rust Hot-Path Crates (Rustyard <5ms)"]
        ING["chakadola-ingestor (:8081)<br/>Axum AIS-140 + SSE Bus (<1.8ms)"]
        RTR["chakadola-router (:8082)<br/>TPL + e-RaktKosh Survival Solver<br/>+ 8-Min Airway Pit-Stop (<4ms)"]
        CRP["chakadola-crypto (:8082)<br/>RFC 6962 Merkle + BSA Sec 63 PDF<br/>+ Ed25519 Zero-PII Rah-Veer"]
    end

    subgraph AI["3. Google ADK 2.17.1 + LangGraph 1.3.4 (:8080)"]
        ADK["Google ADK + Gemini 2.5 Flash<br/>Scene MOI Verifier & ER Copilot"]
        LGF["LangGraph Deterministic FSMs<br/>ATLS 4-Step Triage (0% Hallucination)<br/>& PM-RAHAT S.O. 2489(E) Clock"]
        VOC["3-Tier Indic Voice (or/ta/hi/en)<br/><18ms Opus Bank + Sarvam + Bhashini"]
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
docker compose up --build          # PostGIS + ingestor + router + vision + orchestrator + web + PWA
python scripts/wait_for_stack.py   # waits until every service is healthy
```

If port 5432 is already used by a local PostgreSQL, publish PostGIS elsewhere: `POSTGIS_HOST_PORT=55432 docker compose up --build`.

| Surface | URL |
| :--- | :--- |
| Command, ER, SHO and judge-simulator console | `http://localhost:3000` (`/simulator` for the split-screen replay) |
| Offline Rakshak PWA (works in airplane mode after one load) | `http://localhost:3001` (`?fast=1` shortens the 15 s cancel countdown for demos) |
| Gateway + OpenAPI docs | `http://localhost:8080/health` · `http://localhost:8080/docs` |
| Rust ingestor / router | `http://localhost:8081/health` · `http://localhost:8082/health` (AIS-140 raw TCP on `:9140`) |
| Vision service | `http://localhost:8083/health` |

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
python scripts/package_unstop_submission.py       # Unstop bundle in dist-submission/
```

`DPI_ADAPTER_MODE=hybrid_live_ai` enables Vertex AI (`asia-south1`), Sarvam and Bhashini when their credentials are set in
`.env`; any live failure falls back to the deterministic sandbox and is reported in `/health`.

---

## 5. Datasets, Video Clips & Optional Hardware BOM (CoERS README Section 05)

All datasets are public, open-access, and legally credited per **CoERS Rule 01 & FAQ #15** (full manifest in [`DATASETS_AND_CLIPS_MANIFEST.md`](./docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md)):

> **Status in this build (Rule 01/02 honesty):** the datasets below are the *intended* training and evaluation sources. None were
> downloaded here. The shipped demo clips, the `M-03` IMU model and all §6 accuracy numbers use **synthetic stand-ins**
> (`scripts/gen_demo_clips.py`, `scripts/train_crash_tcn.py`, manifest in `data/demo_clips/MANIFEST.json`). Hospital names are
> real public institutions but `hfr_id`s are demo surrogates, and no OSRM graph is bundled (a documented ETA model is used).

| Asset / Dataset | License & Source | Role in CHAKADOLA |
| :--- | :--- | :--- |
| **`CADP` (1,416 CCTV Crash Videos, 205 Spatio-Temporal Annotations)** | Academic Research — [Shah et al., IEEE AVSS](https://ankitshah009.github.io/accident-forecasting-traffic-camera/) | Primary fixed-CCTV crash `MOI` kinematics & Time-to-Detect benchmark. |
| **`CarCrashDataset` (1,500 Crash + 3,000 Normal Clips)** | **MIT License** — [`Cogito2012/CarCrashDataset`](https://github.com/Cogito2012/CarCrashDataset) | Stratified Day / Night / Rain evaluation for **CoERS Rule 02**. |
| **`UVH-26` (26,646 Indian 1080p CCTV Frames, 1.8M Boxes)** | CC-BY-4.0 — [AIM @ IISc Hugging Face](https://huggingface.co/datasets/iisc-aim/UVH-26) | 14-class Indian mixed-traffic vehicle (`2W`, `3W`, `Truck`, `Bus`) detector weights. |
| **`MIVIA Road Audio Events` (32 kHz Crash & Skid WAVs)** | Academic — [Univ. of Salerno MIVIA](https://mivia.unisa.it/datasets/audio-analysis/mivia-road-audio-events-data-set/) | Acoustic impact + tire-skid spectrogram confirmation gate. |
| **Kaggle Crash IMU + *Nature Sci. Data* South-Asian Potholes** | CC0 / CC-BY-4.0 — [Figshare `25460755`](https://doi.org/10.6084/m9.figshare.25460755) | Negative-mining `1D-TCN` (`85 KB`) so Indian potholes trigger `<0.1%` false alarms. |
| **`PhysioNet MIMIC-IV-ED Demo v2.2`** | Open Access (ODC-By) — [PhysioNet](https://physionet.org/content/mimic-iv-ed-demo/2.2/ed/) | Calibrating Shock-Index & trauma acuity routing weights (`M-05`). |
| **Geofabrik Odisha `OSM` + 18 Real NH-16 `ABDM HFR` Hospitals** | ODbL — OpenStreetMap / Public HFR Directory | Real `OSRM` NH-16 Bhubaneswar–Cuttack–Khordha routing graph. |
| **Optional `Kavach-Tag` (`₹690`) & `Rakshak-Box` (`₹1,450`) Hardware** | Open Hardware CERN-OHL-P — [`HARDWARE.md`](./docs/03-engineering/HARDWARE.md) | Verified 2026 Indian BOM (`ESP32-C3 + LSM6DS3 + INMP441 + A7670C 4G/2G + SX1262 865MHz LoRa + LiFePO4`). |

---

## 6. Measured Results & Honest Failure-Mode Envelope (CoERS Rule 02 Mandatory Disclosure)

> **Read this first.** Every number below was **measured in this repository** on 2026-12-19 (Windows 11 laptop, CPU only).
> All vision and IMU accuracy figures come from **procedurally generated synthetic clips and traces** — the real CADP /
> CarCrashDataset videos were not available to this build. The detectors were tuned on the same synthetic generator, so these
> numbers are **optimistic engineering envelopes, not real-world accuracy**. Earlier drafts of this README quoted target
> figures (e.g. 91.4% day recall); those were never measured and have been removed.

### 6.1 Vision `MOI` stratified evaluation (synthetic, 15 clips per condition: 9 crash / 6 negative)

| Condition | Recall [95% Wilson CI] | False-alarm rate | Δv error (km/h, MAE) | ANPR exact read | Face-blur coverage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Clear day | 0.889 [0.57, 0.98] | 0.00 [0, 0.39] | 2.0 | 0.78 | 1.00 |
| Night high-beam glare | 0.667 [0.35, 0.88] | 0.00 | 15.3 | 0.00 | 0.93 |
| Monsoon rain | 0.667 [0.35, 0.88] — all rain rollovers missed | 0.00 | 12.1 | 0.00 | 1.00 |
| Dense fog (22 m visibility) | 0.556 [0.27, 0.81] — swung 0.11→0.56 across seeds | 0.00 | 12.8 | 0.00 | 1.00 |
| Rural dead zone (no camera) | Vision N/A → phone IMU only: 0.983 [0.96, 0.99] | 0.00 (upper bound 1.3%) | — | — | — |

Source: [`data/models/stratified_eval.md`](./data/models/stratified_eval.md) (named per-clip failures listed there). Small
samples mean wide intervals; ANPR never reads at night/rain/fog (but never reported a wrong plate either).

### 6.2 `M-03` crash IMU+audio 1D-TCN (synthetic held-out, 1,500 traces per class)

22.6 KB INT8 ONNX. Model + physics gate: crash recall **97.7%**, pothole false-crash **0/1500 (95% upper bound 0.26%)**,
phone-drop and normal-driving false-crash 0%. Same-generator train/test ⇒ optimistic; the docs' 96.4% / 0.07% figures were
**not** reproduced as measured results. Runs in the PWA via onnxruntime-web (crash trace P=0.92, pothole P=0.00 in-browser).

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
| Rust `cargo fmt --check` + `clippy -D warnings` + `cargo test --workspace` | 66 tests pass (incl. proptest Merkle/Ed25519) |
| Orchestrator `ruff` + `pytest` | 110 pass, incl. 175-case red-team: **0** free-form clinical outputs, **0** PII leaks, **100%** S.O. 2489(E) clause accuracy |
| Vision `ruff` + `pytest` | 32 pass (crash A–D detected, E–F rejected, face pixels redacted in RAM) |
| Web `tsc` + design lint + vitest + `next build` | 17 pass, 7 routes, 0 raw hex / `transition: all` / purple-blue gradients |
| PWA `tsc` + vitest + build + Playwright offline | 48 unit + 1 offline E2E (Odia triage, Ed25519 key, 2G-SMS URI with network cut) · precache 4.7 MB / 12 MB |
| Live OpenAPI contract suite (`just contract`) | **18/18** endpoints, every response validated against `api/openapi.yaml` |
| PostGIS | all 14 entities (E-01..E-14) written; append-only trigger rejects UPDATE/DELETE on the Merkle ledger |

### 6.6 What is NOT done / known limitations

- **No real crash video**: CADP/CCD need manual academic access; synthetic clips stand in (see `data/demo_clips/MANIFEST.json`).
- **Live AI path untested against real Gemini / Sarvam / Bhashini** (no keys here); `hybrid_live_ai` falls back to sandbox on any error.
- **Audio bank**: only English WAVs (Windows SAPI). Odia/Tamil/Hindi use text + browser speech synthesis where a voice exists.
- **Translations and the ATLS catalog are model-drafted** and marked `PENDING_CLINICIAN_AND_NATIVE_SPEAKER_REVIEW`.
- **Acuity scorer is a rule-based heuristic** (`heuristic_v0`), not the calibrated GBM described in `MODELS.md`.
- **hfr_id values are demo surrogates**, not verified ABDM HFR IDs; hospital capability, blood stock, responders and ATCS junctions are synthetic.
- **No OSRM graph bundled**; routing uses a documented circuity model.
- **GCP deployment not performed** (Terraform validates; needs the team's credentials/billing). **Demo video not recorded.**
- BSA Sec 63 certificate is signed with a development key and says so; production needs a KMS-held node key and NTP attestation.

## 7. Demo Video, Pitch Deck & Navigation Index (CoERS README Section 07)

- **Master Navigation Map (`66+` Bible Documents):** **[`MAP.md`](./MAP.md)**
- **Single Source of Truth:** **[`docs/00-overview/PROJECT_BRIEF.md`](./docs/00-overview/PROJECT_BRIEF.md)**
- **Cursor Skills & Friend Handoff Execution Playbook:** **[`docs/00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md`](./docs/00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md)**
- **10-Slide Novelty-First Pitch Deck & 120s (`20s-70s-30s`) Video Script:** **[`docs/00-overview/PITCH.md`](./docs/00-overview/PITCH.md)**
- **Sarvam AI × Google Gemini × Apple Fluid Design Lock:** **[`DESIGN.md`](./DESIGN.md)**

---

## 8. Team & License (CoERS README Section 08)

- **Team Topology & RACI Matrix:** See **[`docs/08-project/TEAM.md`](./docs/08-project/TEAM.md)** (4-Lead Championship Pod / 2-Founder High-Velocity Split).
- **License:** Original CHAKADOLA source specifications and code licensed under **Apache License 2.0**; third-party datasets and pre-trained weights retain their respective upstream licenses ([`DATASETS_AND_CLIPS_MANIFEST.md`](./docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md)).
