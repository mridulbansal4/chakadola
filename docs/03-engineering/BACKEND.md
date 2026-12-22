# BACKEND ARCHITECTURE (`crates/*` & `services/*`) - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Staff Systems, Rust Hot-Path & Agentic AI Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](./ARCHITECTURE.md) · [DATA_MODEL](./DATA_MODEL.md) · [API_SPEC](./API_SPEC.md) · [PERFORMANCE](./PERFORMANCE.md) · [SECURITY_ARCHITECTURE](../06-security-compliance/SECURITY_ARCHITECTURE.md)

> [!IMPORTANT]
> **Shipped MVP Implementation Note (CoERS Rule 03 Parity - Synced with `docker-compose.yml` & `BENCHMARKS.md`):**
> In the live repository build (`docker compose up --build -d` / `just demo`, `DPI_ADAPTER_MODE=sandbox_local`), services bind strictly to: **`orchestrator` (`:8080`)**, **`ingestor` (`:8081` HTTP + `:9140` TCP)**, **`router` (`:8082`, linking `chakadola-crypto` in-process)**, **`vision` (`:8083`, `YOLO11n` ONNX + `M-02b DashcamCrashNet` + `RapidOCR`)**, **`web` (`:3000`)**, **`rakshak-pwa` (`:3001`)**, and **`postgis` (`:5432`)** (no external `Redis`, `OSRM`, or `Typst` binary required - `chakadola-crypto` renders statutory `BSA 2023 Sec 63` PDF 1.4 in-process in **`114 µs`** with zero external dependencies). References below to `OSRM` containers, `Redis 7`, `YOLO11s` TensorRT, or `Typst` reflect the initial v0.1 architecture blueprint / Phase-2 scale targets.

---

## 1. Polyglot Systems Split: Why Rust + Python

During Minutes `0` to `60` of a highway crash, **two completely different compute regimes** collide:
1. **Deterministic Sub-5ms Cyber-Physical Hot Paths (Rust `1.88+`):** Parsing `10,000+` `AIS-140` vehicle telemetry packets/sec (`F-02`), solving constrained non-linear trauma routing across `OSRM` travel-time matrices + live `CoERS TPL` + `e-RaktKosh` capacity (`F-06`), minting `Ed25519` Zero-PII `Rah-Veer` proofs (`F-08`), and sealing RFC 6962 `SHA-256` Merkle trees + `BSA 2023 Section 63` statutory PDFs via `typst` (`F-09`). Python GIL jitter or LLM hallucinations are **unacceptable** here.
2. **Multimodal Perception & Checkpointed Clinical/Statutory Orchestration (Python `3.12` via `uv`):** Running `YOLO11s` INT8 + `ByteTrack` + IPM homography kinematics (`F-01`), **Google ADK `2.17.1`** (`Gemini 2.5 Flash` secondary video verification & live copilot, `F-11`), **LangGraph `1.3.4`** PostgreSQL-checkpointed ATLS triage & `PM-RAHAT` `S.O. 2489(E)` compliance state machines (`F-05`, `F-07`), and **Sarvam AI + MeitY Bhashini** Indic voice adapters.

