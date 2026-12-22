# Master Feature Matrix, Dependency Graph & Feature Flags - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (ଚକାଡୋଳା) · Owner: Systems Architecture & Product Engineering Lead · Status: Final v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PRD](./PRD.md) · [USER_STORIES](./USER_STORIES.md) · [ROADMAP](./ROADMAP.md) · [ARCHITECTURE](../03-engineering/ARCHITECTURE.md) · [DEPLOYMENT](../05-ops/DEPLOYMENT.md)

---

## 1. Canonical Feature Matrix (`F-01` to `F-16`)

All 16 features obey the exact IDs, MoSCoW classifications, personas (`P-01..P-05`), user stories (`US-01..US-24`), entities (`E-01..E-14`), endpoints (`API-01..API-18`), and models (`M-01..M-08`) locked in [PROJECT_BRIEF.md](../00-overview/PROJECT_BRIEF.md).

| ID | Feature Name & Concise Scope | Personas | Stories | MoSCoW | MVP (`just demo`)? | Technical Dependencies (`F / M / E / API`) | Workstream Owner |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`F-01`** | **RTSP Roadside Camera Crash Kinematics & `MOI` Scorer:** `YOLO11s` INT8 + `ByteTrack` + IPM homography $\Delta v$, ejection, rollover, fire, motionless rider (`>5s`), `PP-OCRv4` ANPR + multimodal scene verification. | `P-05`, `P-03`, `P-02` | `US-01`, `US-02` | **Must** | **Yes (Live)** (`CADP`/`CCD` + RTSP stream) | `F-14` (in-RAM blur) · `M-01`, `M-02`, `M-04`, `M-07` · `E-01`, `E-02` · `API-01` | Vision & Edge AI Lead |
| **`F-02`** | **Rust `AIS-140` `$EPB`/`$PVT` High-Throughput Collision Ingestor:** `<1.8 ms` `Axum`/`Tokio` parser for Odisha STA VLTD emergency (`Alert 10`), tilt/rollover (`19`), harsh brake (`13`) + battery cut (`3`). | `P-05`, `P-02` | `US-03` | **Must** | **Yes (Live)** (`chakadola-ingestor`) | `E-01`, `E-03` · `API-02`, `API-18` | Rust Systems Lead |
| **`F-03`** | **Smartphone / Edge `IMU + Acoustic` Offline Crash Detector & 2G-SMS/BLE Cascade:** `85 KB` `1D-TCN` WASM ONNX (`<0.1%` pothole FPR) + 15s `105 dB` cancel + `HTTPS -> 160B 2G SMS -> BLE` fallback. | `P-05` | `US-04`, `US-05` | **Must** | **Yes (Live)** (`apps/rakshak-pwa`) | `M-03` · `E-01` · `API-03` | Mobile PWA & Edge Lead |
| **`F-04`** | **Zero-Install Bystander & Odisha `Rakshak` Geo-Mobilization (`≤1.5 km`):** `<500 ms` `rstar` R-tree lookup of 3 nearest certified `Rakshaks` + zero-login signed PWA/QR deep-link (`<15s` alert). | `P-01`, `P-05` | `US-07` | **Must** | **Yes (Live)** (R-tree + PWA link) | `F-01`/`F-02`/`F-03` · `E-01`, `E-09` · `API-06` | Rust Systems & PWA Lead |
| **`F-05`** | **Hallucination-Free Multilingual Voice ATLS First-Aid Coach (`or`, `ta`, `hi`, `en`):** `<18 ms` pre-verified deterministic Opus ATLS prompts (`0%` LLM medical generation) + live Sarvam/Bhashini/Gemini ASR + `72 px` `YES/NO/REPEAT` buttons. | `P-01`, `P-03` | `US-08`, `US-09` | **Must** | **Yes (Live)** (4-lang Opus + live/offline ASR) | `F-04` · `M-05`, `M-06` · `E-04` · `API-04` | Agentic & Voice AI Lead |
| **`F-06`** | **Dynamic Capacitated `CoERS TPL` + `e-RaktKosh` Survival-Maximizing Trauma Router:** `<4 ms` Rust solver matching syndromic vector against live `TPL` (`CT`, `Neuro`, `Vent`, `OT`) + UHI `O-Neg` blood + **Two-Tier 8-Min Airway Pit-Stop**. | `P-02`, `P-03`, `P-05` | `US-10`, `US-11` | **Must** | **Yes (Live)** (`chakadola-router` + 18 `HFR` nodes) | `F-01..F-05`, `F-10` · `M-08` · `E-05..E-08` · `API-05`, `API-09` | Rust Systems & Clinical Lead |
| **`F-07`** | **`<5-Min` Cryptographic `eDAR ↔ NHA TMS 2.0` (`PM-RAHAT` ₹1.5L) Pre-Auth Bridge:** Auto-bundles Gazette `S.O. 2489(E)` multi-sensor dossier + `VAHAN` `MVAF` bucket into a 90s 1-tap Police SHO `eDAR Victim ID` approval card + `T+18h` DC escalation. | `P-04`, `P-03`, `P-05` | `US-15`, `US-16` | **Must** | **Yes (Live)** (Full statutory flow + SHO card) | `F-01..F-06`, `F-09`, `F-11` · `E-11`, `E-12` · `API-10`, `API-11` | DPI & Compliance Lead |
| **`F-08`** | **Zero-PII `Ed25519` Cryptographic `Rah-Veer` (₹25,000) Proof-of-Assistance (`PoA`):** Local bystander `(pk_B, sk_B)` + EMT QR co-signature storing only `H(pk_B)` on `eDAR`; selective cryptographic claim to DM/`PFMS` post-trauma admission. | `P-01`, `P-02` | `US-17`, `US-18` | **Must** | **Yes (Live)** (`tweetnacl` ↔ `ed25519-dalek`) | `F-04`, `F-09` · `E-10`, `E-12` · `API-12`, `API-13` | Security & Crypto Lead |
| **`F-09`** | **RFC 6962 `SHA-256` Merkle Ledger & `BSA 2023 Sec 63(4)(c)` Evidence Generator:** `<0.3 ms` append-only Rust Merkle tree (`T0..T4`) + `<50 ms` `Typst`-rendered statutory Part A & B PDF certificate for `MACT`/`NAFU`. | `P-04`, `P-03` | `US-19` | **Must** | **Yes (Live)** (`chakadola-crypto` + `Typst` PDF) | `E-12` · `API-14` | Security & Crypto Lead |
| **`F-10`** | **1-Tap Hospital ER Pre-Alert, Trauma-Bay Soft-Lock & Shift Heartbeat Pulse:** 15-min kinematic ER pre-alert, 30-min ventilator + `2u O-Neg` soft-lock, and 1-tap 8-hour `TPL` shift toggle (`ALL GREEN / CT DOWN / ICU FULL`) with instant diversion. | `P-03`, `P-02` | `US-12`, `US-13` | **Must** | **Yes (Live)** (`apps/web/hospital`) | `F-06`, `F-09` · `E-05`, `E-08` · `API-07`, `API-08`, `API-18` | Frontend & Clinical UX Lead |
| **`F-11`** | **Google ADK (`v2.17.1`) + LangGraph (`v1.3.4`) Multi-Agent Command Co-Pilot:** Asynchronous `CrashVerificationAgent`, `ClinicalTriageFSM`, `PMRahatComplianceAgent`, and `CoERSAnalyticsExporter` streaming over `<5 ms` SSE bus. | `P-03`, `P-04` | `US-21` | **Must** | **Yes (Live)** (`services/agent-orchestrator`) | `M-04`, `M-05` · `API-18` | Agentic & Voice AI Lead |
| **`F-12`** | **Dynamic `ATCS` Green-Corridor Preemption & `VEERA` Extrication Trigger:** `300m` lookahead bounded `GREEN_EXTENSION_REQUEST` leases across urban hospital-approach junctions + auto-dispatch of CoERS `VEERA` on entrapment/fire. | `P-02` | `US-14` | **Should** | **Yes (Live)** (4 NH-16/urban junctions + `VEERA`) | `F-01`, `F-06` · `E-07`, `E-14` · `API-15` | Geospatial & Mobility Lead |
| **`F-13`** | **Live Monte-Carlo & Replay Simulator ("Euclidean 108 vs. CHAKADOLA Proof"):** Split-screen judge console running real `CADP` clips + NH-16 blackspots (`58m` double-transfer vs. `24m` definitive OT/CT) + live Chaos Fault Injection. | Judge / State Ops | `US-22`, `US-23` | **Must** | **Yes (Live)** (`apps/web/simulator`) | `F-01..F-12` · `API-17`, `API-18` | Frontend & Systems Lead |
| **`F-14`** | **DPDP Act 2023 `Section 7(f)` Vital-Interest & On-Edge Face/Plate Privacy Guard:** In-RAM Gaussian redaction of non-involved faces/plates before disk/cloud write + immutable `Sec 7(f)` emergency log + `72h` purge + `ABDM` consent transition. | `P-05`, `P-01` | `US-20` | **Must** | **Yes (Live)** (OpenCV blur + `E-13` ledger) | `F-01`, `F-09` · `E-13` | Security & Vision Lead |
| **`F-15`** | **CoERS `Sanjaya` & Odisha `RATH` Post-Incident GeoJSON Severity Sink:** Zero-PII RFC 7946 `FeatureCollection` exporting kinematic `MOI` vs. clinical outcome deltas to feed `Sanjaya`/`RATH` infrastructure engineering. | CoERS / STA | `US-24` | **Should** | **Yes (Live)** (`API-16` GeoJSON export) | `F-01`, `F-06`, `F-11` · `API-16` | Geospatial & Data Lead |
| **`F-16`** | **Optional `₹690` `Kavach-Tag` Hardware Crash Beacon & `₹1,450` `Rakshak-Box` Spec:** Complete KiCad schematic, `Robu.in` SKU BOM (`ESP32-C3 + LSM6DS3 + INMP441 + SX1262 865MHz LoRa`), and PlatformIO firmware compatible with `API-03`. | `P-05` | `US-06` | **Could** | **Yes (Full Design/FW)** (`hardware/kavach-tag`) | `F-03` · `API-03` | Embedded Hardware Lead |

