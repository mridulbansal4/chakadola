# TEAM TOPOLOGY, RACI MATRIX & `CAPTAIN` MERGE PROTOCOL — CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA (`ଚକାଡୋଳା`)** · Competition: **IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027** (`Unstop #1849206`, Theme 03) · Owner: Chief Execution Officer & Engineering Lead · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [SKILLS_AND_EXECUTION_PLAYBOOK](../00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md) · [BACKLOG](./BACKLOG.md) · [GIT_WORKFLOW](../03-engineering/GIT_WORKFLOW.md) · [TESTING](../03-engineering/TESTING.md)

---

## 1. Championship Pod Philosophy: Zero-Handoff Vertical Ownership

**CHAKADOLA** spans four deeply technical domains—sub-millisecond Rust systems/cryptography, edge computer vision + physics/IMU kinematics, clinical/statutory agentic AI + Indic voice, and fluid offline-capable interfaces. To ship at championship quality without merge-conflict gridlock:
1. **Strict Directory Isolation:** Each Lead owns dedicated workspace directories (`crates/*`, `services/vision-moi`, `services/agent-orchestrator`, `apps/*`) joined purely over the version-locked `api/openapi.yaml` + `@chakadola/shared-schemas` contract (`TASK-02`).
2. **Elastic 4-Person OR 2-Person Compression:** Per CoERS Road Safety Hackathon rules (`1–4` members per team), our architecture cleanly scales from a **4-Lead Pod** down to an ultra-high-leverage **2-Co-Founder Pod** (`You + Your Friend`) running parallel Cursor `/ralph-loop` agents!

```mermaid
flowchart TB
  Contract["api/openapi.yaml + packages/shared-schemas + DESIGN.md\n(Locked in Phase 0: TASK-02)"]
  L1["Lead 1: Rust Core & GCP Infra\ncrates/chakadola-{ingestor,router,crypto}\ninfra/docker & terraform-gcp"]
  L2["Lead 2: Vision MOI, Audio/IMU & Evals\nservices/vision-moi + ai/models + ai/evals\nhardware/kavach-tag"]
  L3["Lead 3: Google ADK, LangGraph, Voice & DPI\nservices/agent-orchestrator\nOpus + Sarvam + Bhashini + PM-RAHAT"]
  L4["Lead 4: Sarvam×Gemini UI, Offline PWA & Film\napps/web + apps/rakshak-pwa\n120s Demo Video & Idea Card"]

  Contract --> L1
  Contract --> L2
  Contract --> L3
  Contract --> L4
  L1 & L2 & L3 & L4 --> Captain["`captain` Merge-Train Gate\njust check && hurl --test && just demo == GREEN"]
```

---

## 2. Four-Lead Pod Topology (Roles, Directories & Backlog Ownership)

### Lead 1 — Principal Rust Systems, Cryptographic Ledger & Cloud Infrastructure Lead
- **Owned Directories:** `crates/chakadola-ingestor/`, `crates/chakadola-router/`, `crates/chakadola-crypto/`, `infra/docker/`, `infra/migrations/`, `infra/terraform-gcp/`, `tests/load/`, `justfile`.
- **Owned Backlog Tasks (`14` Tasks):** `TASK-01`, `TASK-03`, `TASK-05`, `TASK-06`, `TASK-07`, `TASK-08`, `TASK-09`, `TASK-10`, `TASK-11`, `TASK-12`, `TASK-37`, `TASK-38`, `TASK-40` (+ `TASK-39`/`TASK-42` joint).
- **Core Deliverables & SLO Accountability:**
  - `<1.8 ms` p99 Odisha STA `AIS-140` `$EPB`/`$PVT` parser, `150m/30s` spatiotemporal crash deduplicator, and `<5 ms` SSE operational bus (`F-02`, `API-02`, `API-18`).
  - `<0.5 ms` `rstar` `Rakshak` geo-mobilizer (`F-04`) and `<4.0 ms` `OSRM` + `CoERS TPL` + `e-RaktKosh` survival solver enforcing the **Two-Tier "8-Minute Airway Stabilize-and-Roll" CHC Pit-Stop invariant (`R-02`)** + `ATCS` green-corridor signal lease (`F-06`, `F-12`).
  - `Ed25519` Zero-PII `Rah-Veer` Proof-of-Assistance (`F-08`), RFC 6962 `SHA-256` Merkle ledger, `<35 ms` `Typst` statutory **BSA 2023 Section 63(4)(c) PDF** (`F-09`), and Google Cloud `asia-south1` (Mumbai) deployment.