```mermaid
flowchart TB
    subgraph Edge["Crash Signal Plane"]
        RTSP["NH-16 RTSP / CADP Clip"]
        VLT["AIS-140 VLT TCP & 160B SMS"]
        PWA["Rakshak Offline PWA / 2G SMS"]
    end

    subgraph RustWorkspace["Rust Workspace (Cargo / Rustyard 0.18.0)"]
        Ingest["crates/chakadola-ingestor\nAxum 0.8 + Tokio 1.42\nAIS-140 Parser + R-Tree + SSE Bus"]
        Router["crates/chakadola-router\nCapacitated TPL + e-RaktKosh\n8-Min Pit-Stop Survival Solver"]
        Crypto["crates/chakadola-crypto\ned25519-dalek + rs_merkle\n+ Typst BSA Sec 63 PDF"]
    end

    subgraph PythonServices["Python Services (uv + FastAPI 0.115)"]
        Vision["services/vision-moi\nYOLO11s INT8 + ByteTrack\nIPM Δv + PP-OCRv4 + Face Blur"]
        Orch["services/agent-orchestrator\ngoogle-adk 2.17.1 + langgraph 1.3.4\nSarvam / Bhashini / Gemini Live"]
    end

    subgraph State["Data & Geospatial Plane (asia-south1 / Docker)"]
        PG[("PostgreSQL 16 + PostGIS 3.4\nEntities E-01..E-14 + LangGraph Checkpoints")]
        Redis[("Redis 7 / In-Mem Broadcast\nSSE Ring Buffer + Idempotency Locks")]
        OSRM["OSRM NH-16 Graph\nLocal Sub-ms Matrix"]
    end

    RTSP --> Vision
    Vision -->|API-01 HTTP/UDS| Ingest
    VLT -->|API-02 TCP:9140 / HTTP| Ingest
    PWA -->|API-03 HTTPS / SMS Webhook| Ingest

    Ingest <-->|In-process / gRPC / HTTP| Router
    Ingest <-->|In-process / HTTP| Crypto
    Ingest -->|Incident Event Trigger| Orch
    Orch -->|API-05 Route Request| Router
    Orch -->|API-12..14 Sign & Seal| Crypto

    Router --> OSRM
    Ingest --> PG
    Ingest --> Redis
    Orch --> PG
```

| Scope | Backend Execution Footprint |
| :--- | :--- |
| **MVP (Hackathon Live - `just demo`)** | 7-container `docker-compose.yml` stack: `crates/chakadola-ingestor` (`:8081` + raw `AIS-140` TCP `:9140`), `crates/chakadola-router` + embedded `chakadola-crypto` (`:8082`, `114 µs` zero-dep Rust PDF 1.4), `services/agent-orchestrator` (`:8080`), `services/vision-moi` (`:8083`), `apps/web` (`:3000`), `apps/rakshak-pwa` (`:3001`), and `PostGIS 16-3.4` (`:5432`). Runs 100% offline in `DPI_ADAPTER_MODE=sandbox_local` (zero API keys) or linked to Vertex AI `asia-south1` + Sarvam/Bhashini in `hybrid_live_ai`. |
| **v1 (Production Pilot - GCP `asia-south1` Mumbai)** | Cloud Run microservices behind Cloud Armor WAF, Cloud SQL PostgreSQL `16` HA (`PostGIS 3.4`), Memorystore Redis, Cloud Pub/Sub durable event bus, Cloud Storage WORM bucket (object retention lock for `BSA Sec 63` evidence), and Cloud KMS HSM-backed signing keys. |

---

## 2. Rust Workspace Crates (`crates/*`)

Workspace root `Cargo.toml` pins `edition = "2024"` (`rustc 1.88+`), `tokio = "1.42"`, `axum = "0.8"`, `serde = "1.0"`, `sqlx = "0.8"`, `tracing = "0.1"`, `thiserror = "2.0"`.

### 2.1 `crates/chakadola-ingestor` - High-Speed Telemetry Ingress, Geo-Deduplication & SSE Bus
Handles `API-01`, `API-02`, `API-03`, `API-06`, and `API-18` (`p99 < 2.0 ms`).

```text
crates/chakadola-ingestor/src/
├── lib.rs
├── main.rs                 # Unified Axum 0.8 HTTP (:8080) + Tokio TCP (:9140) server entrypoint
├── ais140/
│   ├── parser.rs           # Zero-copy nom/winnow parser for Odisha STA AIS-140 $PVT & $EPB ASCII frames
│   ├── checksum.rs         # CRC-16 / XOR frame integrity & IMEI allowlist verifier
│   └── sms_160.rs          # Base64url + CRC8 decoder for 160-byte 2G GSM fallback payloads (F-03 / F-16)
├── fusion/
│   ├── dedup.rs            # Spatio-temporal incident fusion (150m radius × 90s window -> single E-01 CrashIncident)
│   └── rakshak_rtree.rs    # rstar 0.12 R*-tree in-memory spatial index for <0.2ms nearest-3 Rakshak lookup (F-04)
├── sse/
│   └── bus.rs              # Lock-free tokio::sync::broadcast + 4096-slot replay ring buffer (API-18, <5ms fan-out)
└── middleware/
    ├── auth.rs             # RBAC/ABAC JWT + mTLS / HMAC webhook verifier
    └── idempotency.rs      # Redis/DashMap 24h Idempotency-Key atomic response cache
```