---

## 2. Feature Execution Dependency Graph

```mermaid
flowchart TD
    subgraph Ingest["1. Multi-Sensor Detection & Edge Privacy"]
        F14["F-14 DPDP Sec 7(f) & In-RAM Face Blur"] --> F01["F-01 RTSP Kinematics & ANPR"]
        F02["F-02 Rust AIS-140 Ingestor (<1.8ms)"]
        F16["F-16 ₹690 Kavach-Tag LoRa Spec"] -.-> F03["F-03 Mobile 1D-TCN & 2G-SMS Cascade"]
    end

    subgraph Platinum10["2. Platinum-10 Triage & Good Samaritan Shield"]
        F01 & F02 & F03 --> F04["F-04 R-Tree Rakshak Dispatch (≤1.5km)"]
        F04 --> F05["F-05 Deterministic Opus + Sarvam/Bhashini ATLS Coach"]
        F04 --> F08["F-08 Zero-PII Ed25519 Rah-Veer PoA"]
    end

    subgraph GoldenHour["3. Capacitated Golden-Hour Routing & ER Prep"]
        F01 & F02 & F03 & F05 --> F06["F-06 Rust TPL + e-RaktKosh Survival Router (<4ms)"]
        F10["F-10 ER 1-Tap Heartbeat & 30m Soft-Lock"] <--> F06
        F06 --> F12["F-12 ATCS Green Wave & VEERA Trigger"]
    end

    subgraph Statutory["4. Statutory Cashless, Court Proof & CoERS Ecosystem"]
        F01 & F02 & F06 --> F11["F-11 Google ADK + LangGraph Orchestrator"]
        F11 --> F07["F-07 <5-Min eDAR ↔ NHA TMS 2.0 PM-RAHAT Bridge"]
        F07 & F08 & F10 --> F09["F-09 RFC 6962 Merkle & BSA Sec 63 PDF"]
        F06 & F11 --> F15["F-15 CoERS Sanjaya & Odisha RATH GeoJSON Sink"]
        F06 & F07 & F09 & F12 --> F13["F-13 Split-Screen Judge Replay & Chaos Simulator"]
    end
```