- **Primary Cursor Skills:** `rustyard` MCP, `karpathy-guidelines`, `postgres`, `gstack-plan-eng-review`, `gstack-ship`, `captain`.

### Lead 2 — Computer Vision Kinematics, Edge Audio/IMU Physics & CoERS Rule 02 Evals Lead
- **Owned Directories:** `services/vision-moi/`, `ai/models/`, `ai/datasets/`, `ai/evals/`, `hardware/kavach-tag/`, `scripts/seed_odisha_nh16.py`, `NOTICE.md`.
- **Owned Backlog Tasks (`8` Tasks):** `TASK-04`, `TASK-13`, `TASK-14`, `TASK-15`, `TASK-16`, `TASK-17`, `TASK-18`, `TASK-33` (paired with Lead 4).
- **Core Deliverables & SLO Accountability:**
  - `YOLO11s` INT8 ONNX + `ByteTrack` + 4-point IPM homography $\Delta v$ & ejection kinematics + `PP-OCRv4` hit-and-run ANPR (`F-01`, `M-01`, `M-02`, `M-07`).
  - Mandatory **in-RAM Gaussian face & bystander-plate blur** before disk/GCS write (`F-14`, `DPDP Act 2023 Sec 7(f)`).
  - `85 KB` `CrashAudioIMU-1DTCN-INT8` ONNX model (`96.4%` recall, `<0.1%` Indian pothole false-positive rate), `140-char` `CHK1` `2G` GSM SMS & `48-byte` `Kavach-Tag` LoRa binary codec (`F-03`, `F-16`).
  - **CoERS Rule 01 & Rule 02 Gatekeeper:** Complete dataset/model attribution (`NOTICE.md`) and uninflated Daylight / Night High-Beam Glare / Monsoon Rain / Rural Dead-Zone failure-honesty matrix (`TASK-18`).
- **Primary Cursor Skills:** `karpathy-guidelines`, `vitest-best-practices`, `ralph-loop`, `benchmark-models`.

### Lead 3 — Agentic Clinical/Statutory AI (`Google ADK` + `LangGraph`), Indic Voice & DPI Protocols Lead
- **Owned Directories:** `services/agent-orchestrator/`, `ai/prompts/`, `ai/evals/promptfoo_atls_safety.yaml`, `apps/rakshak-pwa/public/audio/atls-opus/`.
- **Owned Backlog Tasks (`7` Tasks):** `TASK-19`, `TASK-20`, `TASK-21`, `TASK-22`, `TASK-23`, `TASK-24`, `TASK-25`.
- **Core Deliverables & SLO Accountability:**
  - **Google ADK `2.17.1`** (`Gemini 2.5 Flash` on Vertex AI `asia-south1` + `local_deterministic` offline parity) `CrashVerificationAgent` (`F-11`, `M-04`).
  - **LangGraph `1.3.4` Clinical & Statutory State Machines:** `ClinicalTriageFSM` (`F-05`, **100% hard-locked to enum-verified `AtlsVerifiedPromptId` outputs—0% free-form LLM medical generation `R-01`**) and `PMRahatComplianceFSM` (`F-07`, Gazette `S.O. 2489(E)` Clauses `6.3–7.9`, `VAHAN` `MVAF` bucket routing, `T+18h` DC escalation, `<90s` 1-tap SHO `eDAR Victim ID` unlock).
  - **3-Tier Indic Voice (`M-06`):** `<18 ms` Odia/Tamil/Hindi/English Opus ATLS bank + **Sarvam AI (`Saaras v3` / `Bulbul v2`)** + **MeitY `Bhashini` (`IndicConformer` / `IITM`)** + offline `sherpa-onnx`.
  - ABDM `e-RaktKosh` UHI `nic2008:86906` discovery (`API-09`), ER `TPL` soft-lock (`F-10`), CoERS `Sanjaya` / Odisha `RATH` GeoJSON sink (`F-15`), and `100-case` `Promptfoo` red-team suite.