- **Exact `AIS-140` Frame Support (`F-02`):** Parses MoRTH/ARAI `AIS-140` Emergency Packet (`$EPB,EMR,<IMEI>,NM,<DDMMYYYY>,<HHMMSS>,<Lat>,N,<Lon>,E,<Alt>,<Speed>,<VRN>,<Checksum>*`) and Normal/Alert `$PVT` frames (`Alert ID 10` Emergency Button, `Alert ID 19` Tilt/Rollover/Impact, `Alert ID 13` Harsh Braking $\Delta v$ spike, `Alert ID 3` Main Battery Disconnect post-impact).
- **Multi-Sensor Entropy Fusion (`R-05` Anti-Fraud):** When an `AIS-140` `$EPB` packet, an RTSP `MOI` detection (`API-01`), and a `Rakshak` PWA `IMU+Acoustic` trigger (`API-03`) occur within `150 meters` and `90 seconds`, `dedup.rs` merges them into a single `CrashIncident` (`E-01`), appending each source to `trigger_sources[]` and elevating cryptographic confidence to `HIGH_MULTI_SENSOR` (`>= 2` orthogonal physical proofs).

### 2.2 `crates/chakadola-router` - Capacitated `CoERS TPL` + `e-RaktKosh` Survival Solver
Handles `API-05`, `API-07`, `API-08`, `API-09`, and `API-15` (`p99 < 5.0 ms` across `18` NH-16 hospitals; `< 12 ms` across `500` state facilities).

```text
crates/chakadola-router/src/
├── lib.rs
├── model.rs                # Syndromic Injury Vector s_hat = [p_airway, p_hemorrhage, p_tbi, p_spine, p_entrapment]
├── tpl_state.rs            # Live HospitalFacilityTPL (E-05) + BloodStockSnapshot (E-06) + Soft-Lock ledger
├── osrm_client.rs          # Persistent keep-alive table/route query against local NH-16 OSRM engine
├── solver.rs               # Capacitated survival probability maximizer + counterfactual Euclidean scorer
└── pitstop.rs              # Hard Two-Tier "8-Min Airway Stabilize-and-Roll" Pit-Stop rule (R-02)
```

- **Clinical Objective Function (`M-08`):** Instead of minimizing drive time $\min_h T(x, h)$, `solver.rs` maximizes **Expected 24-Hour Trauma Survival** $S(h \mid \hat{\mathbf{s}})$:
  $$S(h \mid \hat{\mathbf{s}}) = \prod_{k \in \{\text{Airway, Bleed, TBI, Ortho}\}} \exp\!\left(-\lambda_k(\hat{s}_k) \cdot T_{\text{definitive}}(x, h, k)\right) \cdot \mathbb{I}_{\text{cap}}(h, \hat{\mathbf{s}})$$
  where $\mathbb{I}_{\text{cap}}(h, \hat{\mathbf{s}})$ enforces hard clinical readiness gates (`GCS <= 8` / high `p_tbi` requires `ct_functional == true && neurosurgeon_on_call == true && icu_ventilators_free >= 1`; `p_hemorrhage >= 0.6` requires `o_neg_prbc_units >= 2` or group-compatible `PRBC >= 4` in `BloodStockSnapshot` `E-06`). If a facility fails capability, $T_{\text{definitive}}$ accurately adds Odisha's empirical **`+38 min` double-transfer penalty** (`11 min` ER assessment + `27 min` secondary referral lag), mathematically proving why bypassing an unequipped PHC saves lives.