---

## 3. Runtime Feature Flags & Zero-Lock-In Resilience Switches

To guarantee **100% deterministic local reproducibility (`CoERS Rule 03`)** when a judge runs `just demo` without GCP/Sarvam/Bhashini API keys - while enabling full live cloud AI during live demos and production pilots - CHAKADOLA uses clean environment-backed runtime feature flags evaluated per request without service restarts:

| Flag Name (`.env`) | Default (`just demo` Local) | Live Cloud / Pilot Value | Controlled Feature(s) | Exact Fallback / Degraded Behavior When `false` (or When Upstream API Times Out `>2,200 ms`) |
| :--- | :--- | :--- | :--- | :--- |
| **`FF_GEMINI_LIVE_VERIFY`** | `auto` (`true` if `GOOGLE_API_KEY` / Vertex ADC set, else `false`) | `true` (`asia-south1` Vertex AI) | `F-01`, `F-05`, `F-11` (`M-04`) | Falls back cleanly to deterministic OpenCV/YOLO11s kinematic threshold verifier (`M-01` + `M-02`) and structured template ER handover notes with `0 ms` external cloud dependency. |
| **`FF_LIVE_SARVAM_BHASHINI`** | `auto` (`true` if `SARVAM_API_KEY` / `BHASHINI_ULCA_KEY` set, else `false`) | `true` | `F-05` (`M-06`) | Outbound instructions **always** use pre-cached local `<18 ms` Opus prompts regardless of flag; inbound speech seamlessly uses local `sherpa-onnx` (`IndicConformer` INT8) / WebSpeech + `72 px` `YES / NO / REPEAT` buttons. |
| **`FF_ATCS_GREEN_CORRIDOR`** | `true` (Simulated BSCL intersections) | `true` (Scoped to ATCS-enabled cities) | `F-12` (`API-15`) | Disables urban traffic-signal lease requests on rural non-signalized districts while keeping CoERS `VEERA` extrication auto-dispatch active. |
| **`FF_OFFLINE_SMS_FALLBACK`** | `true` | `true` | `F-03` (`API-03`) | Forces or enables automatic degradation from `HTTPS POST` to `160-byte` `CHK1` `2G` GSM SMS URI + BLE advertisement packet whenever `navigator.onLine == false` or `RTT > 2,500 ms`. |
| **`FF_STRICT_MULTI_SENSOR_PMRAHAT`** | `true` | `true` | `F-07`, `F-09` (`R-05`) | Enforces `≥2` orthogonal physical entropy proofs before enabling 1-tap Police SHO `eDAR` auto-readiness; single-source triggers route to `MANUAL_IO_INSPECTION_REQUIRED`. |
| **`FF_TWO_TIER_AIRWAY_PITSTOP`** | `true` | `true` | `F-06` (`R-02`) | Enables the Two-Tier **8-Minute Airway Stabilize-and-Roll CHC Pit-Stop** constraint whenever `airway_status == OBSTRUCTED` and definitive `TPL` Level-1 travel time exceeds `20 minutes`. |
| **`FF_DPDP_EDGE_FACE_BLUR`** | `true` (**Locked ON** in prod) | `true` (**Immutable ON**) | `F-01`, `F-14` (`R-06`) | Runs OpenCV in-RAM Gaussian face/non-offending-plate redaction before writing any frame; can only be toggled in isolated benchmark unit tests (`pytest -m benchmark`) to measure raw vs. blurred FPS. |

