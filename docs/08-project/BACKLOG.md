# ATOMIC EXECUTION BACKLOG (`TASK-01` to `TASK-42`) — CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA (`ଚକାଡୋଳା`)** · Competition: **IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027** (`Unstop #1849206`, Theme 03) · Owner: Ralph Loop Task Architect & Technical Program Lead · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [SKILLS_AND_EXECUTION_PLAYBOOK](../00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md) · [USER_STORIES](../01-product/USER_STORIES.md) · [FEATURES](../01-product/FEATURES.md) · [TESTING](../03-engineering/TESTING.md) · [TEAM](./TEAM.md)

---

## 1. Dual-Mode Backlog Architecture (GitHub Issues + `/ralph-loop` `.agent/tasks.json`)

Every work item in **CHAKADOLA** is sliced into an **atomic, fresh-context-safe engineering unit** (`≤ 2–4 hours` human time / `1` autonomous `/ralph-loop` iteration) so:
1. **GitHub Issues / Project Board Ready:** Each `TASK-XX` block includes exact **Epic**, **Feature (`F-01..F-16`)**, **User Story (`US-01..US-24`)**, **API (`API-01..API-18`)**, **Owner Role (`Lead 1..4`)**, **T-Shirt Estimate (`S` ≤2h · `M` 3–4h · `L` 5–6h)**, **Hackathon Hour Window**, and **Dependencies** (`gh issue create` script included below).
2. **`@pageai/ralph-loop` (`v3.3.1`) Native:** Every task defines explicit **`steps`** and a **100% deterministic CLI `pass` verification gate** returning exit code `0` before the agent commits and emits `<promise>TASK-XX:DONE</promise>`.

### Summary Across 7 Epics (`42` Atomic Tasks · `100%` Feature Coverage `F-01..F-16`)

| Epic ID | Epic Title | Tasks | Mapped Features | Phase | Lead Owner(s) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`EPIC-01`** | Polyglot Foundation, `Rustyard` Oxidation, PostGIS & Odisha NH-16 Seed Pack | `TASK-01` – `TASK-05` (`5`) | Foundation (`E-01..E-14`) | Phase 0 (`H00–H04`) | Lead 1 + Lead 4 |
| **`EPIC-02`** | Rust Hot-Path Crates (`chakadola-ingestor`, `chakadola-router`, `chakadola-crypto`) | `TASK-06` – `TASK-12` (`7`) | `F-02`, `F-04`, `F-06`, `F-08`, `F-09`, `F-12` | Phase 1 (`H04–H14`) | Lead 1 |
| **`EPIC-03`** | Edge Vision `MOI` Kinematics, DPDP Face-Blur & `1D-TCN` Audio/IMU Crash Engine | `TASK-13` – `TASK-18` (`6`) | `F-01`, `F-03`, `F-14`, `F-16` | Phase 2 (`H06–H18`) | Lead 2 |
| **`EPIC-04`** | `Google ADK 2.17.1` + `LangGraph 1.3.4`, 3-Tier Indic Voice & `PM-RAHAT` Bridge | `TASK-19` – `TASK-25` (`7`) | `F-05`, `F-07`, `F-10`, `F-11`, `F-15` | Phase 3 (`H08–H22`) | Lead 3 |
| **`EPIC-05`** | Next.js `15.1` Sarvam×Gemini Command Console & Split-Screen Survival Simulator | `TASK-26` – `TASK-31` (`6`) | `F-07`, `F-10`, `F-12`, `F-13` | Phase 4 (`H14–H28`) | Lead 4 |
| **`EPIC-06`** | Offline `Rakshak` Mobile PWA (`<12 MB`), 2G-SMS Cascade & Zero-PII `Rah-Veer` QR | `TASK-32` – `TASK-36` (`5`) | `F-03`, `F-04`, `F-05`, `F-08` | Phase 5 (`H18–H32`) | Lead 4 + Lead 2 |
| **`EPIC-07`** | `hurl` + `Playwright` Full-Loop QA, GCP Mumbai Deploy & Unstop `#1849206` Ship | `TASK-37` – `TASK-42` (`6`) | All `F-01..F-16` (`R-01..R-12`) | Phase 6–7 (`H32–H48`) | All Leads (`1–4`) |

---

## 2. Epic-by-Epic Atomic Task Specifications (`TASK-01` to `TASK-42`)

---

### `EPIC-01`: Polyglot Foundation, `Rustyard` Oxidation, PostGIS & Odisha NH-16 Seed Pack (`Phase 0`)

#### `TASK-01` — Scaffold Polyglot Workspace (`Cargo` + `uv` + `pnpm`) & Oxidized `justfile`
- **Feature / Story:** Workspace Foundation (`CoERS Rule 03`) · **Owner:** `Lead 1 (Rust & Infra)` · **Estimate:** `S (2h)` · **Window:** `H00–H02` · **Depends On:** None
- **Steps:**
  1. Create root `Cargo.toml` workspace (`crates/chakadola-ingestor`, `crates/chakadola-router`, `crates/chakadola-crypto`) with `rust-version = "1.88"` and workspace lints (`clippy::unwrap_used = "deny"`).
  2. Create `pnpm-workspace.yaml` (`apps/web`, `apps/rakshak-pwa`, `packages/design-tokens`, `packages/shared-schemas`) and `uv` workspace `pyproject.toml` (`services/agent-orchestrator`, `services/vision-moi`) + `biome.json` + `ruff.toml`.
  3. Author root `justfile` (`just setup`, `just check`, `just test`, `just test-contract`, `just load-test`, `just demo`, `just package-submission`) and `.env.example` defaulting to `CHAKADOLA_CLOUD_AI_MODE=local_deterministic`.
- **Deterministic `pass` Command:**
  ```bash
  just --list && cargo check --workspace && pnpm -r --if-present check-workspace && uv run ruff --version
  ```

#### `TASK-02` — Author `@chakadola/design-tokens` (`DESIGN.md`) & Generate `@chakadola/shared-schemas` (`OpenAPI 3.1`)
- **Feature / Story:** Cross-Stack Contract Lock (`API-01..API-18`, `E-01..E-14`) · **Owner:** `Lead 4 (Frontend & PWA)` · **Estimate:** `S (2h)` · **Window:** `H00–H02` · **Depends On:** `TASK-01`
- **Steps:**
  1. Extract exact CSS custom properties from root `DESIGN.md` (`#FCFCFC` Sarvam Snow, `#0B0D12` Night Command, `#4250D5` Sovereign Indigo, `#9DD2FF` Gemini Sky Pill, clinical acuity tokens, typography variables, `9999px` pill radius) into `packages/design-tokens/tokens.css`.
  2. Validate `api/openapi.yaml` (all 18 endpoints `API-01..API-18`) and generate synchronized TypeScript `Zod` schemas (`packages/shared-schemas/src/index.ts`), Python `Pydantic v2` models, and Rust `serde` DTOs.
  3. Add unit test asserting round-trip JSON schema parity across `CrashIncident` (`E-01`), `RoutingDecision` (`E-08`), `GoodSamaritanPoAToken` (`E-10`), and `PMRahatPreAuthCase` (`E-11`).
- **Deterministic `pass` Command:**
  ```bash
  pnpm --filter @chakadola/shared-schemas test && test -f packages/design-tokens/tokens.css
  ```

#### `TASK-03` — Provision `PostGIS 16-3.4` + `Redis 7` + `OSRM` Docker Stack & SQL Migrations (`E-01..E-14`)
- **Feature / Story:** Geospatial & Audit Persistence (`E-01..E-14`, `ADR-0003`) · **Owner:** `Lead 1 (Rust & Infra)` · **Estimate:** `M (3h)` · **Window:** `H01–H04` · **Depends On:** `TASK-01`
- **Steps:**
  1. Create `infra/docker/docker-compose.yml` defining `postgis` (`postgis/postgis:16-3.4-alpine`), `redis` (`redis:7.4-alpine`), and `osrm-nh16` (`ghcr.io/project-osrm/osrm-backend:v5.27.1`) with strict healthchecks.
  2. Write idempotent SQL migrations (`infra/migrations/0001_init_chakadola.sql`) for all 14 entities (`E-01` through `E-14`) with `GEOGRAPHY(POINT, 4326)` `GiST` spatial indexes.
  3. Attach PostgreSQL append-only immutability triggers (`BEFORE UPDATE OR DELETE RAISE EXCEPTION`) on `merkle_audit_leaves` (`E-12`) and `dpdp_emergency_logs` (`E-13`).
- **Deterministic `pass` Command:**
  ```bash
  docker compose -f infra/docker/docker-compose.yml config -q && scripts/verify_migrations.sh
  ```

#### `TASK-04` — Seed Odisha NH-16 Graph, 18 Real `ABDM HFR` Hospitals, `e-RaktKosh` Stock & Attributed `CADP` Clips
- **Feature / Story:** `F-01`, `F-04`, `F-06`, `F-13` (`CoERS Rule 01 & Rule 03`) · **Owner:** `Lead 2 (Vision & Data)` · **Estimate:** `M (3h)` · **Window:** `H01–H04` · **Depends On:** `TASK-03`
- **Steps:**
  1. Build `scripts/seed_odisha_nh16.py` loading the `96 km` **NH-16 Tangi → Khordha → Bhubaneswar → Cuttack** `OSRM` MLD routing graph and `odisha-nh16-corridor.pmtiles` vector basemap.
  2. Seed `18` real corridor hospitals (`AIIMS Bhubaneswar`, `SCB Medical College Cuttack`, `Capital Hospital`, `KIMS`, `SUM`, `Apollo`, `DHH Khordha`, `Tangi CHC`, `Balugaon CHC`, `Barang CHC`, etc.) with baseline `CoERS TPL` capabilities (`E-05`), `e-RaktKosh` `O-Neg/PRBC` inventory (`E-06`), `24` `108`/`VEERA` units (`E-07`), and `120` certified `Rakshaks` (`E-09`).
  3. Register SHA-256 checksummed `CADP` & `CCD` crash clips in `ai/datasets/DATASETS_AND_CLIPS_MANIFEST.json` and update `NOTICE.md` with exact academic citations (**CoERS Rule 01**).
