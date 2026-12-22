# TECH STACK - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal Distributed Systems, Rust & AI Platform Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../MAP.md) · [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](./ARCHITECTURE.md) · [DATA_MODEL](./DATA_MODEL.md) · [API_SPEC](./API_SPEC.md) · [INTEGRATIONS](./INTEGRATIONS.md) · [MODELS](../04-ai/MODELS.md) · [ADR-0001](./adr/ADR-0001-rust-python-polyglot-hotpath.md) · [ADR-0002](./adr/ADR-0002-google-adk-langgraph-hybrid-agents.md)

---

## 1. Andrej Karpathy Software `1.0 / 2.0 / 3.0` Architectural Split

Emergency trauma systems fail when engineers use probabilistic LLMs (**Software 3.0**) where deterministic physics, cryptography, or statutory medical protocols (**Software 1.0**) are mandatory - or conversely, when brittle rule scripts try to parse chaotic Indian highway CCTV frames and noisy Odia speech (**Software 2.0**).

**CHAKADOLA (`ଚକାଡୋଳା`)** assigns every subsystem to the exact Karpathy paradigm whose failure envelope matches clinical and legal reality:

| Paradigm | Execution Runtime | Subsystems Assigned in CHAKADOLA | Hallucination / Latency Guarantee |
| :--- | :--- | :--- | :--- |
| **Software 1.0** *(Explicit Deterministic Code, Physics, Graph Math, Cryptography & Statutory FSMs)* | **Rust `1.88+`** (`crates/*`) + **`LangGraph 1.3.4` Transition Guards** + **OpenCV Homography** | `AIS-140` `$EPB`/`$PVT` parser (`F-02`), IPM homography $\Delta v$ physics (`M-02`), Capacitated `TPL`+`e-RaktKosh` survival solver with 8-min pit-stop (`M-08`, `F-06`), outbound pre-cached Opus ATLS audio prompts (`F-05`), `PM-RAHAT` `S.O. 2489(E)` timer/bucket rules (`F-07`), `Ed25519` `Rah-Veer` PoA (`F-08`), RFC 6962 `SHA-256` Merkle + `BSA Sec 63` PDF (`F-09`). | **`0.0%` generative hallucination** · `<0.3 ms – 4.0 ms` deterministic p99 execution. |
| **Software 2.0** *(Learned Neural Weights & Calibrated Tabular Estimators)* | **ONNX Runtime INT8 (`ort 2.0` / `onnxruntime-web`)** + **PyTorch / Ultralytics** + **Sarvam / Bhashini ASR-TTS** | `YOLO11s` INT8 crash/fire/rollover detector (`M-01`), `85 KB` `1D-TCN` smartphone `IMU+Acoustic` crash-vs-pothole classifier (`M-03`), `MIMIC-IV-ED` calibrated `LightGBM` Shock-Index/ISS scorer (`M-05`), `Sarvam Saaras v3`/`Bulbul v2` + `Bhashini/IITM/TTS` + `IndicConformer-600M` (`M-06`), `PP-OCRv4` Indian ANPR (`M-07`), Gaussian face/plate detector (`F-14`). | Bounded empirical precision/recall (`96.4%` crash recall, `<0.1%` pothole FPR) · `5–28 ms` local inference. |
| **Software 3.0** *(Multimodal Foundation Models & Agentic Tool Orchestration)* | **`google-adk 2.17.1`** + **`google-genai 3.11.1`** (`Gemini 2.5 Flash` on Vertex AI `asia-south1`) | Secondary multi-frame obscured-crash verification (`entrapment`, `hazmat` placards, ditch run-offs), noisy code-mixed Odia/Tamil/Hindi slot extraction into typed Pydantic schemas, and structured MIST pre-arrival ER clinical summaries (`M-04`, `F-11`). | Schema-constrained (`response_schema`), never permitted to emit raw unverified medical advice (`R-01`). |

---

## 2. Complete Locked Technology Matrix (Pinned Versions, Licenses & Rejections)

Every dependency below is **100% permitted under CoERS Road Safety Hackathon 2027 FAQ #10 & #15** and pinned to exact verified December 2026 releases.

### 2.1 Frontend Web Console & Bystander Offline PWA