- **The Two-Tier "8-Min Airway Stabilize-and-Roll" Pit-Stop Constraint (`R-02`):**
  If `airway_status == OBSTRUCTED` or `shock_index_est >= 1.3` AND travel time to the optimal Level-1 `TPL` center $T(x, h^*) > 20\text{ min}$, `pitstop.rs` evaluates intermediate `PM-RAHAT` stabilization CHCs/SDHs $h_{\text{pit}}$ along the corridor. If $T(x, h_{\text{pit}}) \le 12\text{ min}$ and total detour $\Delta T \le 9\text{ min}$, the solver emits a **Two-Leg Dispatch (`E-08.stabilize_pitstop_hfr`)**: pre-alerting $h_{\text{pit}}$ for an **8-minute BVM/supraglottic airway + TXA/tourniquet pit-stop while holding the `108 ALS` ambulance engine-running at the bay door**, while simultaneously locking the definitive CT/OT bay at $h^*$.
- **Atomic 30-Minute Trauma-Bay & Blood Soft-Lock (`API-08`):** Winning route invocation places a TTL `30 min` reservation decrementing virtual `icu_ventilators_free` and soft-reserving `2` `O-Neg PRBC` units so three simultaneous highway ambulances never herd-stampede a single ICU bed.

### 2.3 `crates/chakadola-crypto` - Zero-PII `Ed25519` `Rah-Veer`, RFC 6962 Merkle & `Typst` `BSA Sec 63` Engine
Handles `API-12`, `API-13`, and `API-14` (Merkle append `< 0.3 ms`; `Typst` statutory PDF compile `< 45 ms`).

```text
crates/chakadola-crypto/src/
├── lib.rs
├── rah_veer.rs             # ed25519-dalek 2.1 Zero-PII Proof-of-Assistance (PoA) handshake & PFMS claim verifier
├── merkle.rs               # rs_merkle 1.4 RFC 6962 SHA-256 append-only tree (0x00 leaf / 0x01 internal domain sep)
└── bsa_sec63_pdf.rs        # Embedded Typst library/CLI compiler rendering statutory BSA 2023 Sec 63 Part A & B PDF
```

- **Defeating the `Rah-Veer` Clause 7.1 PII Trap (`F-08`):**
  1. Bystander's `apps/rakshak-pwa` generates an ephemeral keypair `(pk_B, sk_B)` in IndexedDB (`sk_B` never leaves phone).
  2. When `108` EMT (`P-02`) arrives within `50m` of the crash geohash, EMT scans the bystander's dynamic QR (or WebBluetooth GATT characteristic) containing `(incident_id, pk_B, t_assist_start, sig_B)` and countersigns with the hardware/session EMT key `sk_EMT`.
  3. `rah_veer.rs` verifies both `Ed25519` signatures and records **only `SHA-256(pk_B)`** (`ephemeral_pubkey_hash` in `E-10`) on the police `eDAR` dossier. Police (`P-04`) get cryptographic proof a real bystander assisted on-scene, **with zero name, phone number, or home address in police files**.
  4. Once the hospital CMO certifies major trauma admission on `TMS 2.0`, the bystander submits a signed selective claim directly to the District Magistrate / PFMS DBT endpoint (`API-13`) proving ownership of `sk_B` corresponding to `H(pk_B)` to receive the **₹25,000 `Rah-Veer` reward**.
- **Instant `BSA 2023 Section 63(4)(c)` Statutory Certificate via `Typst` (`F-09`):**
  Every lifecycle transition (`T0 Crash Detected -> T1 Rakshak Mobilized -> T2 ATLS Triage -> T3 TPL Route Locked -> T4 108 Handover -> T5 Hospital ER Arrival -> T6 SHO eDAR Approved`) appends an RFC 6962 leaf (`E-12`). `bsa_sec63_pdf.rs` invokes `typst` (`Rustyard 0.18.0` toolchain) over `templates/bsa_2023_section_63_schedule.typ` to compile a court-admissible **Bharatiya Sakshya Adhiniyam, 2023 Section 63 (Schedule Part A & Part B) Electronic Evidence Certificate** containing device metadata, NTP stratum sync status, `SHA-256` payload digests, Merkle inclusion path, and QR verification URL in **`< 45 ms`** (vs. `900+ ms` headless Chromium bloat).

---

## 3. Python Microservices (`services/*`)

Managed via **`uv` (`Rustyard 0.18.0`)** with workspace lockfile `uv.lock`, Python `3.12`, `ruff`, and `mypy --strict`.