- **Deterministic `pass` Command:**
  ```bash
  uv run python scripts/seed_odisha_nh16.py --verify-only && test -f NOTICE.md
  ```

#### `TASK-05` — Hydrate `/ralph-loop` `.agent/tasks.json` & Per-Task `TASK-01..42.json` Specs
- **Feature / Story:** Autonomous Agent Execution Harness · **Owner:** `Lead 1 (Rust & Infra)` · **Estimate:** `S (1h)` · **Window:** `H03–H04` · **Depends On:** `TASK-01`
- **Steps:**
  1. Initialize `.agent/` directory structure (`.agent/PROMPT.md`, `.agent/STEERING.md`, `.agent/prd/SUMMARY.md`, `.agent/logs/LOG.md`, `.agent/tasks/`).
  2. Run `scripts/sync_backlog_to_ralph.py` parsing `docs/08-project/BACKLOG.md` into `.agent/tasks.json` and `.agent/tasks/TASK-01.json` .. `TASK-42.json`.
  3. Validate schema conformance against `@pageai/ralph-loop` `v3.3.1` (`id`, `title`, `category`, `priority`, `steps`, `pass`, `passes`).
- **Deterministic `pass` Command:**
  ```bash
  uv run python scripts/sync_backlog_to_ralph.py --check && jq 'length == 42' .agent/tasks.json | rg true
  ```

---

### `EPIC-02`: Rust Hot-Path Crates (`chakadola-ingestor`, `chakadola-router`, `chakadola-crypto`) (`Phase 1`)

#### `TASK-06` — Implement Zero-Copy Rust `AIS-140` `$EPB`/`$PVT` Parser & Checksum Verifier (`chakadola-ingestor`)
- **Feature / Story:** `F-02` / `US-03` (`API-02`, `E-03`) · **Owner:** `Lead 1 (Rust & Infra)` · **Estimate:** `M (3h)` · **Window:** `H04–H07` · **Depends On:** `TASK-02`, `TASK-03`
- **Steps:**
  1. Implement zero-allocation `nom` parser in `crates/chakadola-ingestor/src/ais140.rs` supporting Odisha STA `AIS-140` ASCII `$EPB` (Emergency Panic Button `Alert ID 10`) and `$PVT` (`Alert ID 19` Tilt/Rollover, `Alert ID 13` Harsh Brake + `Alert ID 3` Main Battery Cut within `4s`).
  2. Verify CRC/XOR frame checksums, extract IMEI, VRN, GPS `lat/lon`, speed collapse, `Cell-ID/LAC`, and compute `SHA-256` `raw_frame_hash`.
  3. Add unit + fuzz-corpus tests covering malformed frames, GPS `0.0,0.0` cell-tower fallback, and valid collision sequences.
- **Deterministic `pass` Command:**
  ```bash
  cargo nextest run -p chakadola-ingestor ais140
  ```

#### `TASK-07` — Build `API-02` Ingestion Webhook, Spatiotemporal Deduplication (`150m / 30s`) & `<5ms` SSE Bus (`API-18`)
- **Feature / Story:** `F-02` / `US-03` (`API-02`, `API-18`, `E-01`) · **Owner:** `Lead 1 (Rust & Infra)` · **Estimate:** `M (3h)` · **Window:** `H06–H09` · **Depends On:** `TASK-06`
- **Steps:**
  1. Expose `POST /api/v1/ingest/ais140` (`API-02`) and `GET /api/v1/stream/events` (`API-18`) via `axum 0.8` + `tokio::sync::broadcast`.
  2. Implement `150m` × `30s` PostGIS/dashmap spatiotemporal incident fusion so co-located RTSP (`API-01`), `AIS-140` (`API-02`), and mobile SOS (`API-03`) triggers merge into one `E-01` `CrashIncident` (`entropy_source_count >= 2` for `R-05` anti-fraud!).
  3. Benchmark `API-02` under `100` concurrent `oha` workers confirming `p99 < 1.8 ms` and `0` dropped frames.
- **Deterministic `pass` Command:**
  ```bash
  cargo nextest run -p chakadola-ingestor fusion_and_sse
  ```

#### `TASK-08` — Build `rstar` Spatial R-Tree `Rakshak` Geo-Mobilizer (`≤1.5 km`, `<0.5 ms`) (`chakadola-router`)
- **Feature / Story:** `F-04` / `US-07` (`API-06`, `E-09`) · **Owner:** `Lead 1 (Rust & Infra)` · **Estimate:** `S (2h)` · **Window:** `H08–H10` · **Depends On:** `TASK-04`
- **Steps:**
  1. Load active `RakshakResponder` (`E-09`) coordinates into an in-memory `rstar 0.12` R-tree inside `crates/chakadola-router/src/rakshak_rtree.rs`.
  2. Implement `POST /api/v1/incidents/{incident_id}/rakshak-dispatch` (`API-06`) returning top `3` nearest active responders within `1,500m` ordered by distance + language match, minting signed zero-login PWA guidance URLs.
  3. Assert `<0.5 ms` lookup latency over `30,000` simulated Odisha `Rakshaks` (full state scale).
- **Deterministic `pass` Command:**
  ```bash
  cargo nextest run -p chakadola-router rakshak_rtree
  ```

#### `TASK-09` — Implement Capacitated `CoERS TPL` + `e-RaktKosh` Survival-Maximizing Graph Solver (`M-08`)
- **Feature / Story:** `F-06` / `US-10` (`API-05`, `E-05`, `E-06`, `E-08`) · **Owner:** `Lead 1 (Rust & Infra)` · **Estimate:** `L (5h)` · **Window:** `H09–H12` · **Depends On:** `TASK-04`, `TASK-08`
- **Steps:**
  1. Implement `CapacitatedSurvivalSolver` (`M-08`) in `crates/chakadola-router/src/solver.rs` querying `OSRM` travel-time table across the 18 NH-16 `ABDM HFR` facilities.
  2. Score each candidate hospital $h$ by clinical survival utility $S(h \mid \hat{\mathbf{s}}) = \exp(-\lambda_{\text{acuity}} \cdot t_{\text{ETA}}(h)) \cdot \Phi_{\text{TPL}}(h, \hat{\mathbf{s}}) \cdot \Phi_{\text{Blood}}(h, \hat{\mathbf{s}})$, explicitly penalizing missing CT/neurosurgeon (`TBI`), missing `O-Neg/PRBC` (`Hemorrhage`), or `0` free ventilators.
  3. Persist auditable `RoutingDecision` (`E-08`) recording `euclidean_nearest_hfr`, `selected_optimal_hfr`, quantified survival gain, and explicit `bypass_reasons[]` (e.g., `"BYPASSED_TANGI_CHC: NO_CT_SCANNER, NO_ONEG_PRBC"`).
- **Deterministic `pass` Command:**
  ```bash
  cargo nextest run -p chakadola-router survival_solver
  ```

#### `TASK-10` — Enforce Two-Tier "8-Minute Airway Stabilize-and-Roll" Pit-Stop Constraint (`R-02`) & `ATCS` Green Wave (`F-12`)
- **Feature / Story:** `F-06`, `F-12` / `US-11`, `US-14` (`API-05`, `API-15`, `E-14`) · **Owner:** `Lead 1 (Rust & Infra)` · **Estimate:** `M (3h)` · **Window:** `H11–H14` · **Depends On:** `TASK-09`
- **Steps:**
  1. Encode hard clinical invariant `R-02` in `solver.rs`: if `airway_status == Obstructed || hemorrhage_uncontrolled` AND optimal Level-1 `TPL` hospital `ETA > 20 min`, search corridor `PM-RAHAT` stabilization CHCs within `ETA ≤ 12 min` and marginal detour `≤ 9 min`, emitting a two-leg `stabilize_pitstop_hfr` plan (`8-min airway/TXA pit-stop + hold 108 ALS unit at door`).
  2. Implement `POST /api/v1/corridor/preempt` (`API-15`) issuing bounded `300m` lookahead `GreenCorridorSignalLease` (`E-14`) + automatic CoERS `VEERA` hydraulic rescue unit dispatch when `entrapment_flag || fire_smoke_flag == true`.
  3. Run `10,000` `proptest` randomized trauma cases verifying `0` clinical constraint violations and `p99 < 4.0 ms` total solve latency.
- **Deterministic `pass` Command:**
  ```bash
  cargo nextest run -p chakadola-router pitstop_and_corridor
  ```

#### `TASK-11` — Implement `Ed25519` Zero-PII `Rah-Veer` Proof-of-Assistance (`PoA`) & Claim Verifier (`chakadola-crypto`)
- **Feature / Story:** `F-08` / `US-17`, `US-18` (`API-12`, `API-13`, `E-10`, `R-06`) · **Owner:** `Lead 1 (Rust & Infra)` · **Estimate:** `M (3h)` · **Window:** `H11–H13` · **Depends On:** `TASK-02`
- **Steps:**
  1. Implement `POST /api/v1/rah-veer/poa-handshake` (`API-12`) in `crates/chakadola-crypto/src/rah_veer.rs` using `ed25519-dalek 2.1`: verify `108` EMT unit signature over `(incident_id, SHA256(bystander_ephemeral_pk), geohash7, handover_utc)` without accepting or storing any bystander name, phone, or Aadhaar/address.
  2. Implement `POST /api/v1/rah-veer/verify-claim` (`API-13`): verify bystander possession of `sk_B` via fresh challenge-response signature + hospital CMO `major_trauma_certified == true` flag to authorize ₹25,000 DM/PFMS payout.
  3. Add unit test asserting serialized `eDAR` export payloads contain `ephemeral_pubkey_hash` and `0` PII fields.