| Layer | Choice | Pinned Version | Karpathy Role & Why Chosen | Alternatives Rejected & Why | License |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Command, ER & SHO Console (`apps/web`)** | **Next.js (App Router) + React** | `15.1.3` / `19.0.0` | **SW 1.0 UI:** Server/client streaming views for Command Map, Hospital ER Desk (`F-10`), Police SHO `eDAR` Card (`F-07`), and Split-Screen Replay Simulator (`F-13`). | *Create React App* (deprecated); *Angular* (heavier bundle, slower map WebGL integration). | MIT |
| **Type Safety & Styling** | **TypeScript + Tailwind CSS + `shadcn/ui` + `Motion`** | `5.7.2` / `4.0.0` / `latest` / `12.0.1` | Implements `DESIGN.md` (`#FCFCFC` Day / `#0B0D12` Night Shift), high-contrast WCAG AAA ER alerts, and `60 FPS` spring bottom sheets. | *Material UI* (bloated CSS-in-JS runtime overhead on low-end tablets). | Apache-2.0 / MIT |
| **Geospatial Rendering** | **MapLibre GL JS + `pmtiles`** | `4.7.1` / `3.2.0` | Zero-API-key WebGL vector rendering of NH-16 blackspots, live `108` ambulance trajectories, 8-min pit-stop arcs, and `300m` `ATCS` green waves; works 100% offline from local `.pmtiles` (`R-10`). | *Google Maps JS / Mapbox GL v3* (proprietary API keys break offline judge reproducibility under CoERS Rule 03). | BSD-3-Clause |
| **Rakshak & Bystander PWA (`apps/rakshak-pwa`)** | **Vite + React + `vite-plugin-pwa` (Workbox)** | `6.0.5` / `19.0.0` / `0.21.1` | **Zero-install (`<4s` first load), 100% offline-first** runtime for `P-01` on ₹8,000 Snapdragon 680 Android devices (`F-03`, `F-04`, `F-05`, `F-08`). | *Native Play Store APK only* (`94%` bystander drop-off during a Golden-Hour emergency if forced to download a 60 MB app). | MIT |
| **On-Device Edge ML & Crypto (PWA)** | **`onnxruntime-web` (WASM SIMD) + `tweetnacl`** | `1.20.1` / `1.0.3` | Runs `85 KB` `M-03` `1D-TCN` crash classifier locally at `50 Hz` (`<2 ms`) and generates ephemeral `Ed25519` `Rah-Veer` keypairs offline (`F-08`). | *TensorFlow.js* (`4×` larger WASM payload); *WebCrypto Ed25519 alone* (inconsistent older Android WebView support vs audited `tweetnacl`). | MIT / Unlicense |

### 2.2 Backend Hot-Path (Rust) & Agentic AI / Vision Plane (Python)