- **Primary Cursor Skills:** `karpathy-guidelines`, `gstack-plan-eng-review`, `agent-reach`, `ralph-loop`.

### Lead 4 — Sovereign Fluid Design (`Sarvam × Gemini`), Offline `Rakshak` PWA & Championship Film Lead
- **Owned Directories:** `apps/web/`, `apps/rakshak-pwa/`, `packages/design-tokens/`, `packages/shared-schemas/`, `tests/e2e/`, `dist/submission/` (Video + Idea Card).
- **Owned Backlog Tasks (`13` Tasks):** `TASK-02`, `TASK-26`, `TASK-27`, `TASK-28`, `TASK-29`, `TASK-30`, `TASK-31`, `TASK-32`, `TASK-34`, `TASK-35`, `TASK-36`, `TASK-41` (+ `TASK-39`/`TASK-42` joint).
- **Core Deliverables & SLO Accountability:**
  - `apps/web` Next.js `15.1` Unified Command Console implementing [`DESIGN.md`](../../DESIGN.md) (`#FCFCFC` Day / `#0B0D12` Night, geometric *Chakadola* concentric eye, `288px` rail, `64px` pill omnibox, `MapLibre` NH-16 `PMTiles` mesh, ER CMO `TPL` Desk, Police SHO 90s `PM-RAHAT` + `BSA Sec 63` drawer, and **Split-Screen `58m vs 24m` Survival & Chaos Replay Simulator `F-13`**).
  - `apps/rakshak-pwa` `<12 MB` 100% offline Workbox PWA with **`≥64px` bloody-hand / wet-thumb Odia/Tamil/Hindi ATLS controls**, `15s` cancel siren + `2G` SMS fallback, and `TweetNaCl` `Ed25519` Zero-PII `Rah-Veer` QR handshake (`F-03`, `F-05`, `F-08`).
  - Zero-slop `Hallmark` `sloplint` gate + **strict `120.0s` (`20s–70s–30s`) live repo demo film** & 1-Page Idea Card PDF.
- **Primary Cursor Skills:** `21st-ui-build`, `apple-design`, `hallmark`, `web-asset-generator`, `shadcn`, `e2e-tester`, `agent-browser`.

---

## 3. Two-Person Pairing Compression (`You + Your Friend` High-Speed Split)

When executing as a **2-person duo**, merge the 4 roles along the clean **Backend/Physics Systems vs. Agentic AI/Product Surfaces** boundary so the two teammates never touch the same file at the same time:

| Co-Founder | Combined Roles | Owned Folders (Zero Overlap!) | Assigned Backlog Tasks (`21` Each) | Parallel `/ralph-loop` Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **Co-Founder A *(Systems, Rust, Vision/IMU & Cloud)*** | **Lead 1 + Lead 2** | `crates/*`, `services/vision-moi/`, `infra/*`, `ai/models/`, `ai/datasets/`, `tests/contract/`, `tests/load/`, `justfile` | `TASK-01, 03, 04, 05, 06..18, 37, 38, 40` (+ joint `39, 42`) | Lock `TASK-01, 03, 04, 05` in Hours `0–4`; run autonomous `/ralph-loop` across Rust crates (`TASK-06..12`) while building Vision `MOI` & Rule 02 evals (`TASK-13..18`). |
| **Co-Founder B *(Agentic AI, Indic Voice/DPI, Fluid UI/PWA & Film)*** | **Lead 3 + Lead 4** | `packages/*`, `services/agent-orchestrator/`, `apps/web/`, `apps/rakshak-pwa/`, `ai/prompts/`, `tests/e2e/` | `TASK-02, 19..32, 33..36, 41` (+ joint `39, 42`) | Lock `TASK-02` (`tokens.css` + `shared-schemas`) in Hour `2`; build ADK/LangGraph + Odia Voice + `PM-RAHAT` (`TASK-19..25`), then ship `apps/web` & `apps/rakshak-pwa` (`TASK-26..36`) + `120s` Film (`TASK-41`). |

---

## 4. Full RACI Matrix Across All Canonical Features (`F-01` to `F-16`) & Release Gates

Legend: **`R`** = Responsible (writes code & tests) · **`A`** = Accountable (final SLO & quality sign-off; exactly one `A` per row) · **`C`** = Consulted · **`I`** = Informed.