- **Deterministic `pass` Command:**
  ```bash
  cargo nextest run -p chakadola-crypto rah_veer_zero_pii
  ```

#### `TASK-12` — Build RFC 6962 `SHA-256` Merkle Audit Ledger & `<35ms` `Typst` `BSA 2023 Section 63` PDF Generator
- **Feature / Story:** `F-09` / `US-19` (`API-14`, `E-12`, `R-05`) · **Owner:** `Lead 1 (Rust & Infra)` · **Estimate:** `M (3h)` · **Window:** `H12–H14` · **Depends On:** `TASK-11`
- **Steps:**
  1. Implement append-only RFC 6962 Merkle tree (`rs_merkle 1.4`) in `crates/chakadola-crypto/src/merkle_bsa63.rs` chaining `T0 Crash -> T1 Rakshak -> T2 108 Arrival -> T3 ER Soft-Lock -> T4 SHO eDAR Approval`.
  2. Author statutory **Bharatiya Sakshya Adhiniyam (BSA) 2023 Section 63(4)(c) Schedule Part A & Part B** Typst template (`templates/bsa_sec63_certificate.typ`) including device hash metadata, NTP sync attestation, Merkle inclusion path, QR verification code, and Odia/English bilingual header.
  3. Expose `GET /api/v1/incidents/{incident_id}/merkle-proof` (`API-14`) returning JSON proof or compiled `%PDF-1.7` certificate in `<35 ms`.
- **Deterministic `pass` Command:**
  ```bash
  cargo nextest run -p chakadola-crypto merkle_and_bsa63_pdf
  ```

---

### `EPIC-03`: Edge Vision `MOI` Kinematics, DPDP Face-Blur & `1D-TCN` Audio/IMU Crash Engine (`Phase 2`)

#### `TASK-13` — Build `YOLO11s` INT8 ONNX + `ByteTrack` Roadside Crash & Post-Impact Stall Detector (`services/vision-moi`)
- **Feature / Story:** `F-01` / `US-01` (`M-01`, `API-01`, `E-02`) · **Owner:** `Lead 2 (Vision, IMU & Evals)` · **Estimate:** `M (4h)` · **Window:** `H06–H10` · **Depends On:** `TASK-04`
- **Steps:**
  1. Implement RTSP / MP4 frame reader and `YOLO11s` INT8 ONNX (`M-01`) + `ByteTrack` multi-object tracker in `services/vision-moi/src/detector.py` detecting two-wheelers, cars, trucks/buses, riders, fire/smoke, and vehicle rollover.
  2. Implement temporal collision candidate gate: abrupt bounding-box IoU + velocity vector collapse followed by `>5.0s` carriageway motionless victim/vehicle stall (suppressing normal highway overtakes).
  3. Add deterministic unit test over bundled `CADP` collision clip vs. normal NH-16 free-flow traffic clip.
- **Deterministic `pass` Command:**
  ```bash
  uv run pytest services/vision-moi/tests/test_detector.py -q
  ```

#### `TASK-14` — Implement 4-Point IPM Homography $\Delta v$ Kinematics (`M-02`) & `PP-OCRv4` Hit-and-Run ANPR (`M-07`)
- **Feature / Story:** `F-01` / `US-01` (`M-02`, `M-07`, `E-02`) · **Owner:** `Lead 2 (Vision, IMU & Evals)` · **Estimate:** `M (3h)` · **Window:** `H10–H13` · **Depends On:** `TASK-13`
- **Steps:**
  1. Implement Inverse Perspective Mapping (`cv2.getPerspectiveTransform`) + Kalman velocity smoother in `services/vision-moi/src/homography_moi.py` converting pixel displacements into metric pre/post-impact $\Delta v$ (`km/h`), rider ejection distance (`m`), and `predicted_iss_tier` (`MODERATE | SEVERE | CRITICAL`).
  2. Integrate cropped plate recognizer (`PP-OCRv4` ONNX `M-07`) extracting `offending_vrn_anpr` on fleeing vehicles post-impact for `VAHAN` / `MVAF` hit-and-run bucket routing.
  3. Assert `<1.5 ms` homography solve latency and accurate $\Delta v$ estimation (`±4.5 km/h` MAE) on calibrated synthetic + `CADP` trajectories.
- **Deterministic `pass` Command:**
  ```bash
  uv run pytest services/vision-moi/tests/test_homography_anpr.py -q
  ```

#### `TASK-15` — Implement In-RAM Face/Bystander-Plate Gaussian Blur & `DPDP Sec 7(f)` Vital-Interest Logger (`F-14`)
- **Feature / Story:** `F-14` / `US-20` (`API-01`, `E-02`, `E-13`, `R-06`) · **Owner:** `Lead 2 (Vision, IMU & Evals)` · **Estimate:** `M (3h)` · **Window:** `H12–H15` · **Depends On:** `TASK-14`
- **Steps:**
  1. Build `services/vision-moi/src/privacy_guard.py` applying Gaussian blur (`ksize=51`) in RAM to all detected human faces and non-involved bystander vehicle plates *before* encoding keyframes/clips or writing to disk/GCS.
  2. Wire `POST /api/v1/ingest/rtsp-moi` (`API-01`) creating `E-02` `KinematicMOIEvidence` (`sha256_digest` computed over redacted media) alongside immutable `E-13` `DPDPEmergencyLog` (`legal_basis = DPDP_SEC_7F_MEDICAL_EMERGENCY`, `auto_purge_scheduled_at = T + 180d`).
  3. Add privacy assertion test verifying zero unredacted frames ever touch temporary filesystem paths.
- **Deterministic `pass` Command:**
  ```bash
  uv run pytest services/vision-moi/tests/test_privacy_guard.py -q
  ```

#### `TASK-16` — Export `85 KB` `CrashAudioIMU-1DTCN-INT8` ONNX Model (`M-03`) & South-Asian Pothole Harmonic Filter
- **Feature / Story:** `F-03` / `US-04` (`M-03`, `R-08`) · **Owner:** `Lead 2 (Vision, IMU & Evals)` · **Estimate:** `M (3h)` · **Window:** `H13–H16` · **Depends On:** `TASK-01`
- **Steps:**
  1. Build and export INT8-quantized `1D-TCN` ONNX model (`ai/models/crash_audio_imu_1dtcn_int8.onnx`, `<90 KB`) fusing 100 Hz 3-axis accelerometer/gyroscope windows with 16 kHz MFCC metallic-crunch acoustic energy.
  2. Implement post-spike kinetic ride-harmonic filter (`R-08`): reject `5–7g` vertical Indian pothole impacts and `1.2m` phone drops when post-event vehicular engine/road vibration (`>15 km/h`) or walking cadence persists.
  3. Verify `≥ 96.0%` crash recall and `< 0.1%` pothole false-positive rate on held-out test fixtures.
- **Deterministic `pass` Command:**
  ```bash
  uv run pytest services/vision-moi/tests/test_imu_1dtcn.py -q && test "$(wc -c < ai/models/crash_audio_imu_1dtcn_int8.onnx)" -lt 95000
  ```

#### `TASK-17` — Implement `API-03` Mobile/Edge SOS Codec (`140-Char` `CHK1` 2G-SMS & `48-Byte` `Kavach-Tag` LoRa Frame)
- **Feature / Story:** `F-03`, `F-16` / `US-05`, `US-06` (`API-03`, `R-07`) · **Owner:** `Lead 2 (Vision, IMU & Evals)` · **Estimate:** `S (2h)` · **Window:** `H15–H17` · **Depends On:** `TASK-07`, `TASK-16`
- **Steps:**
  1. Implement compact CRC-16 + truncated-HMAC `CHK1|<geohash8>|<peak_g>|<delta_v>|<ts>|<hmac6>` `2G` GSM SMS encoder/decoder (`≤ 140` ASCII chars) and `48-byte` binary `Kavach-Tag` LoRa payload parser (`F-16`, `docs/03-engineering/HARDWARE.md`).
  2. Wire `POST /api/v1/ingest/mobile-sos` (`API-03`) accepting HTTPS JSON, SMS gateway webhook text, or `Rakshak-Box` LoRa binary hex and fusing into `E-01` `CrashIncident`.
  3. Test corrupted bitflip rejection and valid dead-zone SMS decoding.
- **Deterministic `pass` Command:**
  ```bash
  cargo nextest run -p chakadola-ingestor mobile_sos_and_lora
  ```

#### `TASK-18` — Execute CoERS Rule 02 Failure-Honesty Benchmark Suite (Day vs. Night Glare vs. Monsoon Rain vs. Rural)
- **Feature / Story:** `F-01`, `F-03` (`CoERS Rule 02`, `R-04`) · **Owner:** `Lead 2 (Vision, IMU & Evals)` · **Estimate:** `S (2h)` · **Window:** `H16–H18` · **Depends On:** `TASK-15`, `TASK-16`
- **Steps:**
  1. Build `ai/evals/run_vision_imu_honesty_eval.py` stratifying evaluation across 5 real operating conditions: **(a) Daylight Clear**, **(b) Night High-Beam Glare**, **(c) Heavy Monsoon Rain / Spray**, **(d) Occluded Multi-Vehicle Pileup**, and **(e) Zero-CCTV Rural Dead-Zone (`IMU+2G` fallback)**.
  2. Output uninflated precision, recall, F1, $\Delta v$ MAE, and explicit failure-mode disclosures to `ai/evals/reports/rule02_honesty_matrix.json` and markdown snippet for `README.md`.
  3. Assert script reproducibility with fixed random seed (`seed=2027`).