| Layer | Choice | Pinned Version | Karpathy Role & Why Chosen | Alternatives Rejected & Why | License |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Safety-Critical Hot-Path (`crates/*`)** | **Rust + `axum` + `tokio` + `tower-http`** | `1.88.0` / `0.8.1` / `1.42.0` / `0.6.2` | **SW 1.0:** Zero-GC predictable tail latency for `:8081` `AIS-140` ingest (`<1.8 ms`), `:8082` survival solver (`<4.0 ms`), and SSE event fan-out (`<5 ms`). | *Node.js / Python asyncio on hot path* (GC pauses & GIL contention spike p99 latency under `40k/s` VLT packet bursts). | MIT / Apache-2.0 |
| **Rust Spatial, Crypto & Statutory PDF** | **`rstar` + `ed25519-dalek` + `rs_merkle` + `sha2` + `typst`** | `0.12.2` / `2.1.1` / `1.4.2` / `0.10.8` / `0.12.0` | In-memory R*-tree for `≤1.5 km` `Rakshak` lookup (`F-04`), constant-time `Ed25519` signatures (`F-08`), RFC 6962 `SHA-256` Merkle trees, and `<15 ms` `BSA 2023 Sec 63` statutory PDF rendering (`F-09`). | *Solidity / Polygon / Hyperledger* (gas fees, node sync latency, and wallet UX add zero legal weight over `BSA Sec 63` + `RFC 6962`; see `ADR-0005`); *wkhtmltopdf / Puppeteer* (`800 ms+` memory hog vs `15 ms` `Typst`). | MIT / Apache-2.0 |
| **Rust Native Edge Inference & DB** | **`ort` (ONNX Runtime) + `sqlx`** | `2.0.0-rc.9` / `0.8.2` | Compile-time SQL type checking against PostgreSQL `16` + PostGIS and native INT8 ONNX scoring inside Rust crates. | *Diesel* (weaker async PostGIS raw WKB ergonomics than `sqlx`). | MIT / Apache-2.0 |
| **Agentic AI Orchestrator (`services/agent-orchestrator`)** | **Python + `FastAPI` + `pydantic` + `uvicorn`** | `3.12.8` / `0.115.6` / `2.10.4` / `0.34.0` | **SW 2.0/3.0 Gateway (`:8080`):** Async typed contract layer hosting ADK agents, LangGraph clinical/statutory FSMs, and DPI protocol clients. | *Django / Flask* (sync WSGI overhead, weaker native OpenAPI `3.1.0` & async SSE support). | MIT / BSD-3 |
| **Multi-Agent & Clinical FSM Runtime** | **`google-adk` + `google-genai` + `langgraph` + `langchain`** | `2.17.1` / `3.11.1` / `1.3.4` / `1.7.0` | **SW 3.0 + SW 1.0 Guardrail (`ADR-0002`):** `google-adk 2.17.1` provides `ClassifierNode`, Gemini 2.5 Flash multimodal verification, Gemini Live streaming, and MCP/A2A tools; `langgraph 1.3.4` enforces checkpointed ATLS & `PM-RAHAT` state machines. | *CrewAI / AutoGen free-chat loops* (non-deterministic agent chatter risks life-threatening clinical hallucination `R-01` and `>8s` latency). | Apache-2.0 / MIT |
| **Vision Kinematics & ANPR (`services/vision-moi`)** | **`ultralytics` (`YOLO11s`) + `ByteTrack` + `opencv-python-headless` + `paddleocr` + `lightgbm`** | `8.3.50` / `4.10.0.84` / `2.9.1` / `4.5.0` | **SW 2.0 + SW 1.0 (`:8083`):** `M-01` crash/fire/rollover detection, `M-02` homography $\Delta v$ kinematics, `M-07` `PP-OCRv4` Indian plate recognition, in-RAM face/plate Gaussian redaction (`F-14`), and `M-05` `MIMIC-IV` acuity scoring. | *VLM-only video polling* (`3–6s` per frame, misses `150 ms` collision impulse $\Delta v$, `40×` higher cloud cost). | AGPL-3.0 (OSS compliant per CoERS Rule 01) / Apache-2.0 |

### 2.3 Multilingual Indic Voice, Data Stores, Cloud & India DPI Rails