### 3.1 `services/vision-moi` - Roadside Kinematics, ANPR & On-Edge DPDP Redaction (`F-01`, `F-14`)

```text
services/vision-moi/
├── pyproject.toml          # ultralytics 8.3, onnxruntime-gpu/cpu, opencv-python-headless 4.10, paddleocr, fastapi
└── src/vision_moi/
    ├── main.py             # FastAPI worker + RTSP / CADP stream supervisor
    ├── detector.py         # YOLO11s INT8 ONNX/TensorRT inference (vehicles, 2W riders, pedestrians, fire/smoke)
    ├── kinematics.py       # ByteTrack multi-object tracking + OpenCV 4.10 4-point IPM Homography Δv & rollover
    ├── anpr.py             # PP-OCRv4 Indian license plate extractor on offending fleeing vehicle (hit-and-run MVAF)
    └── privacy_guard.py    # In-RAM Gaussian blur (σ=21) on non-involved faces/plates BEFORE disk/GCS write (DPDP Sec 7f)
```

- **Physics-Grounded `MOI` Extraction (`M-01`, `M-02`):** Converts bounding-box ground-contact centroids $(u, v)$ to highway metric coordinates $(X, Y)$ in meters using calibrated lane-width (`3.5m` NH-16 IRC standard) homography matrix $\mathbf{H}$. Triggers an incident candidate when pre-impact kinetic motion is followed by $\Delta v \ge 25\text{ km/h}$ within `< 400 ms`, rider-to-bike centroid divergence (`ejection_flag`), aspect-ratio inversion (`rollover_flag`), `fire_smoke_flag`, or post-impact carriageway stall `> 6.0 s`.
- **Zero Unredacted Disk Writes (`F-14`):** Raw decoded `numpy` RGB frames live strictly in volatile RAM ring buffers; `privacy_guard.py` blurs bystander faces and uninvolved plates in-memory prior to encoding the `5-second` pre/post-crash MP4 clip and computing its `SHA-256` digest (`E-02`).

### 3.2 `services/agent-orchestrator` - Google ADK `2.17.1` + LangGraph `1.3.4` (`F-05`, `F-07`, `F-11`, `F-15`)

```text
services/agent-orchestrator/
├── pyproject.toml          # fastapi 0.115, google-adk 2.17.1, google-genai 3.11.1, langgraph 1.3.4,
│                           # langgraph-checkpoint-postgres, pydantic 2.10, httpx
└── src/agent_orchestrator/
    ├── main.py             # FastAPI router: API-04, API-10, API-11, API-16, API-17
    ├── adk_agents/
    │   ├── crash_verifier.py   # Google ADK 2.17.1 Agent + Gemini 2.5 Flash (Vertex AI asia-south1):
    │   │                       # inspects 4 keyframes to filter shadows/glare, detect entrapment/hazmat
    │   └── er_copilot.py       # ADK structured clinical handoff brief generator for Dr. Ipsita (P-03)
    ├── graphs/
    │   ├── atls_triage_fsm.py  # LangGraph 1.3.4 deterministic 4-node ATLS/START state machine (ZERO free-gen advice!)
    │   └── pm_rahat_bridge.py  # LangGraph 1.3.4 statutory S.O. 2489(E) Clauses 6.3-7.9 lifecycle + T+18h DC escalation
    ├── voice/
    │   ├── opus_bank.py        # Deterministic <18ms pre-recorded Odia/Tamil/Hindi/English ATLS prompt selector
    │   ├── sarvam_adapter.py   # Sarvam AI Saaras v3 STT + Bulbul v2 TTS client (primary Indic low-latency)
    │   ├── bhashini_adapter.py # MeitY Bhashini ULCA pipeline (IndicConformer ASR + Bhashini/IITM/TTS fallback)
    │   └── local_onnx_stt.py   # Offline sherpa-onnx IndicConformer-600M INT8 fallback when WAN is severed
    └── exporters/
        └── sanjaya_rath.py     # RFC 7946 GeoJSON MOI + Clinical Outcome delta exporter (API-16, F-15)
```