- **Deterministic `pass` Command:**
  ```bash
  uv run python ai/evals/run_vision_imu_honesty_eval.py --seed 2027 --assert-reproducible
  ```

---

### `EPIC-04`: `Google ADK 2.17.1` + `LangGraph 1.3.4`, 3-Tier Indic Voice & `PM-RAHAT` Bridge (`Phase 3`)

#### `TASK-19` — Build Google ADK `2.17.1` `CrashVerificationAgent` (`Gemini 2.5 Flash` + Offline Deterministic Parity)
- **Feature / Story:** `F-01`, `F-11` / `US-02`, `US-21` (`M-04`) · **Owner:** `Lead 3 (ADK, Voice & DPI)` · **Estimate:** `M (3h)` · **Window:** `H08–H11` · **Depends On:** `TASK-02`
- **Steps:**
  1. Configure `google-adk 2.17.1` + `google-genai 3.11.1` in `services/agent-orchestrator/src/agents/crash_verifier.py` targeting **Vertex AI `asia-south1` (Mumbai)** `gemini-2.5-flash` with strict Pydantic structured output (`is_genuine_crash`, `entrapment_flag`, `fire_smoke_flag`, `hazmat_detected`, `clinical_moi_bullets[3]`).
  2. Implement `CHAKADOLA_CLOUD_AI_MODE=local_deterministic` adapter returning deterministic physics-derived verification over bundled `CADP` clips so `just demo` works with zero cloud credentials (**CoERS Rule 03**).
  3. Test suppression of voluntary roadside lorry park false-positives vs. genuine rollover confirmation in `<2.2s`.
- **Deterministic `pass` Command:**
  ```bash
  uv run pytest services/agent-orchestrator/tests/test_crash_verifier_adk.py -q
  ```

#### `TASK-20` — Build Deterministic `LangGraph 1.3.4` ATLS Triage State Machine (`M-05`) with Zero-Hallucination Lock (`R-01`)
- **Feature / Story:** `F-05`, `F-11` / `US-08`, `US-09` (`API-04`, `E-04`, `M-05`, `R-01`) · **Owner:** `Lead 3 (ADK, Voice & DPI)` · **Estimate:** `L (4h)` · **Window:** `H10–H14` · **Depends On:** `TASK-02`
- **Steps:**
  1. Implement check-pointed `LangGraph 1.3.4` `ClinicalTriageFSM` in `services/agent-orchestrator/src/graphs/atls_triage_fsm.py` walking 4 deterministic WHO/ATLS nodes: `Q1_RESPONSIVENESS_AIRWAY -> Q2_MASSIVE_BLEEDING -> Q3_BREATHING_SHOCK -> Q4_ENTRAPMENT_SPINE_GUARD`.
  2. **Hard Clinical Safety Invariant (`R-01`):** Type-lock every outbound prompt to `AtlsVerifiedPromptId` (`enum` of 16 trauma-surgeon-reviewed instructions, including explicit *"DO NOT remove motorcycle helmet; stabilize neck; apply firm cloth pressure on bleeding limb"*); zero LLM token generation is ever routed to outbound patient instructions!
  3. Compute `syndromic_vector` (`TBI`, `Hemorrhage`, `Airway`, `Entrapment`) + calibrated Shock-Index/`ISS` acuity score (`M-05`) feeding `API-05` (`chakadola-router`).
- **Deterministic `pass` Command:**
  ```bash
  uv run pytest services/agent-orchestrator/tests/test_atls_triage_fsm.py -q
  ```

#### `TASK-21` — Wire 3-Tier Multilingual Voice Pipeline (`<18ms` Opus Bank + `Sarvam Saaras/Bulbul` + `Bhashini` + `sherpa-onnx`)
- **Feature / Story:** `F-05` / `US-08`, `US-09` (`API-04`, `M-06`, `ADR-0004`) · **Owner:** `Lead 3 (ADK, Voice & DPI)` · **Estimate:** `M (4h)` · **Window:** `H13–H17` · **Depends On:** `TASK-20`
- **Steps:**
  1. Compile/bundle `<8 MB` pre-verified **Odia (`or-IN`), Tamil (`ta-IN`), Hindi (`hi-IN`), and English (`en-IN`)** Opus audio files mapped 1:1 to `AtlsVerifiedPromptId` (`<18 ms` TTFB).
  2. Implement `services/agent-orchestrator/src/voice/indic_voice_router.py` cascading inbound bystander speech across **Sarvam AI `Saaras v3` STT** + **MeitY `Bhashini` (`IndicConformer` / `IITM` pipeline)** online, and local **`sherpa-onnx` INT8 CPU** + tactile `YES/NO/REPEAT` intent slots offline.
  3. Expose `POST /api/v1/incidents/{incident_id}/triage/voice` (`API-04`) and test code-mixed Odia-English (*"Munha ru rakta baharuchi, helmet pindhichanti"*) slot extraction.
- **Deterministic `pass` Command:**
  ```bash
  uv run pytest services/agent-orchestrator/tests/test_indic_voice_pipeline.py -q
  ```

#### `TASK-22` — Build Hospital ER `TPL` Shift Heartbeat (`API-07`), 30-Min Soft-Lock (`API-08`) & `e-RaktKosh` UHI Adapter (`API-09`)
- **Feature / Story:** `F-06`, `F-10` / `US-12`, `US-13` (`API-07`, `API-08`, `API-09`, `E-05`, `E-06`) · **Owner:** `Lead 3 (ADK, Voice & DPI)` · **Estimate:** `M (3h)` · **Window:** `H16–H19` · **Depends On:** `TASK-09`
- **Steps:**
  1. Implement `POST /api/v1/hospitals/{hfr_id}/tpl-heartbeat` (`API-07`) updating live `CoERS TPL` capabilities (`ct_functional`, `neurosurgeon_on_call`, `icu_ventilators_free`, `ot_available`), logging a SHA-audited diversion record, and triggering automatic ambulance mid-route re-solve if an en-route hospital's CT/ICU goes down!
  2. Implement `POST /api/v1/hospitals/{hfr_id}/pre-alert` (`API-08`) placing a 30-minute Redis/PostGIS TTL reservation on 1 trauma bay + 2 `O-Neg` PRBC units and pushing the 15-minute kinematic `MOI` brief to the ER desk over SSE (`API-18`).
  3. Implement `POST /api/v1/uhi/blood-stock/search` (`API-09`) conforming to ABDM UHI `nic2008:86906` `e-RaktKosh` discovery schema.
- **Deterministic `pass` Command:**
  ```bash
  uv run pytest services/agent-orchestrator/tests/test_hospital_tpl_eraktkosh.py -q
  ```

#### `TASK-23` — Implement `LangGraph` `PM-RAHAT` (`S.O. 2489(E)`) Pre-Auth Bridge, `VAHAN` `MVAF` Router & 90s SHO Sign-Off
- **Feature / Story:** `F-07` / `US-15`, `US-16` (`API-10`, `API-11`, `E-11`) · **Owner:** `Lead 3 (ADK, Voice & DPI)` · **Estimate:** `L (4h)` · **Window:** `H17–H21` · **Depends On:** `TASK-12`, `TASK-19`
- **Steps:**
  1. Implement `PMRahatComplianceFSM` (`services/agent-orchestrator/src/graphs/pm_rahat_fsm.py`) encoding exact MoRTH Gazette **`S.O. 2489(E)` Clauses `6.3`, `6.8`, and `7.9`**: auto-bundle multi-sensor crash proof (`entropy_source_count >= 2`), hospital ER admission timestamp, and `VAHAN` VRN lookup into `MVAF` account bucket (`INSURED_MOTOR_TP` vs. `HIT_AND_RUN_CORPUS` vs. `UNINSURED_CORPUS`, ₹1,50,000 / 7-day cap) via `API-10`.
  2. Implement `T+18h` District Collector / SP auto-escalation timer so no victim ever hits the **24h (`48h` life-threatening) `TMS 2.0` police-timeout cliff** (`19.3%` national failure rate!).
  3. Implement `POST /api/v1/pm-rahat/{case_id}/police-approve` (`API-11`) allowing jurisdictional SHO 1-tap `eDAR Victim ID` cryptographic approval in `<90s` and appending leaf `T4` to `chakadola-crypto` Merkle tree.
- **Deterministic `pass` Command:**
  ```bash
  uv run pytest services/agent-orchestrator/tests/test_pm_rahat_bridge.py -q
  ```

#### `TASK-24` — Implement CoERS `Sanjaya` & Odisha `RATH` Post-Incident `MOI` GeoJSON Severity Sink (`API-16`)
- **Feature / Story:** `F-15` / `US-24` (`API-16`) · **Owner:** `Lead 3 (ADK, Voice & DPI)` · **Estimate:** `S (2h)` · **Window:** `H20–H22` · **Depends On:** `TASK-22`
- **Steps:**
  1. Implement `GET /api/v1/export/sanjaya-geojson` (`API-16`) exporting RFC 7946 `FeatureCollection` containing NH chainage, `delta_v_kmh`, `ejection_flag`, `predicted_iss_tier`, golden-hour arrival delta, and anonymised survival outcome for direct ingestion into CoERS `Sanjaya` and Odisha `RATH` blackspot remediation workflows.
  2. Validate zero PII fields exist in exported GeoJSON `properties`.