| ID | Feature / Workstream | Lead 1 *(Rust & Infra)* | Lead 2 *(Vision, IMU & Evals)* | Lead 3 *(ADK, Voice & DPI)* | Lead 4 *(UI, Offline PWA & Film)* |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **`F-01`** | RTSP Roadside Crash Kinematics (`YOLO11s` + Homography $\Delta v$ + ANPR) | `C` | **`A / R`** | `R` *(ADK M-04)* | `I` |
| **`F-02`** | Rust `AIS-140` `$EPB`/`$PVT` High-Throughput Collision Ingestor (`<1.8 ms`) | **`A / R`** | `C` | `I` | `I` |
| **`F-03`** | Offline Smartphone `1D-TCN` `IMU + Acoustic` Detector & `2G-SMS/BLE` Cascade | `C` *(API-03)* | **`A / R`** *(M-03)* | `I` | `R` *(PWA UI)* |
| **`F-04`** | Zero-Install Bystander & Odisha `Rakshak` R-Tree Geo-Mobilization (`≤1.5 km`) | **`A / R`** | `C` *(Seed)* | `C` | `R` *(PWA Link)* |
| **`F-05`** | Hallucination-Free Multilingual Voice ATLS Coach (Odia, Tamil, Hindi, En) | `I` | `C` *(Evals)* | **`A / R`** *(FSM+Voice)* | `R` *(64px UI)* |
| **`F-06`** | Dynamic Capacitated `CoERS TPL` + `e-RaktKosh` Router + 8-Min Airway Pit-Stop | **`A / R`** | `C` *(HFR Seed)* | `R` *(UHI API-09)* | `C` *(Map Polyline)* |
| **`F-07`** | `<5-Min` Cryptographic `eDAR ↔ NHA TMS 2.0` (`PM-RAHAT` ₹1.5L) Bridge | `C` *(Merkle)* | `I` | **`A / R`** *(S.O. 2489E)* | `R` *(SHO 1-Tap UI)* |
| **`F-08`** | Zero-PII `Ed25519` Cryptographic `Rah-Veer` (₹25,000) Proof-of-Assistance | **`A / R`** *(Crypto)* | `I` | `C` *(eDAR Hash)* | `R` *(TweetNaCl QR)* |
| **`F-09`** | RFC 6962 `SHA-256` Merkle Ledger & `<35ms` `Typst` `BSA 2023 Sec 63` PDF | **`A / R`** | `C` *(Clip Hash)* | `C` | `R` *(PDF Drawer)* |
| **`F-10`** | 1-Tap Hospital ER Pre-Alert, 30-Min Trauma-Bay Soft-Lock & `TPL` Heartbeat | `C` *(Re-Route)* | `I` | **`A / R`** *(API-07/08)* | `R` *(ER CMO Desk)* |
| **`F-11`** | Google ADK (`v2.17.1`) + LangGraph (`v1.3.4`) Multi-Agent Command Co-Pilot | `C` *(SSE Bus)* | `C` | **`A / R`** | `R` *(64px Omnibox)* |
| **`F-12`** | Dynamic `300m` `ATCS` Green-Corridor Preemption & CoERS `VEERA` Trigger | **`A / R`** | `C` *(Entrapment)* | `I` | `R` *(Map Animation)* |
| **`F-13`** | Split-Screen Live Judge Replay (`58m vs 24m`) & Chaos Fault-Injection Simulator | `R` *(Solver Replay)* | `C` *(CADP Clips)* | `C` | **`A / R`** |
| **`F-14`** | `DPDP Act 2023 Sec 7(f)` Vital-Interest Ledger & In-RAM Face/Plate Privacy Guard | `C` *(DB Trigger)* | **`A / R`** *(Blur)* | `C` *(ABDM Transition)* | `I` |
| **`F-15`** | CoERS `Sanjaya` & Odisha `RATH` Post-Incident `MOI` GeoJSON Severity Sink | `I` | `C` | **`A / R`** | `I` |
| **`F-16`** | Optional `₹690` `Kavach-Tag` Crash Beacon & `₹1,450` `Rakshak-Box` LoRa Spec | `C` *(Binary Parse)* | **`A / R`** | `I` | `I` |
| **`QA-01`** | CoERS Rule 01 Attribution (`NOTICE.md`) & Rule 02 Night/Monsoon Honesty Matrix | `C` | **`A / R`** | `R` *(Promptfoo)* | `C` *(README/Slide)* |
| **`QA-02`** | CoERS Rule 03 `just demo` Parity, `120s` Video & Unstop `#1849206` Incognito Gate | `R` *(Clean Unzip)* | `C` | `R` *(Script/Voice)* | **`A / R`** *(Film/Drive)* |