#### Hard Clinical Safety Invariant in `atls_triage_fsm.py` (`R-01`)
LLMs **never** synthesize outbound medical advice. The LangGraph graph transitions strictly across `NODE_SCENE_SAFETY -> NODE_AIRWAY_RESPONSIVENESS -> NODE_MASSIVE_HEMORRHAGE -> NODE_ENTRAPMENT_SPINE -> NODE_DISPATCH_LOCK`. At every node:
1. Outbound speech is selected **by deterministic enum ID** from clinician-verified Opus audio files (`PROMPT_OR_HELMET_DO_NOT_REMOVE`, `PROMPT_OR_DIRECT_PRESSURE_CLOTH`, `PROMPT_OR_RECOVERY_LATERAL`).
2. Inbound noisy highway speech from `Rakshak` Bikash (`P-01`) is transcribed via Sarvam `Saaras v3` / Bhashini `IndicConformer` and parsed into a **strict Pydantic boolean/enum slot schema** (`airway_clear: bool | Literal["UNKNOWN"]`, `severe_bleed: bool`, `victim_conscious: bool`, `trapped_under_vehicle: bool`). If confidence `< 0.72`, the FSM falls back immediately to `64px` `YES / NO / REPEAT` tactile pill buttons.

#### Statutory `PM-RAHAT` Gazette `S.O. 2489(E)` Graph (`pm_rahat_bridge.py`, `F-07`)
Implements the exact statutory timers that caused India's **19.3% police-timeout loss**:
1. **`INGEST_DOSSIER`:** Bundles multi-sensor Merkle root (`E-01`), redacted crash keyframes (`E-02`), and `VAHAN` VRN insurance lookup into one of the 3 statutory **Motor Vehicle Accident Fund (`MVAF`, Sec 164B)** buckets: `INSURED_VEHICLE`, `HIT_AND_RUN`, or `UNINSURED_VEHICLE`.
2. **`PROVISIONAL_STABILIZATION_UNLOCK`:** Immediately unlocks pre-hospital & ER stabilization code for `TMS 2.0` (`E-11`) while starting the statutory **24-hour (`non-life-threatening`) / 48-hour (`life-threatening ISS >= 15`)** countdown clock (`deadline_24h_48h_utc`).
3. **`SHO_90S_ONE_TAP_PUSH`:** Pushes the pre-filled cryptographic evidence card to the jurisdictional Police Station SHO (`Inspector R. K. Patra`, `P-04`). One tap (`API-11`) mints/links the `eDAR Victim ID`, sealing full **₹1,50,000 / 7-day** surgical cashless cover in **`< 5 minutes`** instead of `24+ hours`.
4. **`ESCALATION_WATCHDOG`:** Durable LangGraph timer fires automatic escalation alerts at `T + 6h` (Circle Inspector / SDPO), `T + 12h` (SP Traffic), and `T + 18h` (District Collector / DRSC Chair emergency override per Odisha's Oct 2026 directive) so **0% of genuine crash victims ever hit the 24h `TMS 2.0` cliff**.

---

## 4. Inter-Service Contracts, Resilience & Idempotency

| Contract Boundary | Transport & Schema | Timeout | Retry & Circuit Breaker Policy |
| :--- | :--- | :--- | :--- |
| `vision-moi` → `chakadola-ingestor` (`API-01`) | HTTP/1.1 Keep-Alive JSON (`KinematicMOIEvidence`) | `250 ms` | 3 retries (`25ms, 75ms, 200ms` jitter); local SQLite spool if ingestor restarts. |
| `agent-orchestrator` → `chakadola-router` (`API-05`) | Internal HTTP JSON (`RouteSolveRequest`) | `80 ms` | 2 fast retries (`10ms`); fallback to cached PostGIS `ST_DistanceSphere` + last-known `TPL` snapshot if `OSRM` container is unreachable. |
| `agent-orchestrator` → Vertex AI `Gemini 2.5 Flash` | `google-genai 3.11.1` HTTPS (`asia-south1`) | `3,500 ms` | Circuit breaker opens after 3 consecutive `>3.5s` timeouts; system proceeds uninterrupted on deterministic `YOLO11s` + `ATLS FSM` path (**LLM is never a single point of failure for ambulance dispatch!**). |
| `agent-orchestrator` → Sarvam AI → Bhashini → Local ONNX | Cascading Voice Adapter Chain | `900 ms` | Automatic `<900 ms` failover: `Sarvam Saaras/Bulbul` → `MeitY Bhashini IITM` → `Local sherpa-onnx IndicConformer + Pre-cached Opus`. |
| External Mutations (`API-01..15`) | REST JSON + `Idempotency-Key` UUIDv7 | `2,000 ms` | Atomic 24h Redis/DashMap lock keyed by `(actor_sub, endpoint, Idempotency-Key)` preventing duplicate `108` dispatches or double blood soft-locks on flaky 2G retries. |

---

## 5. Authentication & Authorization Model (RBAC + ABAC)

CHAKADOLA balances **zero-friction emergency ingestion** for dying/bleeding citizens with **cryptographic accountability** for medical, police, and financial actions:

| Role / Actor | Auth Mechanism (MVP / v1) | ABAC Attribute Scope & Permitted Endpoints |
| :--- | :--- | :--- |
| **Anonymous Bystander / `Rakshak` (`P-01`, `P-05`)** | Ephemeral device capability token + `Ed25519` PoA keypair + rate-limited IP/Cell-LAC proof | Can trigger `API-03` (`mobile-sos`), converse on incident-scoped `API-04` (`triage/voice`), initiate `API-12` (`poa-handshake`), and submit `API-13` (`verify-claim`). **Zero read access to other incidents.** |
| **Roadside Edge Camera / `AIS-140` VLT Gateway** | Per-device HMAC-SHA256 (`X-Chakadola-Sig`) / mTLS (v1) + IMEI registry | Scoped strictly to `API-01` (`rtsp-moi`) and `API-02` (`ais140`) for registered highway corridor assets. |
| **`108 EMAS` EMT & Pilot (`P-02`)** | Signed JWT (`role=EMT`, `unit_id=OD-108-ALS-042`) | Scoped to assigned `incident_id`: countersign bystander `Rah-Veer` QR (`API-12`), request `300m` `ATCS` green wave (`API-15`), stream cab telemetry. |
| **Hospital ER CMO / `PM-RAHAT` Desk (`P-03`)** | Signed JWT / ABDM HPR OIDC (`role=ER_CMO`, `hfr_id=IN-OD-HFR-...`) | ABAC locked to **own `hfr_id` only**: update `TPL` shift heartbeat (`API-07`), acknowledge ER pre-alert (`API-08`), trigger `PM-RAHAT` dossier (`API-10`). |
| **Jurisdictional Police SHO (`P-04`)** | Signed JWT / JanParichay (`role=POLICE_SHO`, `ps_code=OD-KHD-PS04`) | ABAC locked to **own `jurisdiction_ps_code`**: view redacted crash proof (`SHA-256(pk_B)` only - never bystander PII!) and execute `API-11` (`police-approve`) + `API-14` (`merkle-proof` / `BSA Sec 63` PDF). |
| **DRSC / CoERS / Judge Auditor** | Signed JWT (`role=AUDITOR_SIM`) | Read-only mesh telemetry (`API-18`), anonymized `Sanjaya`/`RATH` GeoJSON export (`API-16`), and deterministic Replay Simulator (`API-17`). |

---

## 6. Standardized RFC 9457 Problem Details Error Envelope

All Rust (`Axum`) and Python (`FastAPI`) services return identical **RFC 9457 (`application/problem+json`)** errors including `trace_id` for instant cross-service debugging:

```json
{
  "type": "https://chakadola.coers.in/errors/pm-rahat-jurisdiction-mismatch",
  "title": "Police Station Jurisdiction Mismatch",
  "status": 403,
  "detail": "Officer ps_code OD-CTC-PS01 is not authorized to sign eDAR Victim ID for incident inc_01JFD8K92M located in OD-KHD-PS04 (Tangi PS).",
  "instance": "/api/v1/pm-rahat/case_01JFD8M10Q/police-approve",
  "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736",
  "timestamp_utc": "2026-12-18T15:04:12.418Z"
}
```