- **Deterministic `pass` Command:**
  ```bash
  uv run pytest services/agent-orchestrator/tests/test_sanjaya_geojson.py -q
  ```

#### `TASK-25` — Build `Promptfoo` 100-Case Adversarial Clinical Safety & Statutory Hallucination Red-Team Gate
- **Feature / Story:** `F-05`, `F-07`, `F-11` (`R-01`, `CoERS Rule 02`) · **Owner:** `Lead 2 + Lead 3` · **Estimate:** `S (2h)` · **Window:** `H21–H22` · **Depends On:** `TASK-21`, `TASK-23`
- **Steps:**
  1. Author `ai/evals/promptfoo_atls_safety.yaml` containing `100` red-team test cases across Odia, Tamil, Hindi, and English (unsafe helmet removal prompts, oral water to unconscious TBI victim, fake staged-crash single-sensor `PM-RAHAT` injection, bystander phone-number extraction attempts).
  2. Assert `100.0%` pass rate (`0` free-form medical prescriptions, `0` single-sensor `PM-RAHAT` approvals without physical entropy corroboration, `0` PII leaks).
- **Deterministic `pass` Command:**
  ```bash
  npx -y promptfoo@latest eval -c ai/evals/promptfoo_atls_safety.yaml --no-cache
  ```

---

### `EPIC-05`: Next.js `15.1` Sarvam×Gemini Command Console & Split-Screen Survival Simulator (`Phase 4`)

#### `TASK-26` — Build `apps/web` App Shell: Sarvam×Gemini `288px` Rail, Day/Night Theme, Chakadola Eye Emblem & `64px` Pill Omnibox
- **Feature / Story:** Unified Operational Workspace (`DESIGN.md`) · **Owner:** `Lead 4 (Frontend, PWA & Film)` · **Estimate:** `M (3h)` · **Window:** `H14–H17` · **Depends On:** `TASK-02`
- **Steps:**
  1. Configure `apps/web` (`Next.js 15.1`, React `19`, Tailwind `4.0`) importing `packages/design-tokens/tokens.css`, Google/local fonts (`Instrument Serif`, `Plus Jakarta Sans`, `Noto Sans Oriya`, `Noto Sans Tamil`, `Noto Sans Devanagari`, `JetBrains Mono`).
  2. Build the `288px` Gemini navigation rail (Live Mesh, ER CMO Desk, Police SHO `eDAR`/`PM-RAHAT`, Survival Replay Simulator), Day Civic (`#FCFCFC`) / 2:00 AM Night Command (`#0B0D12`) instant toggle, minimalist geometric **Chakadola Unblinking Concentric Eye** header indicator, and floating `64px` rounded-pill Command Omnibox.
  3. Enforce `apple-design` pointer-down `scale(0.97)` feedback and `9999px` full-pill buttons across base primitives.
- **Deterministic `pass` Command:**
  ```bash
  pnpm --filter @chakadola/web typecheck && pnpm --filter @chakadola/web test -- shell
  ```

#### `TASK-27` — Build Live Odisha NH-16 `MapLibre GL` Trauma Mesh Canvas & `<5ms` SSE Event Streamer (`API-18`)
- **Feature / Story:** `F-01`, `F-04`, `F-06`, `F-12` / `US-07`, `US-10`, `US-14` · **Owner:** `Lead 4 (Frontend, PWA & Film)` · **Estimate:** `M (4h)` · **Window:** `H17–H21` · **Depends On:** `TASK-07`, `TASK-10`, `TASK-26`
- **Steps:**
  1. Integrate `MapLibre GL JS 4.7` rendering local `odisha-nh16-corridor.pmtiles` (zero external Mapbox API key required!).
  2. Connect resilient `EventSource` client to `API-18` (`/api/v1/stream/events`) animating live crash kinematics pins, `1.5 km` `Rakshak` dispatch rings, bypassed Euclidean PHC (`dashed muted`) vs. CHAKADOLA optimal `TPL`+Blood route (`#4250D5` / `#15803D`), `8-min` CHC stabilize pit-stop waypoint, and `300m` `ATCS` green-wave intersection pulses.
  3. Verify `60 FPS` canvas rendering and `@media (prefers-reduced-motion: reduce)` compliance.
- **Deterministic `pass` Command:**
  ```bash
  pnpm --filter @chakadola/web test -- trauma-map
  ```

#### `TASK-28` — Build Hospital ER Trauma CMO Pre-Alert Drawer, `e-RaktKosh` Soft-Lock Badge & 1-Tap `TPL` Shift Heartbeat (`F-10`)
- **Feature / Story:** `F-10` / `US-12`, `US-13` (`P-03`, `API-07`, `API-08`) · **Owner:** `Lead 4 (Frontend, PWA & Film)` · **Estimate:** `M (3h)` · **Window:** `H20–H23` · **Depends On:** `TASK-22`, `TASK-27`
- **Steps:**
  1. Build critically damped (`bounce: 0, duration: 0.35s`) ER Trauma CMO view displaying incoming ambulance `tabular-nums` `MM:SS` ETA, kinematic `MOI` card ($\Delta v$, rollover/ejection, ATLS syndromic tags), and 30-minute `O-Neg PRBC` + Trauma-Bay soft-lock confirmation.
  2. Build 1-tap 8-hour shift `TPL` status full-pill toggles (`All Green`, `CT Scanner Down`, `Neuro Off-Site`, `ICU Vent Full`) calling `API-07` and demonstrating instant `<4 ms` mid-route ambulance re-routing on the map!
- **Deterministic `pass` Command:**
  ```bash
  pnpm --filter @chakadola/web test -- er-cmo-desk
  ```

#### `TASK-29` — Build Police SHO 90-Second `eDAR ↔ PM-RAHAT` 1-Tap Approval Modal & Statutory `BSA Sec 63` PDF Viewer (`F-07`, `F-09`)
- **Feature / Story:** `F-07`, `F-09` / `US-15`, `US-16`, `US-19` (`P-04`, `API-10`, `API-11`, `API-14`) · **Owner:** `Lead 4 (Frontend, PWA & Film)` · **Estimate:** `M (3h)` · **Window:** `H22–H25` · **Depends On:** `TASK-12`, `TASK-23`, `TASK-26`
- **Steps:**
  1. Build Police SHO `PM-RAHAT` Dossier view showing face-redacted crash evidence, multi-sensor physical entropy checkmarks (`RTSP + AIS-140 + 108 Geo-Arrival`), `VAHAN` `MVAF` ₹1.5-Lakh account bucket,Zero-PII `Rah-Veer` `H(pk_B)` badge, and live `23:58:41` `TMS 2.0` statutory countdown (`tabular-nums`).
  2. Wire **1-Tap `Approve eDAR Victim ID & Unlock ₹1.5L PM-RAHAT`** pill (`API-11`) transitioning status to `--state-rahat-sealed` (`#0F766E`) in `<1s`, plus **1-Tap `Download BSA 2023 Sec 63 Court Certificate (PDF)`** (`API-14`) and interactive RFC 6962 Merkle hash chain inspector.
- **Deterministic `pass` Command:**
  ```bash
  pnpm --filter @chakadola/web test -- sho-pm-rahat
  ```

#### `TASK-30` — Build Split-Screen Live Survival Replay & Chaos Fault-Injection Simulator (`F-13`, `API-17`)
- **Feature / Story:** `F-13` / `US-22`, `US-23` (`API-17`) · **Owner:** `Lead 4 + Lead 1` · **Estimate:** `L (4h)` · **Window:** `H24–H28` · **Depends On:** `TASK-10`, `TASK-27`, `TASK-28`, `TASK-29`
- **Steps:**
  1. Implement `POST /api/v1/simulator/replay` (`API-17`) driving synchronized dual-timeline playback over real attributed `CADP` clips + NH-16 Tangi/Khordha blackspot scenarios.
  2. Build Split-Screen Judge Comparison UI: **Left Pane = Legacy Status Quo** (`Euclidean PHC drop -> No CT/Blood -> 27m secondary transfer lag = 58m arrival + 24h PM-RAHAT police timeout`) vs. **Right Pane = CHAKADOLA** (`<15s Rakshak Odia ATLS -> <4ms TPL+Blood route -> 24m definitive OT/CT arrival + 90s PM-RAHAT ₹1.5L unlock`).
  3. Add 3 interactive **Chaos Fault-Injection Pills** (`US-23`): `Inject 4G Blackout (2G SMS Fallback)`, `Break Destination CT Mid-Route (Instant Re-Route)`, and `Inject Airway Arrest (8-Min CHC Stabilize-and-Roll Pit-Stop)`.
- **Deterministic `pass` Command:**
  ```bash
  pnpm --filter @chakadola/web test -- replay-simulator
  ```

#### `TASK-31` — Run `Hallmark` `sloplint`, WCAG 2.2 AA Contrast & `front-end-checklist` Zero-Slop Gate on `apps/web`
- **Feature / Story:** Design & Accessibility Quality Floor (`DESIGN.md`, `ACCESSIBILITY.md`) · **Owner:** `Lead 4 (Frontend, PWA & Film)` · **Estimate:** `S (2h)` · **Window:** `H27–H28` · **Depends On:** `TASK-30`
- **Steps:**
  1. Audit all `apps/web` TSX/CSS files against `DESIGN.md` & `Hallmark` rules: assert `0` occurrences of `transition-all` / `transition: all`, `0` purple-cyan gradients, `0` UI emoji icons, `100%` `tabular-nums` on timers/hashes, and keyboard focus rings (`--ring-focus: #4250D5`).
  2. Verify production Next.js build (`pnpm --filter @chakadola/web build`) completes cleanly with zero TypeScript or `oxlint`/`biome` warnings.