---

## 4. Alignment with IIT Madras CoERS Road Safety Hackathon 2027 Rubric & Rules

| CoERS Evaluation Dimension & Official Rule | How CHAKADOLA's `F-01..F-16` Architecture Maximizes Score | Verifiable Repo Proof |
| :--- | :--- | :--- |
| **Theme 03 Fit (*Emergency Care that Saves Crash Victims*) & Rule 05** | Directly targets the **3 lethal post-crash gaps** killing victims between Minute `0` and Minute `60`: Platinum-10 hemorrhage/airway coaching (`F-04`, `F-05`), `1.9%` trauma-readiness double-transfer deaths (`F-06`, `F-10`, `F-12`), and the `19.3%` `PM-RAHAT` cashless timeout cliff (`F-07`). | `F-13` Split-Screen Replay (`API-17`) quantifying exact survival & Golden-Hour minutes gained. |
| **CoERS Native Ecosystem Plug-In (Zero Wheel-Reinvention)** | Plugs directly into **5 IIT Madras CoERS & NHA DPI assets**: `CoERS TPL` (`F-06`, `F-10`), `CoERS eDAR` (`F-07`, `F-08`), `CoERS VEERA` (`F-12`), `CoERS Sanjaya` & Odisha `RATH` (`F-15`), and `NHA TMS 2.0 / e-RaktKosh UHI` (`F-06`, `F-07`). | `API-05` through `API-16` contract schemas in `api/openapi.yaml`. |
| **Rule 02 (*Radical Accuracy & Failure-Mode Honesty*)** | Explicitly instruments and reports vision degradation under night high-beam glare, dense monsoon rain, and rural camera absence (`F-01` confidence flags), automatically failing over to `AIS-140` (`F-02`) and `2G-SMS` `1D-TCN` (`F-03`). | `docs/04-ai/AI_EVALS.md` Night/Rain/Rural failure matrix + `F-13` Chaos Injection toggles. |
| **Rule 03 (*100% Repo Demonstrability*)** | Zero vaporware slides: every single feature `F-01` through `F-15` executes live inside `docker compose up` / `just demo`, and `F-16` includes complete KiCad schematics, `Robu.in` BOM, and compilable PlatformIO C++ source. | `just demo` + `hurl` 18-endpoint contract suite + Playwright E2E test. |
| **Rule 04 (*Post-Pilot Deployment Ownership & Sustainability*)** | Built around Odisha's exact institutional buyers present at the **9 Jan 2027 PanIIT Odisha Summit**: Health & Family Welfare + Electronics & IT (`108 EMAS` / `TPL` / `PM-RAHAT`), Odisha STA (`30,000 Rakshaks` + `AIS-140` VLTD), and Odisha Police (`eDAR`). | [ROADMAP.md](./ROADMAP.md) 30/60/90-day NH-16 deployment plan & [GTM.md](../07-business/GTM.md). |