---

## 5. `captain` Merge-Train Protocol (Keeping `main` 100% Green & Demo-Ready)

Because any broken commit on `main` stalls Demo Video recording and violates **CoERS Rule 03**, **Lead 1 acts as Release `captain`** (using the `gstack` `captain` skill) enforcing a strict **4-Stage Merge Train**:

```mermaid
sequenceDiagram
    participant Dev as Feature Branch (feat/F-xx-...)
    participant Rustyard as Rustyard 0.18.0 Local Gate
    participant Review as /gstack-review Safety Check
    participant Captain as `captain` Merge Queue (main)

    Dev->>Rustyard: 1. Run `just check && just test`
    Rustyard-->>Dev: Clippy + Ruff + Mypy + Biome + Nextest + Pytest + Vitest == 0 warnings
    Dev->>Review: 2. Run `/gstack-review` (and `sloplint` if UI)
    Review-->>Dev: Verify R-01 (no free-form medical LLM), R-06 (0 PII in eDAR), DESIGN.md compliance
    Dev->>Captain: 3. Open Squash-PR referencing `[TASK-XX, F-YY]`
    Captain->>Captain: 4. Rebase onto `main` + boot `just demo` + run `hurl --test tests/contract/*.hurl`
    Captain-->>Captain: Squash-merge to `main` (Tag milestone if Phase boundary)
```

### Hard Rules of the `captain` Merge Train
1. **Contract Changes Land First, Alone:** Any modification to `api/openapi.yaml`, `packages/shared-schemas`, or `packages/design-tokens/tokens.css` is merged as a standalone `<50-line` PR and announced immediately so no branch builds against stale DTOs.
2. **Never Break `CHAKADOLA_CLOUD_AI_MODE=local_deterministic`:** Every PR touching `services/agent-orchestrator` or `services/vision-moi` must pass `hurl` contract tests with external internet/GCP credentials **unset**—guaranteeing offline judge reproducibility at every single commit.
3. **15-Minute Revert SLA:** If any post-merge smoke test or `just demo` boot regressions surface on `main`, `captain` reverts the squash commit within `15 minutes` rather than debugging live on `main`.
4. **Feature Freeze at `T - 12 Hours` (`v0.9.0-rehearsal-freeze`):** Twelve hours before the Unstop `#1849206` deadline, `/gstack-freeze` locks feature merges; only bugfixes, documentation polish, `120.0s` video recording (`TASK-41`), and clean-unzip verification (`TASK-42`) are permitted.

---

## 6. Communication Cadence & Conflict-Free Decision Protocol

- **Cadence During Active Build Sprint:**
  - **Every 4 Hours (`10-Minute` Standup Sync):** Each Lead reports three bullets only: *(1) `TASK-XX` merged since last sync, (2) Next `TASK-YY` in `/ralph-loop`, (3) Any OpenAPI contract change or blocker `>20 minutes` old.*
  - **20-Minute Blocker Escalation Rule:** No teammate silently wrestles an environment, Docker, or ONNX bug for `>20 minutes`; drop `<promise>BLOCKED:...</promise>` context in the shared war-room channel and pair-swarm immediately.
- **Tie-Breaker Authority (`Single Accountable Owner`):**
  - *Clinical Safety & Statutory `PM-RAHAT` / `DPDP` Fidelity:* **Lead 3** holds veto power (`R-01` & `R-06` are never compromised for flashiness).
  - *Latency SLOs, Cryptographic Integrity & `just demo` Stability:* **Lead 1 (`captain`)** holds veto power.
  - *CoERS Rule 02 Failure-Honesty Metrics:* **Lead 2** holds veto power (zero cherry-picked or inflated accuracy claims).
  - *Visual Craft (`DESIGN.md` / `Hallmark` Floor) & `120.0s` Film Cut:* **Lead 4** holds veto power.