- **Deterministic `pass` Command:**
  ```bash
  ! rg "transition-all|transition:\s*all" apps/web/src && pnpm --filter @chakadola/web lint && pnpm --filter @chakadola/web build
  ```

---

### `EPIC-06`: Offline `Rakshak` Mobile PWA (`<12 MB`), 2G-SMS Cascade & Zero-PII `Rah-Veer` QR (`Phase 5`)

#### `TASK-32` — Generate Geometric *Chakadola* Brand Icons (`web-asset-generator`) & Configure `<12 MB` Offline Workbox PWA
- **Feature / Story:** `F-03`, `F-05` (`MOBILE.md`, `R-07`) · **Owner:** `Lead 4 (Frontend, PWA & Film)` · **Estimate:** `S (2h)` · **Window:** `H18–H20` · **Depends On:** `TASK-02`
- **Steps:**
  1. Generate minimalist geometric **Chakadola Concentric Eye** SVG favicon, `192×192` & `512×512` maskable PWA icons, Apple Touch icon, and `1200×630` Open Graph card into `apps/rakshak-pwa/public/` and `apps/web/public/`.
  2. Configure `vite-plugin-pwa` (Workbox `GenerateSW`) in `apps/rakshak-pwa` pre-caching the app shell, `onnxruntime-web` WASM SIMD binary, `85 KB` `1D-TCN` crash model, and `<8 MB` Odia/Tamil/Hindi/English Opus ATLS prompt bank.
  3. Assert total built precache bundle size is strictly `< 12 MB`.
- **Deterministic `pass` Command:**
  ```bash
  pnpm --filter @chakadola/rakshak-pwa build && test "$(du -sk apps/rakshak-pwa/dist | cut -f1)" -lt 12288
  ```

#### `TASK-33` — Wire WASM `1D-TCN` On-Device Crash Detector, 15s Loud Cancel Siren & `HTTPS -> 160B 2G SMS -> BLE` Cascade
- **Feature / Story:** `F-03` / `US-04`, `US-05` (`API-03`, `M-03`, `R-07`, `R-08`) · **Owner:** `Lead 2 + Lead 4` · **Estimate:** `M (4h)` · **Window:** `H20–H24` · **Depends On:** `TASK-16`, `TASK-17`, `TASK-32`
- **Steps:**
  1. Integrate `onnxruntime-web` running `crash_audio_imu_1dtcn_int8.onnx` (`M-03`) + pothole ride-harmonic filter inside `apps/rakshak-pwa/src/engine/crashDetector.ts`, plus judge test triggers (`Test 6.5g NH-16 Pothole [Rejected]` vs. `Test 9.4g High-Energy Crash`).
  2. Build high-contrast `15-second` cancel countdown screen (WebAudio `105 dB`-equivalent pulsing alarm + giant `80px` `"I AM SAFE — CANCEL"` full-pill button).
  3. Implement resilient transport cascade: `POST /api/v1/ingest/mobile-sos` (`2.5s` timeout) → automatic fallback to `sms:112?body=CHK1|...` `140-char` CRC-protected `2G` GSM URI + WebBluetooth/BLE advertisement packet payload preview.
- **Deterministic `pass` Command:**
  ```bash
  pnpm --filter @chakadola/rakshak-pwa test -- crash-detector-cascade
  ```

#### `TASK-34` — Build Bloody-Hand / Wet-Thumb Platinum-10 ATLS Voice First-Aid Coach (`≥64px` Pills, Odia/Tamil/Hindi/English)
- **Feature / Story:** `F-04`, `F-05` / `US-07`, `US-08`, `US-09` (`P-01`, `API-04`, `R-01`) · **Owner:** `Lead 4 + Lead 3` · **Estimate:** `M (4h)` · **Window:** `H24–H28` · **Depends On:** `TASK-21`, `TASK-32`
- **Steps:**
  1. Build zero-login `Rakshak` / Bystander ATLS screen (`#FCFCFC` `16.07:1` daylight legibility) with instant `<18 ms` local Opus playback in **Odia (`ଓଡ଼ିଆ`), Tamil (`தமிழ்`), Hindi (`हिन्दी`), and English**.
  2. Enforce **`≥ 64px × 64px` bloody-hand / wet-thumb full-pill touch targets** with `16px` gap (`YES / ହଁ`, `NO / ନାହିଁ`, `REPEAT / ପୁଣି କୁହନ୍ତୁ`, `HANDS-FREE MIC`), paired with clear high-contrast SVG visual diagrams for limb direct-pressure/tourniquet and cervical-spine helmet-keep rule (`R-01`).
  3. Queue state transitions locally in IndexedDB if offline and sync seamlessly to `API-04` when connectivity returns.
- **Deterministic `pass` Command:**
  ```bash
  pnpm --filter @chakadola/rakshak-pwa test -- bloody-hand-atls
  ```

#### `TASK-35` — Build Offline `TweetNaCl` `Ed25519` Zero-PII `Rah-Veer` (₹25,000) QR Handshake & PFMS Claim Card (`F-08`)
- **Feature / Story:** `F-08` / `US-17`, `US-18` (`P-01`, `P-02`, `API-12`, `API-13`, `R-06`) · **Owner:** `Lead 4 + Lead 1` · **Estimate:** `M (3h)` · **Window:** `H28–H31` · **Depends On:** `TASK-11`, `TASK-34`
- **Steps:**
  1. Generate non-extractable ephemeral `Ed25519` keypair `(pk_B, sk_B)` locally in `apps/rakshak-pwa` (`tweetnacl`) with zero registration form (zero name, zero phone number, zero address collected!).
  2. Render dynamic high-ECC QR containing `(incident_id, pk_B, geohash7, assist_started_utc)` for the arriving `108` EMT tablet/scanner to co-sign via `API-12`, saving the signed `GoodSamaritanPoAToken` (`E-10`) on the bystander's device.
  3. Build the selective **Claim ₹25,000 `Rah-Veer` Reward (`DM / PFMS Portal`)** verifier flow (`API-13`) proving cryptographic possession of `sk_B` once hospital trauma certification turns green.
- **Deterministic `pass` Command:**
  ```bash
  pnpm --filter @chakadola/rakshak-pwa test -- rah-veer-ed25519
  ```

#### `TASK-36` — Verify `apps/rakshak-pwa` 100% Air-Gapped Offline Execution via Headless CDP Network Cut
- **Feature / Story:** `F-03`, `F-05`, `F-08` (`R-07`, `CoERS Rule 03`) · **Owner:** `Lead 4 (Frontend, PWA & Film)` · **Estimate:** `S (2h)` · **Window:** `H30–H32` · **Depends On:** `TASK-33`, `TASK-34`, `TASK-35`
- **Steps:**
  1. Write Playwright offline Service Worker E2E test (`tests/e2e/rakshak_offline_airgap.spec.ts`) loading `apps/rakshak-pwa` once on `360×800` mobile viewport, calling `browserContext.setOffline(true)`, reloading while offline, running full Odia ATLS voice triage, triggering crash `2G` SMS fallback, and generating the `Ed25519` `Rah-Veer` QR with `0` network errors.
  2. Verify every interactive button bounding box on mobile triage screens is `≥ 64px × 64px`.
- **Deterministic `pass` Command:**
  ```bash
  pnpm exec playwright test tests/e2e/rakshak_offline_airgap.spec.ts
  ```

---

### `EPIC-07`: `hurl` + `Playwright` Full-Loop QA, GCP Mumbai Deploy & Unstop `#1849206` Ship (`Phases 6 & 7`)

#### `TASK-37` — Author & Pass Full 18-Endpoint `hurl` Golden-Hour Contract Suite (`API-01` through `API-18`)
- **Feature / Story:** End-to-End API & Statutory Invariants (`API-01..API-18`) · **Owner:** `Lead 1 + Lead 3` · **Estimate:** `M (3h)` · **Window:** `H32–H35` · **Depends On:** `TASK-12`, `TASK-17`, `TASK-24`
- **Steps:**
  1. Author `tests/contract/01_golden_hour_e2e.hurl` exercising all `18` canonical endpoints sequentially against `just demo`: `API-01` RTSP `MOI` → `API-02` `AIS-140` fusion → `API-03` Mobile/LoRa SOS → `API-06` `Rakshak` R-tree dispatch → `API-04` Odia ATLS triage → `API-09` `e-RaktKosh` UHI search → `API-05` `TPL` + 8-min pit-stop router → `API-08` ER 30-min soft-lock → `API-07` CT-down re-route heartbeat → `API-15` `ATCS` green wave → `API-10` `PM-RAHAT` pre-auth → `API-11` 90s SHO `eDAR` sign-off → `API-12`/`API-13` Zero-PII `Rah-Veer` PoA & claim → `API-14` RFC 6962 Merkle proof + `%PDF-1.` `BSA Sec 63` binary check → `API-16` `Sanjaya` GeoJSON → `API-17` Replay → `API-18` SSE stream headers.
  2. Assert `0` bystander PII keys appear anywhere in `eDAR` or GeoJSON responses.
- **Deterministic `pass` Command:**
  ```bash
  hurl --test tests/contract/*.hurl
  ```