| Layer | Choice | Pinned Version | Karpathy Role & Why Chosen | Alternatives Rejected & Why | License |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Indic Speech & Voice AI (`M-06`)** | **Opus Prompt Bank + Sarvam AI (`Saaras v3` / `Bulbul v2`) + MeitY `Bhashini` (`IndicConformer` + `Bhashini/IITM/TTS`) + `sherpa-onnx`** | `Opus 1.5` / `Sarvam API v2026` / `Dhruva ULCA v2` / `sherpa-onnx 1.10.35` | **3-Tier Voice (`ADR-0004`):** `<18 ms` 0%-hallucination outbound Odia/Tamil/Hindi ATLS instructions + code-mixed highway ASR online + `IndicConformer-600M` INT8 offline fallback. | *OpenAI Whisper-Large cloud-only* (poor noisy Odia code-mix accuracy vs Sarvam/Bhashini and fails completely offline). | BSD-3 / Sovereign API / Apache-2.0 |
| **Primary Spatial & ACID Database** | **Cloud SQL for PostgreSQL + `PostGIS`** | `PostgreSQL 16.6` / `PostGIS 3.4.3` | **SW 1.0 System of Record:** Spatial GiST queries, `SELECT ... FOR UPDATE SKIP LOCKED` trauma-bay soft-locks, and append-only `MerkleAuditLeaf` storage (`E-01..E-14`). | *MongoDB* (weaker spatial relational constraints and multi-table transactional pre-auth integrity). | PostgreSQL / GPL-2.0 |
| **Realtime State, Queue & WORM Storage** | **Firestore + Cloud Pub/Sub + GCS Object-Lock WORM** *(Local: Redis `7.4` + NATS `2.10` + MinIO)* | `GCP Managed (asia-south1)` | `<30 ms` real-time snapshot push to ER/ambulance tablets (`ADR-0003`), decoupled at-least-once event bus, and tamper-proof redacted clip retention (`BSA Sec 63`). | *Kafka* (heavy operational ZooKeeper/KRaft footprint for scale-to-zero hackathon & state deployment). | Apache-2.0 / Managed |
| **Road Routing Engine** | **`OSRM` (Open Source Routing Machine - MLD)** | `5.27.1` | Pre-contracted Odisha NH-16 road graph serving `$1 \times 18$` ambulance-to-hospital travel-time tables in `<1.2 ms` locally with zero external API quota. | *Google Routes API on hot loop* (`120 ms` network RTT + per-element billing prohibits `1,000`-run Monte-Carlo replay in `F-13`). | BSD-2-Clause |
| **Cloud & Sovereign Hosting** | **Google Cloud Run + Vertex AI + Secret Manager** | `asia-south1` (Mumbai) | 100% Indian data residency (`DPDP Act 2023`, `CERT-In`), scale-to-zero container economics, native IAM workload identity to Vertex AI Gemini 2.5 Flash. | *US-only PaaS hosts (Render US / Heroku)* (violate Indian health & police telemetry residency mandates). | Managed Cloud |
| **Auth & Cryptographic Identity** | **`Ed25519` (`ed25519-dalek` / `tweetnacl`) + OIDC JWT (`RS256`) + mTLS** | `RFC 8032` / `RFC 7519` / `TLS 1.3` | Zero-PII bystander proofs (`F-08`), Beckn `Authorization` headers for `e-RaktKosh` UHI (`nic2008:86906`), role-scoped JWTs for ER/SHO desks, and mTLS for state VLTD/`eDAR` webhooks. | *Mandatory SMS OTP for Bystanders* (fatal 45-second friction + PII exposure kills Good Samaritan participation). | Open Standards |
| **India Public & DPI Rails** | **CoERS (`eDAR`, `TPL`, `Sanjaya`, `RATH`, `VEERA`) + NHA (`TMS 2.0`, `ABDM HFR`, `e-RaktKosh` UHI) + `AIS-140` + `VAHAN` + `112/108`** | `2026 Current Specs` | Plugs directly into existing MoRTH, Odisha STA, and NHA production schemas rather than inventing isolated silos (`INTEGRATIONS.md`). | *Standalone consumer hospital directory* (untrusted by `PM-RAHAT` and Police SHOs). | Sovereign DPI |

---

## 3. Oxidized Developer, Build, Load & AI Eval Toolchain (`Rustyard 0.18.0`)

To guarantee sub-second incremental feedback across a polyglot Rust + Python + TypeScript monorepo, **CHAKADOLA** standardizes on the **`Rustyard 0.18.0`** oxidized developer toolchain - replacing legacy interpreted linters, package managers, and HTTP runners with Rust-native equivalents:

| Tool (`Rustyard 0.18.0` Suite) | Pinned Version | Replaces | Exact Role in CHAKADOLA CI & Local Workflow |
| :--- | :--- | :--- | :--- |
| **`just`** | `1.38.0` | `Makefile` / bash spaghetti | Unified cross-platform command runner (`just setup`, `just demo`, `just test`, `just load`, `just eval`, `just verify-merkle`) working identically on Windows PowerShell, macOS, and Linux. |
| **`uv`** | `0.5.11` | `pip` / `poetry` / `conda` | `10–50×` faster deterministic lockfile resolution (`uv.lock`) for `services/agent-orchestrator` (`Python 3.12`) and `services/vision-moi`. |
| **`ruff`** | `0.8.4` | `flake8` + `black` + `isort` | `<40 ms` Python linting, import sorting, and formatting across FastAPI, ADK, LangGraph, and YOLO pipelines. |
| **`biome` + `oxlint`** | `1.9.4` / `0.14.0` | `ESLint` + `Prettier` | `<80 ms` AST lint and formatting for `apps/web` (Next.js `15.1`) and `apps/rakshak-pwa` (Vite `6.0`). |
| **`cargo-nextest` + `clippy`** | `0.9.85` / `1.88.0` | Serial `cargo test` | Parallel process-isolated test execution + strict pedantic lint gates (`#![forbid(unsafe_code)]`) across `chakadola-ingestor`, `chakadola-router`, and `chakadola-crypto`. |
| **`watchexec`** | `2.2.1` | `nodemon` | Coordinated multi-service hot-reload watcher during local development. |
| **`hurl`** | `6.0.0` | Postman manual clicks | Declarative plain-text HTTP + JSONPath + latency-assertion contract tests (`tests/contract/*.hurl`) validating `API-01` through `API-18` against `api/openapi.yaml` (`assert duration < 15`). |
| **`oha`** | `1.5.0` | `JMeter` / `ab` | Rust TUI/CLI HTTP load generator verifying `>25,000 req/s` and `p99 < 2.0 ms` on `API-02` (`AIS-140` `$EPB`) and `<4.0 ms` on `API-05` (`CapacitatedSurvivalSolver`). |
| **`Playwright`** | `1.49.1` | Manual browser QA | End-to-end multi-tab Golden-Hour test (`Rakshak PWA offline -> 108 Route -> ER Soft-Lock -> Police SHO 1-tap PM-RAHAT -> BSA Sec 63 PDF`). |
| **`Promptfoo`** | `0.103.0` | Ad-hoc prompt tweaks | Automated red-team & clinical safety evaluation (`ai/evals/promptfooconfig.yaml`) asserting **0% medical hallucination (`R-01`)** across 200 noisy Odia/Tamil/Hindi/English crash transcripts. |

### Runtime vs. Dev-Time Isolation Principle
`Rustyard 0.18.0` tools (`just`, `uv`, `ruff`, `biome`, `oxlint`, `oha`, `hurl`, `watchexec`) exist **exclusively in dev/CI stages** and are stripped from final multi-stage production container images:
- Rust services (`:8081`, `:8082`) compile to static binaries deployed inside **`gcr.io/distroless/cc-debian12:nonroot`** (`<28 MB` image, zero shell, zero package manager, minimal CVE surface).
- Python services (`:8080`, `:8083`) copy only frozen `.venv` wheels produced by `uv sync --frozen --no-dev` into **`python:3.12-slim-bookworm`** running as non-root `uid=65532`.

---

## 4. Ecosystem & CoERS / Google Cloud Alignment

| Ecosystem Pillar | Technologies Used | Strategic Value for Odisha & CoERS Post-Hackathon Pilot (`Rule 04`) |
| :--- | :--- | :--- |
| **IIT Madras CoERS & MeitY Indic Stack** | `eDAR` / `iRAD` schema, `CoERS TPL` (`tpl.coers.in`), `Sanjaya` & Odisha `RATH` GeoJSON, `VEERA` extrication trigger, **MeitY `Bhashini` (`Bhashini/IITM/TTS` - IIT Madras Speech Lab!)** | Direct native compatibility with Prof. Venkatesh Balasubramanian's CoERS stack and IIT Madras Indic TTS research - ready to plug into Odisha's existing `RATH` & `eDAR` rollout on Day 1. |
| **Google Cloud & Agentic AI Stack** | **Google ADK `2.17.1`**, **`google-genai 3.11.1`**, **Gemini 2.5 Flash & Gemini Live** on **Vertex AI (`asia-south1` Mumbai)**, **Cloud Run**, **Cloud SQL PostGIS**, **Firestore**, **Pub/Sub**, **GCS WORM** | Enterprise sovereign hosting in Mumbai with scale-to-zero economics (`<₹1.95` cloud + AI cost per verified crash incident; see `COST.md`). |
| **Indian Sovereign DPI & Sarvam AI** | **NHA `TMS 2.0` (`PM-RAHAT` S.O. 2489(E))**, **`ABDM HFR`**, **`e-RaktKosh` UHI (`nic2008:86906`)**, **`AIS-140`**, **`VAHAN`**, **Sarvam AI (`Saaras v3` / `Bulbul v2`)** | Solves Odisha's documented October 2026 `eDAR ↔ PM-RAHAT` police delay crisis while empowering `30,000+` Odia-speaking `Rakshaks`. |