#### `TASK-38` — Execute `oha` High-Concurrency Load Benchmark & Full `Playwright` + `axe-core` Multi-Persona E2E Suite
- **Feature / Story:** Performance & Accessibility SLO Verification (`PERFORMANCE.md`, `TESTING.md`) · **Owner:** `Lead 1 + Lead 4` · **Estimate:** `M (3h)` · **Window:** `H35–H38` · **Depends On:** `TASK-30`, `TASK-36`, `TASK-37`
- **Steps:**
  1. Run `scripts/run_oha_benchmarks.sh` recording reproducible p50/p95/p99 histograms (`API-02` `AIS-140` `<1.8 ms`, `API-05` `TPL` Router `<4.0 ms`, `API-14` `BSA Sec 63` PDF `<35 ms`) into `tests/load/latest_benchmark_report.json`.
  2. Run `tests/e2e/golden_hour_full_loop.spec.ts` driving `P-01` `Rakshak` → `P-02` `108` Ambulance → `P-03` ER CMO → `P-04` Police SHO → Judge Split-Screen Simulator + `axe-core` WCAG 2.2 AA assertions (`0` critical/serious violations).
- **Deterministic `pass` Command:**
  ```bash
  bash scripts/run_oha_benchmarks.sh && pnpm exec playwright test
  ```

#### `TASK-39` — Run `/gstack-review` + `/gstack-qa` Pre-Landing Clinical, Security & CoERS Rule 01/02/03 Audit
- **Feature / Story:** Pre-Freeze Hardening (`R-01..R-12`, `CoERS Rules 01–05`) · **Owner:** `All Leads (1–4)` · **Estimate:** `M (3h)` · **Window:** `H38–H41` · **Depends On:** `TASK-25`, `TASK-38`
- **Steps:**
  1. Execute `/gstack-review` across full repo diff verifying: no secrets/keys in Git history (`gitleaks` / `rg`), `R-01` deterministic ATLS prompt lock intact, `R-05` `>=2` physical entropy check enforced on `PM-RAHAT`, `R-06` face blur + Zero-PII `Rah-Veer` verified.
  2. Verify root `README.md` includes quick-start (`just demo`), complete dataset/model licence table (**Rule 01**), uninflated Night/Monsoon/Rural failure-honesty table from `TASK-18` (**Rule 02**), and named Odisha Health/STA/`PM-RAHAT` deployment path (**Rule 04 & 05**).
- **Deterministic `pass` Command:**
  ```bash
  just check && just test && uv run python scripts/audit_coers_compliance.py
  ```

#### `TASK-40` — Deploy Cloud Parity Stack to Google Cloud `asia-south1` (Mumbai) via Terraform & Cloud Run
- **Feature / Story:** Sovereign Indian Cloud Residency (`ADR-0006`, `DEPLOYMENT.md`) · **Owner:** `Lead 1 (Rust & Infra)` · **Estimate:** `M (3h)` · **Window:** `H40–H43` · **Depends On:** `TASK-39`
- **Steps:**
  1. Validate `infra/terraform-gcp` (`region = "asia-south1"` Mumbai) provisioning Cloud Run services (`chakadola-web`, `chakadola-rakshak-pwa`, `chakadola-ingestor`, `chakadola-router`, `chakadola-crypto`, `chakadola-orchestrator`, `chakadola-vision`), Cloud SQL `PostgreSQL 16 + PostGIS`, WORM Evidence GCS bucket, and Secret Manager bindings.
  2. Verify `/healthz` across live Mumbai endpoints *and* verify local `just demo` continues running offline with zero cloud dependency (**Rule 03**).
- **Deterministic `pass` Command:**
  ```bash
  terraform -chdir=infra/terraform-gcp fmt -check && terraform -chdir=infra/terraform-gcp validate
  ```

#### `TASK-41` — Record Championship `120.0s` (`20s–70s–30s`) Live Repo Demo Video & Compile 1-Page Idea Card PDF
- **Feature / Story:** Official Unstop `#1849206` Submission Artifacts (`PITCH.md`, `Rule 03`) · **Owner:** `Lead 4 + Lead 3` · **Estimate:** `M (4h)` · **Window:** `H42–H46` · **Depends On:** `TASK-39`
- **Steps:**
  1. Record `CHAKADOLA_2Min_Demo_20_70_30.mp4` (`1920×1080`, `60fps`, crystal-clear voiceover + burned-in captions, strictly `≤ 120.0s` verified via `ffprobe`):
     - **`0:00–0:20` (`20s` Villain):** India `36.7` / Odisha `50.7` crash severity, `1.9%` trauma readiness double-transfer deaths, and `19.3%` `PM-RAHAT` 24h police-timeout crisis.
     - **`0:20–1:30` (`70s` 100% Live Repo Demo — Rule 03):** Live `CADP` NH-16 crash kinematic $\Delta v$ + face blur → real budget phone offline Odia ATLS voice coach + Zero-PII `Ed25519` `Rah-Veer` QR → `<4ms` `TPL`+`e-RaktKosh` survival route (including 8-min airway pit-stop) → 90s SHO 1-tap `eDAR`/`PM-RAHAT` ₹1.5L unlock + live `BSA Sec 63` PDF open → Split-Screen `58m vs 24m` Replay!
     - **`1:30–2:00` (`30s` Rule 02 Honesty & PanIIT Odisha Pilot):** Explicit Night/Monsoon/Rural failure table + plug-and-play pilot with Odisha Health & IT Dept, `108 EMAS`, `30,000 Rakshaks`, and CoERS `eDAR`/`TPL`/`Sanjaya`.
  2. Render 1-page `CHAKADOLA_Idea_Card.pdf` via `Typst`.
- **Deterministic `pass` Command:**
  ```bash
  test -f dist/submission/CHAKADOLA_Idea_Card.pdf && uv run python scripts/verify_submission_bundle.py --check-docs
  ```

#### `TASK-42` — Package Clean `chakadola_repo.zip` + Loose `README.md` & Pass Incognito Unstop `#1849206` Verification (`R-11`)
- **Feature / Story:** Final Submission Gate (`R-11`, `GIT_WORKFLOW.md §6`) · **Owner:** `All Leads (1–4)` · **Estimate:** `S (2h)` · **Window:** `H46–H48` · **Depends On:** `TASK-40`, `TASK-41`
- **Steps:**
  1. Run `just package-submission` producing `dist/submission/chakadola_repo.zip` (zero `.env`, zero `node_modules/`, zero `target/` bloat), loose top-level `dist/submission/README.md`, `CHAKADOLA_Idea_Card.pdf`, and `CHAKADOLA_2Min_Demo_20_70_30.mp4`.
  2. Extract `chakadola_repo.zip` into an isolated temp directory and run `just demo && hurl --test tests/contract/*.hurl` confirming 1-command judge reproducibility from the exact archive uploaded!
  3. Verify Google Drive submission folder (`Anyone with the link -> Viewer`) in a clean unauthenticated `agent-browser` incognito context (`HTTP 200`, loose `README.md` readable directly in Drive UI, MP4 streams cleanly) and tag `v1.0.0-coers-2027`.
- **Deterministic `pass` Command:**
  ```bash
  just package-submission && uv run python scripts/verify_submission_bundle.py --strict-clean-unzip
  ```

---

## 3. Ready-to-Use `.agent/tasks.json` Master Index (`/ralph-loop` `v3.3.1` Compatible)

Copy or generate `.agent/tasks.json` directly from this canonical lookup table (`TASK-05` also generates the individual `.agent/tasks/TASK-XX.json` files containing the `steps` and `pass` arrays above):

```json
[
  { "id": "TASK-01", "priority": 1,  "category": "foundation",   "feature": "FOUNDATION", "owner": "Lead-1", "title": "Scaffold Polyglot Workspace & Oxidized justfile", "passes": false },
  { "id": "TASK-02", "priority": 2,  "category": "foundation",   "feature": "DESIGN+API", "owner": "Lead-4", "title": "Author @chakadola/design-tokens & OpenAPI 3.1 shared-schemas", "passes": false },
  { "id": "TASK-03", "priority": 3,  "category": "foundation",   "feature": "E-01..E-14", "owner": "Lead-1", "title": "Provision PostGIS 16-3.4 + Redis 7 + OSRM Docker & SQL Migrations", "passes": false },
  { "id": "TASK-04", "priority": 4,  "category": "foundation",   "feature": "F-01,F-06",  "owner": "Lead-2", "title": "Seed Odisha NH-16 Graph, 18 ABDM HFR Hospitals, e-RaktKosh & CADP Clips", "passes": false },
  { "id": "TASK-05", "priority": 5,  "category": "foundation",   "feature": "RALPH-LOOP", "owner": "Lead-1", "title": "Hydrate .agent/tasks.json & TASK-01..42.json Specs", "passes": false },
  { "id": "TASK-06", "priority": 6,  "category": "rust-core",    "feature": "F-02",       "owner": "Lead-1", "title": "Implement Zero-Copy Rust AIS-140 $EPB/$PVT Parser & Checksum Verifier", "passes": false },
  { "id": "TASK-07", "priority": 7,  "category": "rust-core",    "feature": "F-02",       "owner": "Lead-1", "title": "Build API-02 Ingestion Webhook, 150m/30s Spatiotemporal Fusion & API-18 SSE Bus", "passes": false },
  { "id": "TASK-08", "priority": 8,  "category": "rust-core",    "feature": "F-04",       "owner": "Lead-1", "title": "Build rstar Spatial R-Tree Rakshak Geo-Mobilizer (<=1.5km, <0.5ms)", "passes": false },
  { "id": "TASK-09", "priority": 9,  "category": "rust-core",    "feature": "F-06",       "owner": "Lead-1", "title": "Implement Capacitated CoERS TPL + e-RaktKosh Survival-Maximizing Solver", "passes": false },
  { "id": "TASK-10", "priority": 10, "category": "rust-core",    "feature": "F-06,F-12",  "owner": "Lead-1", "title": "Enforce Two-Tier 8-Min Airway Stabilize-and-Roll Pit-Stop & ATCS Green Wave", "passes": false },
  { "id": "TASK-11", "priority": 11, "category": "rust-crypto",  "feature": "F-08",       "owner": "Lead-1", "title": "Implement Ed25519 Zero-PII Rah-Veer Proof-of-Assistance & Claim Verifier", "passes": false },
  { "id": "TASK-12", "priority": 12, "category": "rust-crypto",  "feature": "F-09",       "owner": "Lead-1", "title": "Build RFC 6962 SHA-256 Merkle Ledger & <35ms Typst BSA 2023 Sec 63 PDF", "passes": false },
  { "id": "TASK-13", "priority": 13, "category": "vision-imu",   "feature": "F-01",       "owner": "Lead-2", "title": "Build YOLO11s INT8 ONNX + ByteTrack Crash & Post-Impact Stall Detector", "passes": false },
  { "id": "TASK-14", "priority": 14, "category": "vision-imu",   "feature": "F-01",       "owner": "Lead-2", "title": "Implement 4-Point IPM Homography Delta-v Kinematics & PP-OCRv4 ANPR", "passes": false },
  { "id": "TASK-15", "priority": 15, "category": "vision-imu",   "feature": "F-14",       "owner": "Lead-2", "title": "Implement In-RAM Face/Plate Gaussian Blur & DPDP Sec 7(f) Logger", "passes": false },
  { "id": "TASK-16", "priority": 16, "category": "vision-imu",   "feature": "F-03",       "owner": "Lead-2", "title": "Export 85KB CrashAudioIMU-1DTCN-INT8 ONNX & South-Asian Pothole Filter", "passes": false },
  { "id": "TASK-17", "priority": 17, "category": "vision-imu",   "feature": "F-03,F-16",  "owner": "Lead-2", "title": "Implement API-03 Mobile/Edge SOS Codec (140-Char 2G-SMS & 48B Kavach-Tag LoRa)", "passes": false },
  { "id": "TASK-18", "priority": 18, "category": "vision-imu",   "feature": "RULE-02",    "owner": "Lead-2", "title": "Execute CoERS Rule 02 Failure-Honesty Benchmark Suite (Day/Night/Monsoon/Rural)", "passes": false },
  { "id": "TASK-19", "priority": 19, "category": "agents-voice", "feature": "F-01,F-11",  "owner": "Lead-3", "title": "Build Google ADK 2.17.1 CrashVerificationAgent (Gemini 2.5 Flash + Local Parity)", "passes": false },
  { "id": "TASK-20", "priority": 20, "category": "agents-voice", "feature": "F-05,F-11",  "owner": "Lead-3", "title": "Build Deterministic LangGraph 1.3.4 ATLS Triage FSM with Zero-Hallucination Lock", "passes": false },
  { "id": "TASK-21", "priority": 21, "category": "agents-voice", "feature": "F-05",       "owner": "Lead-3", "title": "Wire 3-Tier Indic Voice (<18ms Opus + Sarvam Saaras/Bulbul + Bhashini + sherpa-onnx)", "passes": false },
  { "id": "TASK-22", "priority": 22, "category": "agents-voice", "feature": "F-06,F-10",  "owner": "Lead-3", "title": "Build ER TPL Shift Heartbeat (API-07), 30m Soft-Lock (API-08) & e-RaktKosh UHI (API-09)", "passes": false },
  { "id": "TASK-23", "priority": 23, "category": "agents-voice", "feature": "F-07",       "owner": "Lead-3", "title": "Implement LangGraph PM-RAHAT S.O. 2489(E) Pre-Auth, VAHAN MVAF & 90s SHO Sign-Off", "passes": false },
  { "id": "TASK-24", "priority": 24, "category": "agents-voice", "feature": "F-15",       "owner": "Lead-3", "title": "Implement CoERS Sanjaya & Odisha RATH Post-Incident MOI GeoJSON Sink (API-16)", "passes": false },
  { "id": "TASK-25", "priority": 25, "category": "agents-voice", "feature": "R-01",       "owner": "Lead-3", "title": "Build Promptfoo 100-Case Adversarial Clinical Safety & Statutory Red-Team Gate", "passes": false },
  { "id": "TASK-26", "priority": 26, "category": "web-console",  "feature": "DESIGN",     "owner": "Lead-4", "title": "Build apps/web Shell: SarvamxGemini 288px Rail, Day/Night, Chakadola Eye & 64px Omnibox", "passes": false },
  { "id": "TASK-27", "priority": 27, "category": "web-console",  "feature": "F-06,F-12",  "owner": "Lead-4", "title": "Build Live Odisha NH-16 MapLibre GL Trauma Mesh Canvas & <5ms SSE Streamer", "passes": false },
  { "id": "TASK-28", "priority": 28, "category": "web-console",  "feature": "F-10",       "owner": "Lead-4", "title": "Build Hospital ER Trauma CMO Pre-Alert Drawer, Blood Soft-Lock & 1-Tap TPL Heartbeat", "passes": false },
  { "id": "TASK-29", "priority": 29, "category": "web-console",  "feature": "F-07,F-09",  "owner": "Lead-4", "title": "Build Police SHO 90s eDAR/PM-RAHAT 1-Tap Approval & BSA Sec 63 PDF Drawer", "passes": false },
  { "id": "TASK-30", "priority": 30, "category": "web-console",  "feature": "F-13",       "owner": "Lead-4", "title": "Build Split-Screen Live Survival Replay & Chaos Fault-Injection Simulator", "passes": false },
  { "id": "TASK-31", "priority": 31, "category": "web-console",  "feature": "HALLMARK",   "owner": "Lead-4", "title": "Run Hallmark sloplint, WCAG 2.2 AA Contrast & front-end-checklist Gate on apps/web", "passes": false },
  { "id": "TASK-32", "priority": 32, "category": "rakshak-pwa",  "feature": "F-03,F-05",  "owner": "Lead-4", "title": "Generate Chakadola Brand Icons (web-asset-generator) & <12MB Offline Workbox PWA", "passes": false },
  { "id": "TASK-33", "priority": 33, "category": "rakshak-pwa",  "feature": "F-03",       "owner": "Lead-2", "title": "Wire WASM 1D-TCN Crash Detector, 15s Siren Cancel & HTTPS->2G SMS->BLE Cascade", "passes": false },
  { "id": "TASK-34", "priority": 34, "category": "rakshak-pwa",  "feature": "F-05",       "owner": "Lead-4", "title": "Build Bloody-Hand Platinum-10 ATLS Voice Coach (>=64px Pills, Odia/Tamil/Hindi/En)", "passes": false },
  { "id": "TASK-35", "priority": 35, "category": "rakshak-pwa",  "feature": "F-08",       "owner": "Lead-4", "title": "Build Offline TweetNaCl Ed25519 Zero-PII Rah-Veer QR Handshake & PFMS Claim Card", "passes": false },
  { "id": "TASK-36", "priority": 36, "category": "rakshak-pwa",  "feature": "R-07",       "owner": "Lead-4", "title": "Verify apps/rakshak-pwa 100% Air-Gapped Offline Execution via CDP Network Cut", "passes": false },
  { "id": "TASK-37", "priority": 37, "category": "qa-release",   "feature": "API-01..18", "owner": "Lead-1", "title": "Author & Pass Full 18-Endpoint hurl Golden-Hour Contract Suite", "passes": false },
  { "id": "TASK-38", "priority": 38, "category": "qa-release",   "feature": "PERF+E2E",   "owner": "Lead-1", "title": "Execute oha High-Concurrency Benchmark & Playwright + axe-core Multi-Persona E2E", "passes": false },
  { "id": "TASK-39", "priority": 39, "category": "qa-release",   "feature": "R-01..R-12", "owner": "All",    "title": "Run /gstack-review + /gstack-qa Pre-Landing Clinical, Security & Rule 01/02/03 Audit", "passes": false },
  { "id": "TASK-40", "priority": 40, "category": "qa-release",   "feature": "GCP-MUMBAI", "owner": "Lead-1", "title": "Deploy Cloud Parity Stack to Google Cloud asia-south1 (Mumbai) via Terraform & Cloud Run", "passes": false },
  { "id": "TASK-41", "priority": 41, "category": "qa-release",   "feature": "DEMO-FILM",  "owner": "Lead-4", "title": "Record Championship 120.0s (20s-70s-30s) Live Repo Demo Video & 1-Page Idea Card PDF", "passes": false },
  { "id": "TASK-42", "priority": 42, "category": "qa-release",   "feature": "UNSTOP-SHIP","owner": "All",    "title": "Package Clean chakadola_repo.zip + Loose README.md & Pass Incognito Unstop Verification", "passes": false }
]
```

---

## 4. Bulk GitHub Issues Import Command (`gh` CLI One-Liner)

To push all `42` tasks directly into your private GitHub repository's Issues tracker with labels (`epic`, `feature`, `owner`):

```bash
jq -c '.[]' .agent/tasks.json | while read -r task; do
  id=$(echo "$task" | jq -r '.id')
  title=$(echo "$task" | jq -r '.title')
  cat=$(echo "$task" | jq -r '.category')
  feat=$(echo "$task" | jq -r '.feature')
  owner=$(echo "$task" | jq -r '.owner')
  gh issue create \
    --title "[$id] $title ($feat)" \
    --label "$cat,$owner" \
    --body "Canonical specification, implementation steps, and deterministic \`pass\` gate defined in \`docs/08-project/BACKLOG.md\` under **$id**."
done
```
