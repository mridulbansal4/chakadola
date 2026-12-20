# WAR ROOM COUNCIL — EXTREME "RED-DEVIL" JUDGE ADVERSARIAL AUDIT (`TASK-51`)

> **Operation:** `/war-room-council` — Blue Team vs. Red Team Dialectical Combat + 10 CoERS/Odisha/DPI Dynamic Jury Seats + 11-Seat Supreme Pantheon (50–100x Recursive Metacognition)
> **Target System:** **CHAKADOLA (`ଚକାଡୋଳା`)** (`g:\chakadola`) — *IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop `#1849206`, Theme 03)*
> **Audit Date:** `2026-12-20` (Live Loopback Probe against `:3000`, `:3001`, `:8080`, `:8081`, `:8082`, `:8083`, PostGIS `:5432`, `dist-submission/chakadola_repo.zip`, and Windows PowerShell 5.1 Toolchain)
> **Auditor:** `war-room` (`TASK-51`, Read-Only Strategic & Forensic Auditor)

---

## EXECUTIVE VERDICT (READ THIS IN 60 SECONDS)

**CHAKADOLA's core polyglot engineering is championship-calibre** — live loopback testing confirmed `18/18` canonical OpenAPI contract tests passing, `116/116` orchestrator tests (including `175` clinical/statutory/PII red-team cases with `0` hallucinations), `36/36` vision tests, `42/42` web unit tests (`0` design-token lint violations), `57/57` PWA unit tests, `66/66` Rust workspace tests, `143 µs` survival routing solves, and valid `%PDF-1.4` (`5,808 B`) **BSA 2023 Section 63** court certificates on fresh incidents.

**HOWEVER — IF SUBMITTED RIGHT NOW AS-IS, AN EXTREME "RED-DEVIL" IIT MADRAS CoERS EVALUATOR HAS SEVEN (`7`) HARD `P0` REJECTION TRIGGERS THAT CAN DISQUALIFY OR CRIPPLE THE ENTRY IN UNDER 4 MINUTES:**

1. **`P0-01` (`chakadola_repo.zip` Missing Half the Built Application!):** `scripts/package_unstop_submission.py` runs `git archive HEAD` and only prints a non-fatal stderr warning when the working tree is dirty (`145` modified + `39` untracked items). The current `dist-submission/chakadola_repo.zip` (`18.04 MB`, `642` entries) is **completely missing** `/vision`, `M-09`/`M-10` ML routes (`ml_algorithms.py`, `routes/vision_ml.py`), `dashcam_flow.py`, `packages/design-tokens/brand/*.svg` (**breaking the hero logo on Line 5 of `README.md`!**), and `48/64` offline ATLS WAVs (`or`/`ta`/`hi`), while `dist-submission/README.md` claims they exist (**CoERS Rule 03 violation**).
2. **`P0-02` (`README.md` §6.1 & `IDEA_CARD.md` Contradict `stratified_eval.json` & `/benchmarks` on Every Vision Metric!):** `README.md:153-169`, `scripts/package_unstop_submission.py:50-51`, and `DATASETS_AND_CLIPS_MANIFEST.md:13` state *"Every number below matches `data/models/stratified_eval.json`... All 17/17 real crashes were missed (0.0% recall), FPR 0.000, p50 5018.6 ms"*. On disk and live on `http://localhost:3000/benchmarks`, `stratified_eval.json` (`M-02b DashcamCrashNet` 5-Fold OOF) actually reports **Overall Recall `47.1%` (`8/17`), `DAY` Recall `50.0%`, `DAY` FPR `25.0%` (`5/20`), `NIGHT_GLARE` Recall `33.3%`, `MONSOON_RAIN` Recall `50.0%`, and `1082 ms` latency**! Under **CoERS Rule 02**, claiming `README.md` matches the JSON on disk while every cell disagrees destroys statistical credibility.
3. **`P0-03` (`NOTICE.md` Does Not Exist + Untracked `AGPL-3.0` `yolo11n.onnx` & `CC BY-NC 4.0` Attribution Gap):** `PROJECT_BRIEF.md:171` and `DATASETS_AND_CLIPS_MANIFEST.md:187` claim `NOTICE.md` exists and passes legal checks — yet **`NOTICE.md` is completely missing from the repository**, while `CC BY-NC 4.0` clips/WAVs and an untracked `10.72 MB` `AGPL-3.0` `data/models/yolo11n.onnx` sit in the tree without a root third-party `NOTICE.md` (**CoERS Rule 01 & FAQ #15**).
4. **`P0-04` (`rakshak-pwa` Docker Build Wipes `public/audio/manifest.json` to `{}` -> Silent Odia/Tamil/Hindi Tier-1 Audio Failure on `:3001`!):** Live probe of `http://127.0.0.1:3001/audio/manifest.json` returned **`{}` (`3` bytes)**! Because `apps/rakshak-pwa/Dockerfile` omits `COPY data/audio_bank data/audio_bank` (and `public/audio/` is gitignored), `prebuild` (`scripts/sync-assets.mjs`) sees no `/repo/data/audio_bank` inside Docker and **overwrites `public/audio/manifest.json` with `{}`**. Combined with `apps/rakshak-pwa/src/voice/audio.ts:76-88` never calling live `fetch(apiAudioUrl)` on cache miss, Tier-1 offline Odia voice silently degrades to `text-only` in clean Docker builds!
5. **`P0-05` (`apps/web/Dockerfile` Omits `public/` in Next.js Standalone -> HTTP `404` on All Brand Icons & OG Image on `:3000`):** Live probe of `http://127.0.0.1:3000/favicon.svg`, `/favicon.ico`, and `/og-image.png` all returned **`HTTP 404 Not Found`**, polluting browser DevTools console immediately on load.
6. **`P0-06` (`/sho` Zero-Pending-Case Trap -> Judge Can NEVER Click `"Approve eDAR victim ID"` or See a Live Countdown Ring!):** Live probe of `:8080/api/v1/pm-rahat/cases` showed **`total=19, pending=0, verified=19`**. Because `/api/v1/simulator/replay` (`simulator.py:155-158`) auto-approves every PM-RAHAT case (`POLICE_VERIFIED_ACTIVE`), `CaseDetail.tsx:176` hides `<ApproveForm />` on 100% of cases and shows a static `"Sealed"` ring. Worse, on cold start (`0` cases), `/sho` has no in-place dossier generator button!
7. **`P0-07` (Rehydrated PostGIS Incidents Return HTTP `404` on `/audit` Merkle Proof & `/sho` `BSA Sec 63 PDF` After Container Restart!):** Live probe of `16/20` rehydrated incidents on `:8080` (`GET /api/v1/incidents/f9679f01-.../merkle-proof` and `/bsa63.pdf`) returned **`HTTP 404 Not Found`**! `ledger_store.py` mirrors Merkle leaves to PostGIS `merkle_audit_leaves` *"so the audit trail survives restarts"*, **but `routes/audit.py:20-45` never reads back from PostGIS when `chakadola-router` restarts with empty RAM**, and `reload_recent()` never rehydrates `routing_decisions` or `triage_assessments`!

---

## SECTION 1 — CONVENED WAR ROOM COUNCIL ROSTER

### 1.1 Standing Core & Domain Bench Pairs (Active LEAD Mode)
| Pair | Blue Team Sovereign Architect | Red Team Adversarial Counterpart | Clash Focus on CHAKADOLA |
| :---: | :--- | :--- | :--- |
| **3** | **Patrick Jane ◇** (Judge Psychology Cold-Reader) | **Sherlock Holmes ◇** (Forensic Byte-for-Byte Auditor) | Hour-9 evaluator click fatigue vs. forensic diff of `README.md`, `openapi.yaml`, `chakadola_repo.zip`, and `:8080` payloads |
| **5** | **Harvey Specter ◇** + **Dr. R.S. Sharma** (Statutory DPI) | **Saul Goodman ◇** + **Amitabh Kant** (Loopholes & Execution) | `NOTICE.md`, `AGPL-3.0` / `CC BY-NC 4.0` hygiene, `S.O. 2489(E)` `/sho` dead-end, `BSA Sec 63` `404` after restart |
| **6** | **Mike Ross ◇** (Roadside Empathy) | **Bryan Stevenson** (Frontline Exclusion Auditor) | Silent Odia Tier-1 audio (`manifest.json = {}`) on `:3001` leaving low-literacy *Rakshaks* without voice guidance |
| **7** | **Steve Jobs †** (Zero-Clutter 45s Wow) | **Jeff Bezos** (Working Backwards Customer/Judge FAQ) | Calm Sarvam×Gemini shell vs. cold-start empty states that kick judges off `/er`, `/sho`, and `/audit` |
| **9** | **Andrej Karpathy** (Pragmatic ONNX/FSM Baselines) | **Yann LeCun** (Anti-Hallucination & Eval Rigour) | `R-01` deterministic lock vs. `README.md` `0%` recall text contradicting `47.1%` 5-fold OOF `stratified_eval.json` |
| **12** | **Charlie Munger †** (Pre-Mortem Inversion) | **Nassim Nicholas Taleb** (Antifragility & Restart Survival) | Container-restart state split (`PostGIS` has incidents while `router` RAM loses Merkle proofs -> `404`) |
| **16** | **Jony Ive** (Serene Restraint) | **Don Norman** (Explicit Signifiers & Cold-Start Affordances) | Hidden solver button on `/`, `0 inbound` default tab on `/er`, `0 pending` queue on `/sho`, missing `⌘J` Judge Verify |
| **Health** | **Dr. Devi Shetty + Dr. Atul Gawande** (90s Checklists) | **Dr. Naresh Trehan + Dr. Soumya Swaminathan** (ICMR/Clinical Rigour) | `Tangi CHC` 8-min airway pit-stop missing from `GET /api/v1/incidents` -> invisible on `/er?hfr=IN0410000214` |
| **Cyber** | **Bruce Schneier** (Socio-Technical Trust) | **Whitfield Diffie + Kevin Mitnick †** (Client Crypto Verification) | Web Crypto `RFC 6962` + `Ed25519` verifier blocked on cold start when `0` incidents exist on `/audit` |

### 1.2 Ten Compulsory Dynamic Run-Specific Seats (CoERS / Odisha / DPI Jury Simulation)
| Seat | Team | Dynamic Archetype & Role | Specific Red-Devil Trigger Watched |
| :---: | :---: | :--- | :--- |
| **D-01** | **BLUE** | **Prof. Venkatesh Balasubramanian Archetype** (Head, CoERS & RBG Labs, IIT Madras — `eDAR`, `TPL`, `VEERA`, `Sanjaya`, `RATH`) | Non-duplication of `Sanjaya`/`RATH`, honest **Rule 02** stratified matrix, **Rule 03** 100% repo-runnable zip |
| **D-02** | **RED** | **Cloud & Edge Systems Build Evaluator** (Docker/Rust/Next.js Clean-VM Tester) | Runs `unzip chakadola_repo.zip` + `docker compose down -v; docker compose up --build` + `just verify` on Windows/Linux |
| **D-03** | **BLUE** | **Odisha Health & IT Secretary / Gazette `7662` Buyer** (`EMAS-108` + `HFR` + `OCAC`) | Seamless `AIIMS BBSR` / `SCB Cuttack` / `Tangi CHC` workflow on `/er` |
| **D-04** | **RED** | **CoERS Rule 02 Statistical Biostatistician** (Cross-Checking `README.md` vs JSON Artifacts) | Compares `README.md` §6.1 & `IDEA_CARD.md` cell-by-cell against `data/models/stratified_eval.json` and `/benchmarks` |
| **D-05** | **BLUE** | **Polyglot OSS Maintainer** (`Axum` + `VitePWA` + `Next.js Standalone`) | Inspects `Dockerfile` layer copies, `sync-assets.mjs`, `rust-toolchain.toml`, and `Justfile` PowerShell shells |
| **D-06** | **RED** | **Odisha Police `eDAR` & `BSA Sec 63` Legal Counsel** (`S.O. 2489(E)` Clauses 6.3–7.9) | Opens `/sho`, clicks `Pending`, tries to approve an `eDAR Victim ID` and open `BSA Sec 63 PDF` |
| **D-07** | **BLUE** | **AIIMS Bhubaneswar Trauma CMO** (`CoERS TPL` Level-1 + `e-RaktKosh` `O-Neg`) | Opens `/er`, tests `Place soft-lock`, `M-09` MTP strip, and `Alt+2` `CT scanner down` diversion hash |
| **D-08** | **RED** | **NH-16 Tangi *Rakshak* Field Tester** (`:3001` Offline Smartphone Mode) | Cuts network in DevTools on `:3001`, taps Odia `ATLS` coach, listens for real Odia WAV voice (`manifest.json`) |
| **D-09** | **BLUE** | **NHA `TMS 2.0` & ABDM `UHI` API Architect** (OpenAPI 3.1 Contract Purist) | Opens `http://localhost:8080/docs` & `api/openapi.yaml` expecting all 40 public gateway endpoints to match |
| **D-10** | **RED** | **The Exhausted Hour-9 "Red-Devil" Unstop Judge** (4 Minutes Total Budget, Zero Local `.mp4` Files) | Clicks every tab once on cold start; any dead button, `0` empty state without 1-click seed, or `404` = instant score slash |

---

## SECTION 2 — 50–100x METACOGNITIVE AUDIT & BLUE vs. RED DIALECTICAL CLASH

### Band I–II (Loops 1–40): Deconstructing the "Green Tests Illusion"
- **First-Pass Trap Rejected:** *"All unit tests (`116` py, `36` vision, `42` web, `57` pwa, `18` contract) pass, so the submission is ready."*
- **Sherlock Holmes [Red] ↔ Patrick Jane [Blue] Rebuttal:** Unit tests run against hot developer directories with pre-existing files and scripted API sequences! An Unstop judge does **not** grade the developer's dirty working folder — they grade **`dist-submission/chakadola_repo.zip`**, **cold-start empty browser screens**, **`README.md` vs `/benchmarks`**, and **Swagger `:8080/docs`**.

### Band III–IV (Loops 41–80): Key Adversarial Clashes

1. **Clash 1 — CoERS Rule 02 Integrity (`[RED · D-04 BIOSTATISTICIAN & LECUN]` vs. `[BLUE · KARPATHY & D-01 COERS]`):**
   - **[RED]:** *"Look at `README.md:156` (`All 17/17 real crashes were missed, 0.0% recall, 0.0% FPR, 5018.6 ms`) and `IDEA_CARD.md` Point 7 — then open `http://localhost:3000/benchmarks` or `data/models/stratified_eval.json`! The JSON on disk has `M-02b DashcamCrashNet` 5-fold OOF (`Recall 47.1%, DAY Recall 50.0%, DAY FPR 25.0%, 1082 ms`)! Worse, `PITCH.md` & `AI_EVALS.md` still quote `93.8%` / `92.8%` CADP numbers! A Rule 02 judge seeing three different accuracy tables in one repo will flag inconsistency immediately."*
   - **[BLUE Synthesis]:** Update `README.md` §6.1, `README.md` §6.5–6.6, `DATASETS_AND_CLIPS_MANIFEST.md` §0, and `scripts/package_unstop_submission.py` (`IDEA_CARD.md` Point 7) to match `data/models/stratified_eval.json` (`M-02b` 5-fold OOF) **byte-for-byte** (keeping both the `0.0%` pure fixed-homography baseline note AND the `47.1%` 5-fold OOF `M-02b` result + all `9` missed crashes and `5` false alarms explicitly disclosed!), and add a 3-line Rule 02 scope note at the top of `AI_EVALS.md` and `PITCH.md` distinguishing Phase-2 `CADP` target vs. bundled 58-clip `Australian_Roads` OOF measurement.

2. **Clash 2 — Cold-Start UX Dead Ends (`[RED · DON NORMAN & D-10 RED-DEVIL JUDGE]` vs. `[BLUE · STEVE JOBS & JONY IVE]`):**
   - **[RED]:** *"Minimalism without cold-start self-seeding is a showroom with locked doors! After `docker compose down -v; docker compose up --build`:
     - Judge opens `/er` -> lands on `SCB Cuttack` -> `0 inbound`, kicked out to `/simulator`. Even AFTER running `/simulator`, `SCB Cuttack` STILL says `0 inbound` because Clips A/B route to `AIIMS`, C to `KIMS`, D to `AMRI`! And `Tangi CHC` (`8-min pit-stop`) says `0 inbound` after reload because `GET /api/v1/incidents` drops `stabilize_pitstop_hfr`!
     - Judge opens `/sho` -> `0` cases, kicked out to `/simulator`. Judge runs `/simulator`, comes back to `/sho` -> `Pending (0)`, `Verified (1)`! `<ApproveForm />` is completely hidden! The judge can NEVER test 1-tap SHO approval!
     - Judge opens `/audit` -> `0` incidents, `Mint & verify zero-PII token` disabled, kicked out to `/simulator`.
     - Judge opens `/vision` on an evaluation MacBook with zero `.mp4` files -> cannot test `Upload .mp4`, and cannot hear a single Odia/Tamil/Hindi ATLS WAV file!
     - Judge opens `/` (`Live mesh`) -> cannot test `AIS-140 $EPB` ingestion (`API-02`), cannot click `Re-solve TPL route` once a replay exists, and has no 1-click links on `IncidentCard` to `/er` or `/audit`!"*
   - **[BLUE Synthesis]:** Keep Jony Ive's calm visual hierarchy — zero visual bloat — by adding **1-click contextual in-place action pills** inside `/er`, `/sho`, `/audit`, `/vision`, and `/`, PLUS a whisper-quiet **`Judge verify` (`⌘J` / `Ctrl+J`)** pill in `TopBar` opening a clean CoERS Rubric Quick-Verify sheet!

3. **Clash 3 — Container Restart & Docker Build Traps (`[RED · TALEB & D-02 BUILD EVALUATOR]` vs. `[BLUE · D-05 OSS MAINTAINER]`):**
   - **[RED]:** *"(1) `http://localhost:3001/audio/manifest.json` is literally `{}` right now in Docker because `rakshak-pwa/Dockerfile` forgot `COPY data/audio_bank`! (2) `http://localhost:3000/favicon.svg` is `404` because `apps/web/Dockerfile` forgot `COPY apps/web/public`! (3) Restarting `router` leaves `16` rehydrated incidents in PostGIS returning `404` on `/audit` and `bsa63.pdf`!"*
   - **[BLUE Synthesis]:** Fix both `Dockerfile`s (`COPY data/audio_bank` + `COPY data/models` in `rakshak-pwa/Dockerfile`; `COPY .../public ./apps/web/public` in `apps/web/Dockerfile`), add live HTTP fallback in `apps/rakshak-pwa/src/voice/audio.ts`, and wire PostGIS `merkle_audit_leaves` + `routing_decisions` + `triage_assessments` rehydration/fallback in `ledger_store.py` & `routes/audit.py`!

### Round 6 — Supreme Pantheon God-Mode Final Judgment
- **Lord Shiva (*Trinetra* Third-Eye Burn):** Incinerate the stale `0.0%` text in `README.md` §6.1, incinerate the empty `[Empty Implementation Skeleton]` tree in `MAP.md`, and incinerate the dirty-worktree `git archive HEAD` blind spot in `package_unstop_submission.py`.
- **Thoth (Scales of *Ma'at*):** Every single metric in `README.md`, `IDEA_CARD.md`, `api/openapi.yaml`, and `/benchmarks` must weigh identically to the byte against `stratified_eval.json`, `crash_imu_tcn.metrics.json`, and `pytest`/`vitest`/`cargo test` outputs, backed by a root `NOTICE.md`.
- **Acharya Chanakya & Alexander the Great (Gordian-Knot Strike):** Slice the evaluator's cognitive friction to zero with in-page 1-click generators on `/`, `/er`, `/sho`, `/audit`, `/vision` and a `⌘J` **Judge Quick-Verify** drawer.
- **Lord Krishna (Sovereign Verdict):** *"The Dharma of `CHAKADOLA` (saving lives in the Golden Hour without clinical hallucination or bystander PII exposure) is true and battle-worthy. Seal these 7 `P0` breaches and 7 `P1` seams before packaging `chakadola_repo.zip`, and no Red-Devil evaluator at IIT Madras or Bhubaneswar can pierce the shield."*

---

## SECTION 3 — ROUTE-BY-ROUTE COLD-START & CLICK-THROUGH AUDIT

Simulation baseline: Fresh `docker compose down -v; docker compose up --build` (`0` incidents in PostGIS/RAM) **AND** Post-Restart (`pgdata` populated, `router` RAM reset).

### 3.1 `/` — Live Mesh (`apps/web/src/components/mesh/*`)
| Judge Test Action | Current Status | Exact Code Location & Trap | Surgical Fix Needed |
| :--- | :---: | :--- | :--- |
| Trigger multi-sensor P1 crash in 1 click on cold start | **PASS** | `CorridorHeader.tsx:68` (`Simulate P1 crash`) & `IncidentCard.tsx:161` (`Simulate NH-16 P1 crash`) call `POST /api/v1/simulator/replay`. | Keep; works cleanly. |
| Test **AIS-140 `$EPB`** (`API-02`) `<1.8 ms` ingestion & CRC/fusion | **FAIL (`P1`)** | **Zero UI trigger** in `CorridorHeader.tsx`, `IncidentCard.tsx`, or `Omnibox.tsx` for `POST /api/v1/ingest/ais140`. | Add 1-click `"Inject AIS-140 $EPB"` pill/preset (fires valid Odisha STA `$EPB` Alert `19` frame and displays `parse_latency_us` + `fused_incident_id`). |
| Test Rakshak `1.5 km` dispatch (`API-06`) | **PASS** | `IncidentCard.tsx:369` (`Mobilize 3 Rakshaks`). | Keep. |
| Test `300m` ATCS green wave (`API-15`) | **PASS** | `IncidentCard.tsx:392` (`300m ATCS wave`). | Keep. |
| Re-run `TPL + blood solver` (`API-05`) after chaos (`ct down`) | **TRAP (`P1`)** | `IncidentCard.tsx:597`: `{!decision ? <ActionPill onClick={handleRunSolver}/> : <ActionPillLink href="/sho">}`. Since `simulator/replay` already creates `decision`, **`Run TPL + blood solver` is permanently hidden**! | Always keep a compact `"Re-solve TPL"` action available even when `decision` exists so judges see live re-routing after `ct down AIIMS`! |
| Jump from active `IncidentCard` to `/er`, `/sho`, `/audit` | **PARTIAL (`P1`)** | `IncidentCard.tsx:487,609` links to `/vision` and `/sho`, **but has zero links to `/er?hfr={optHfr}` or `/audit?incident={id}`**! | Add compact deep-link pills to `/er?hfr=${optHfr}` and `/audit?incident=${incident.incident_id}` on `IncidentCard`. |

### 3.2 `/er` — ER Trauma Desk (`apps/web/src/components/er/*`)
| Judge Test Action | Current Status | Exact Code Location & Trap | Surgical Fix Needed |
| :--- | :---: | :--- | :--- |
| Cold-start (`0` inbound): generate live inbound P1 pre-alert **in 1 click on `/er`** | **FAIL (`P1`)** | `IncomingPanel.tsx:524-540`: Only renders `<PillLink href="/simulator">Run live replay</PillLink>`, kicking judge off `/er`! | Add 1-click `"Simulate inbound P1 to this bay"` button inside `IncomingPanel` empty state (ingests/routes an incident directly to `hfr` or auto-switches `hfr` to the routed bay!). |
| Default hospital tab after replay (`SCB Cuttack` `IN0410000001`) | **TRAP (`P1`)** | `ErView.tsx:40` defaults to `hospitals[0]` (`SCB Cuttack`). Clips `A/B` -> `AIIMS`, `C` -> `KIMS`, `D` -> `AMRI`. **Default `/er` tab shows `0 inbound` even after running replays!** | Auto-select the first hospital that actually has an active inbound route when `?hfr=` is not explicitly in URL (or show a `"1 inbound at AIIMS Bhubaneswar -> Switch"` banner!). |
| View `8-Min Airway Pit-Stop` (`Tangi CHC` `IN0410000214`) on `/er` | **FAIL (`P1`)** | `reads.py:48-51` (`GET /api/v1/incidents`) omits `stabilize_pitstop_hfr`, and `IncomingPanel.tsx:495` only checks `row.selected_optimal_hfr === hfr`. After reload, **`Tangi CHC` shows `0 inbound`**! | Include `"stabilize_pitstop_hfr"` in `GET /api/v1/incidents` (`reads.py:50`) and check `row.stabilize_pitstop_hfr === hfr` in `IncomingPanel.tsx:495`. |
| Click `Place soft-lock` (`API-08`) & see `M-09` Occult Hemorrhage + MTP strip | **PARTIAL (`P1`)** | Works when `latest_route` has `ambulance_unit_id` & `decision_id`, **but** if `latest_route.ambulance_unit_id` is absent (`IncomingPanel.tsx:112,408`), `Place soft-lock` is disabled forever. | Default `amb` fallback in `IncomingPanel.tsx:112` to `"OD-108-ALS-001"` when `decisionId` is present so `Place soft-lock` is never stuck disabled. |

### 3.3 `/sho` — SHO eDAR Desk (`apps/web/src/components/sho/*`)
| Judge Test Action | Current Status | Exact Code Location & Trap | Surgical Fix Needed |
| :--- | :---: | :--- | :--- |
| Cold-start (`0` cases): create a pending `PM-RAHAT` case in 1 click on `/sho` | **FAIL (`P0`)** | `ShoView.tsx:83-96` only links away to `/simulator` (`Generate live dossier`). | Add 1-click **`"Draft live pending PM-RAHAT case"`** button right in `ShoView` header + empty state! |
| View `Pending` (`PROVISIONAL_STABILIZATION`) queue, live `24h`/`48h` countdown ring, and click **`Approve eDAR victim ID`** (`API-11`) | **FAIL (`P0`)** | `simulator.py:155-158` auto-approves every replay case (`POLICE_VERIFIED_ACTIVE`). Live `:8080` had **`19` verified, `0` pending**! `CaseDetail.tsx:176` hides `<ApproveForm />` whenever `verified === true`, and `CountdownRing` shows static `"Sealed"`. **Judge can NEVER test `Approve eDAR victim ID`!** | Wire `"Draft live pending PM-RAHAT case"` on `/sho` to run `API-01` + `API-02` + `API-05` + `API-10` (`/api/v1/pm-rahat/preauth`) **without** calling `police-approve`, leaving `case_status = "PROVISIONAL_STABILIZATION"` with live ticking countdown + active `<ApproveForm />`! |
| Click **`BSA Sec 63 PDF`** on `/sho` & `/audit` | **PARTIAL (`P0`)** | Fresh incidents return valid `200 application/pdf` (`%PDF-1.4`, `5,808 B`), **but rehydrated PostGIS incidents after container restart return `HTTP 404`** (`routes/audit.py:36-45`)! | Add PostGIS `merkle_audit_leaves` fallback / router re-seed on startup so `/bsa63.pdf` and `/merkle-proof` NEVER `404` on persisted incidents! |

### 3.4 `/audit` — Audit Explorer (`apps/web/src/components/audit/*`)
| Judge Test Action | Current Status | Exact Code Location & Trap | Surgical Fix Needed |
| :--- | :---: | :--- | :--- |
| Cold-start (`0` incidents): mint complete `T0..T4` chain in **1 click on `/audit`** | **FAIL (`P1`)** | `AuditView.tsx:142-154` links away to `/simulator`; `RahVeerPanel.tsx:290` disables `"Mint & verify zero-PII token"` when `incidentId === null`. | Add 1-click **`"Generate live T0–T4 Merkle chain"`** button inside `AuditView` (calls `/api/v1/simulator/replay` in-place, reloads incidents, and selects the new `incident_id`). |
| Client-side Web Crypto `RFC 6962` + `Ed25519` verify, `1-bit tamper`, Zero-PII `Rah-Veer` `₹25,000` PFMS claim, & `BSA Sec 63 PDF` | **PASS (fresh) / FAIL `404` (rehydrated)** | Works brilliantly on fresh incidents, **but `AuditView.tsx:30` auto-picks `list[0]`**, which `404`s if `list[0]` is a PostGIS-rehydrated incident after `router` restart! | Fix PostGIS -> `router` Merkle leaf rehydration / fallback (`P0-07`). |

### 3.5 `/vision` — Vision & ML Lab (`apps/web/src/components/vision/*`)
| Judge Test Action | Current Status | Exact Code Location & Trap | Surgical Fix Needed |
| :--- | :---: | :--- | :--- |
| Play all 6 bundled real dashcam clips (`A..F`) with YOLO boxes, flow vectors, DPDP blur | **PASS** | `YoloStudioTab.tsx:518-533` (`VISION_CLIPS` `A..F` all work against `:8080/api/v1/vision/inspect`). | Keep. |
| Test live `multipart/form-data` `.mp4` upload **without a local `.mp4` file on judge's laptop** | **FAIL (`P1`)** | `YoloStudioTab.tsx:536-557` only provides `<input type="file">`. A judge with zero `.mp4` files on their desktop cannot test multipart upload! | Expose `GET /api/v1/vision/clips/{clip_id}/mp4` (serving `data/demo_clips/clip_C.mp4`) and add a 1-click **`"Self-test .mp4 upload"`** pill in `YoloStudioTab` that fetches `clip_C.mp4` bytes and uploads them as `multipart/form-data` `File`! |
| Audition real offline **Odia / Tamil / Hindi / English ATLS WAV** prompts on `/vision` | **FAIL (`P1`)** | **Zero audio player** anywhere on `/vision`! Desktop judges evaluating `/vision` never hear the 64 bundled neural/MMS WAVs (`/api/v1/audio/{lang}/{protocol_id}`). | Add a compact **Tier-1 Indic ATLS Voice Audition strip** (`Odia`, `Tamil`, `Hindi`, `English` × key prompts like `ATLS_ACT_DO_NOT_REMOVE_HELMET`, `ATLS_Q1_AIRWAY`) playing `/api/v1/audio/{lang}/{id}` directly! |
| Test `1D-TCN` 7-channel oscilloscope + g-force slider + `M-09` & `M-10` | **PASS** | `ImuOscilloscopeTab.tsx` & `SurvivalStagingTab.tsx` work cleanly both live and offline. | Keep. |

### 3.6 `/bystander` & `:3001` (`apps/rakshak-pwa`), `/simulator`, `/benchmarks`, `:8080/docs`, & `⌘J` Judge Quick-Verify
| Surface / Check | Current Status | Exact Finding | Surgical Fix Needed |
| :--- | :---: | :--- | :--- |
| `:3001` (`rakshak-pwa`) Offline Tier-1 Odia/Tamil/Hindi WAV playback in Docker | **FAIL (`P0`)** | `http://localhost:3001/audio/manifest.json` is `{}` (`3` bytes) in Docker (`rakshak-pwa/Dockerfile` missing `COPY data/audio_bank`); `audio.ts` lacks live HTTP `fetch(apiAudioUrl)` fallback on cache miss. | Add `COPY data/audio_bank data/audio_bank` + `COPY data/models data/models` in `apps/rakshak-pwa/Dockerfile`, and add online `fetch(apiAudioUrl)` + cache-put fallback in `apps/rakshak-pwa/src/voice/audio.ts`. |
| `:8080/docs` (Swagger UI) | **PARTIAL (`P1`)** | Loads `200 OK`, **but** routes using raw `Request` (`corridor_preempt`, `vision_inspect`, `simulator_replay`, etc.) have empty request schemas in FastAPI's auto-generated `/openapi.json`, and `api/openapi.yaml` is missing `22` live routes! | Sync `api/openapi.yaml` with all 40 public routes (or mount/merge `api/openapi.yaml` schemas into `:8080/openapi.json`). |
| **`Judge quick-verify` (`⌘J` / `Ctrl+J` + quiet header pill)** | **MISSING (`P1`)** | Zero guided rubric modal/drawer or keyboard shortcut (`⌘J` / `⌘K`) in `AppShell.tsx` / `TopBar.tsx`. | Add a quiet `"Judge verify · ⌘J"` pill in `TopBar` opening an accessible modal/drawer with 1-click guided verification for `F-01..F-15`, `AIS-140`, `Pending SHO eDAR`, `BSA Sec 63 PDF`, `Zero-PII Rah-Veer`, `Rule 02`, and `:3001` PWA! |

---

## SECTION 4 — DOCUMENTATION, `api/openapi.yaml`, `Justfile` & SUBMISSION ZIP ALIGNMENT AUDIT

### 4.1 Complete Stale Metric & Text Drift Table
| File & Line | What It Currently Claims (STALE / WRONG) | Actual Verified Truth on Disk (2026-12-20) |
| :--- | :--- | :--- |
| `README.md:156-169` | *"All 17/17 real crashes were missed (0.0% recall)... DAY 0.000, FPR 0.000, p50 5018.6 / 12157.2 ms... Rural 2.879 ms"* | `data/models/stratified_eval.json` (`M-02b` 5-fold OOF): **Overall `8/17` (`47.1%` recall, `12.2%` FPR, `1081.8 ms` p50); `DAY` `50.0%` recall / `25.0%` FPR; `NIGHT_GLARE` `33.3%` recall / `0.0%` FPR; `MONSOON_RAIN` `50.0%` recall / `0.0%` FPR; Rural `2.154 ms`** |
| `scripts/package_unstop_submission.py:50-51` | `IDEA_CARD.md` Point 7: *"17/17 crashes missed (0.0% recall)"* | Same drift — must report `M-02b` 5-fold OOF (`8/17 = 47.1%` recall, `9/17` missed, `5/41` false alarms) + `0.0%` fixed-homography baseline note |
| `docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md:13-14` | *"missed 17/17 (`0.0%` recall)"* and *"`yolo11n.onnx`: `0 MB` in repo zip"* | `stratified_eval.json` is `47.1%` 5-fold OOF; `data/models/yolo11n.onnx` (`10.72 MB`) is in `data/models/` (copied by `vision-moi/Dockerfile:21`) |
| `README.md:18` | Badge: `OpenAPI 3.1.0 18 Endpoints` | `api/openapi.yaml` has `18` paths, while live `:8080` serves **`40` public endpoints** (`18` core + `22` vision/ML/PDF/audio/read endpoints) |
| `README.md:212-215` | Orchestrator `110 pass`; Vision `32 pass`; Web `17 pass, 7 routes`; PWA `48 unit ... precache 4.7 MB / 12 MB` | Orchestrator **`116 passed`**; Vision **`36 passed`**; Web **`42 passed`, `8 routes`**; PWA **`57 passed`, precache `5.66 MB / 12.00 MB` (`3.02 MB` gzip)** |
| `README.md:231` | *"Legacy pytest assertions: some `services/vision-moi/tests/*` assertions still expect the earlier synthetic demo clips"* | **False / outdated** — `uv run pytest` in `services/vision-moi` passed **`36/36`** (`0` failures)! |
| `MAP.md:117-125` | `└── [Empty Implementation Skeleton Ready for Phase 0-7 Build — Zero Premature Code]` with `.gitkeep`s | Entire codebase (`637+` files across `apps/`, `crates/`, `services/`, `packages/`, `db/`, `data/`, `tests/`) is implemented! |
| `CLAUDE.md:5` & `PROJECT_BRIEF.md:128` | Canonical models `M-01..M-08` only | Repo implements `M-02b` (`DashcamCrashNet`), `M-09` (`CompetingRisksTraumaHazardEngine`), and `M-10` (`HawkesCorridorStagingEngine`) |
| `CLAUDE.md:19,32` & `AGENTS.md:6` & `vite.config.ts:10` | `#FCFCFC` Day / `#0B0D12` Night, `85 KB` 1D-TCN, `Opus` prompts | `DESIGN.md` v2.0 (`tokens.css`) uses `#FAF9F9` Day / `#090B10` Night; `M-03` INT8 ONNX is `22.6 KB` (`22,604 B`); bundled Tier-1 audio is `8 kHz WAV` (`4.93 MB`, `64` files) |
| `docs/00-overview/PITCH.md:49-50,68,149` & `docs/04-ai/AI_EVALS.md:22-45` | Quotes `93.8%` / `92.8%` daytime & `74.2%` night glare `CADP`/`CCD` accuracy as measured repo benchmarks | `CADP`/`CCD` were not bundled (`README.md:137`); add explicit note distinguishing Phase-2 `CADP` target vs. bundled 58-clip `Australian_Roads` 5-fold OOF artifact |
| `.github/workflows/ci.yml:85` | `WCAG 2.2 AA axe audit (console 6 routes x 2 themes...)` | `apps/web/e2e/a11y.spec.ts` tests **`8 routes × 2 themes`** (`16` console checks) |
| `CHANGELOG.md:12-15` & `services/vision-moi/Dockerfile:19` | Still call demo clips *"synthetic clips"* and list `TASK-01..42` under `[Unreleased]` | `data/demo_clips/clip_A..F.mp4` are real `CC BY-NC 4.0` clips (`synthetic: false`) |

### 4.2 All 22 Public Gateway Endpoints Missing from `api/openapi.yaml`
Live `:8080/openapi.json` exposes **41 paths** (`18` in `api/openapi.yaml` + `1` internal `/internal/incidents/upsert` + **`22` undocumented public paths**):
1. `GET /health` — Gateway, PostGIS, downstream (`ingestor`, `router`, `vision`), ATLS catalog SHA-256, and voice tier status
2. `GET /api/v1/incidents` — Incident list with triage/route/PM-RAHAT summary
3. `GET /api/v1/incidents/{incident_id}` — Full incident detail (`evidence`, `latest_triage`, `latest_route`, `er_brief`, `dpdp_log`)
4. `GET /api/v1/incidents/{incident_id}/bsa63.pdf` — Statutory `application/pdf` Bharatiya Sakshya Adhiniyam 2023 Sec 63(4)(c) certificate
5. `GET /api/v1/hospitals` — Live 18-hospital NH-16 `CoERS TPL` + blood state list
6. `GET /api/v1/ambulances` — Live `108 EMAS` / `VEERA` unit positions & statuses
7. `GET /api/v1/rakshaks` — Certified `Rakshak` responder directory
8. `GET /api/v1/pm-rahat/cases` — `S.O. 2489(E)` PM-RAHAT pre-authorization queue
9. `GET /api/v1/merkle/leaves` — RFC 6962 audit leaf listing
10. `POST /api/v1/rah-veer/demo-emt-sign` — Sandbox `108` EMT `Ed25519` countersignature helper
11. `POST /api/v1/simulator/chaos` — Hospital CT outage fault injector
12. `POST /api/v1/simulator/clock/advance` — Statutory `T+18h` / `24h` clock advance helper
13. `GET /api/v1/eval/stratified` — CoERS Rule 02 stratified benchmark report
14. `GET /api/v1/audio/manifest` — 64-file 4-language ATLS voice bank manifest
15. `GET /api/v1/audio/{lang}/{protocol_id}` — Tier-1 WAV audio stream (`en`, `hi`, `or`, `ta`)
16. `POST /api/v1/ml/survival-curve` — `M-09` `CompetingRisksTraumaHazardEngine`
17. `POST /api/v1/ml/corridor-staging` — `M-10` `HawkesCorridorStagingEngine`
18. `GET /api/v1/vision/clips` — Bundled demo clips & vision backend readiness
19. `POST /api/v1/vision/inspect` — JSON clip & `multipart/form-data` `.mp4` frame-by-frame YOLO11n + DPDP redaction inspector
20. `GET /api/v1/vision/imu-lab` — `M-03` 1D-TCN metrics + 50 Hz waveform presets
21. `POST /api/v1/vision/imu-classify` — Live 50 Hz IMU + acoustic 1D-TCN + 4-stage physics gate classifier
22. `GET /api/v1/vision/dpdp-log` — `DPDP Act 2023 Sec 7(f)` redaction audit records

### 4.3 `Justfile`, `rust-toolchain.toml` & Windows PowerShell Execution Audit
| Recipe / Command | Windows PowerShell 5.1 Result | Root Cause & Fix |
| :--- | :---: | :--- |
| `just py` | **PASS (`0`)** | `116 passed` (`agent-orchestrator`) + `36 passed` (`vision-moi`). |
| `just web` | **PASS (`0`)** | `tsc` + `lint-design` + `42` web tests + `next build` (`8` routes) + `57` PWA tests + `vite build` (`5.66 MB` precache). |
| `just evals` | **PASS (`0`)** | Runs `tests/test_redteam.py` (`1 passed`), **but omits `tests/test_fuzz_guard.py`** (which `.github/workflows/ai-evals.yml:26` runs!). Add `tests/test_fuzz_guard.py` to `just evals`. |
| `just contract` | **PASS (`0`)** | `18 passed in 7.36s` against live `:8080`. |
| **`just rust` / `just verify`** | **FAIL (`1`)** | **`rust-toolchain.toml` (`channel = "stable"`) overrides the host's working `stable-x86_64-pc-windows-gnu` (`C:\msys64\ucrt64\bin\gcc.exe`) toolchain onto `stable-x86_64-pc-windows-msvc`, failing with `error: linker 'link.exe' not found`!** Verified: `cargo +stable-x86_64-pc-windows-gnu test --workspace` passes **`66/66` tests in `3.6s`**! Fix `Justfile` `rust` recipe on Windows to auto-select `+stable-x86_64-pc-windows-gnu` when `link.exe` is absent and `gcc.exe` is present! |
| Phantom commands in docs | **FAIL** | `CONTRIBUTING.md:11` (`just test`), `AI_EVALS.md:13` (`just eval`), `DATASETS_AND_CLIPS_MANIFEST.md:183` (`just verify-datasets`), `SKILLS_AND_EXECUTION_PLAYBOOK.md:444` (`just check`), and `CLAUDE.md:10-13` (`&&` chaining, `cargo nextest`, `mypy`, `biome`, `hurl --test tests/contract/*.hurl` where **zero `.hurl` files exist**!) — align docs/aliases in `Justfile` and `CLAUDE.md`! |

### 4.4 Submission Zip Budget & Licensing Check (`scripts/package_unstop_submission.py`)
- Total non-ignored files in worktree (`git ls-files --cached --others --exclude-standard`): **`637` files, `34.23 MB` uncompressed** (`~24–27 MB` compressed `.zip`, under `WARN_ZIP_MB = 35.0 MB` and `MAX_ZIP_MB = 50.0 MB`).
- **Bloat Warning (`4.74 MB` easily removable):** `packages/design-tokens/brand/png/*-2400w.png` (`2.43 MB` + `1.15 MB` + `0.93 MB` + `0.23 MB`) are unused 2400px raster sheets (`README.md` uses the crisp vector SVGs!). Excluding or gitignoring `packages/design-tokens/brand/png/` saves **`4.74 MB`** immediately.
- **License & `NOTICE.md` Requirement (`P0-03`):** Create root `NOTICE.md` crediting:
  1. `qutegocentric/Australian_Roads_Dashcam_Driving` (`CC BY-NC 4.0` — non-commercial hackathon evaluation & demo clips `clip_A..F.mp4`)
  2. `STRIDE` South-Asian Road Anomaly Dataset (`DOI: 10.6084/m9.figshare.25460755.v4`)
  3. `warstad11/pothole` (`CC BY-NC 4.0` — external zero-shot benchmark)
  4. `facebook/mms-tts-ory` (`CC-BY-NC-4.0` — synthetic Odia ATLS demo WAVs) & Microsoft `edge-tts` (`en`/`hi`/`ta` demo WAVs)
  5. `yolo11n.onnx` (`Ultralytics AGPL-3.0` — pre-trained COCO ONNX weight file invoked via `onnxruntime` subprocess/inference boundary for non-commercial CoERS Hackathon evaluation per Official FAQ #15; note clean Apache-2.0 `CHAKADOLA` source separation)
  6. OpenStreetMap Contributors (`ODbL v1.0`) & all Rust/Python/JS open-source packages.

---

## SECTION 5 — PRIORITIZED SURGICAL ACTION TABLE (`P0` → `P1` → `P2`)

| Priority & ID | Subsystem & Exact File(s) | Defect / Red-Devil Judge Trap | Exact Surgical Remediation |
| :---: | :--- | :--- | :--- |
| **`P0-01`** | `scripts/package_unstop_submission.py:65-70` + Git Working Tree | `git archive HEAD` silently drops `145` modified + `39` untracked files (`/vision`, `M-09`/`M-10`, `brand/*.svg`, `or/ta/hi` WAVs), shipping a broken zip while returning exit `0`. | Change dirty-tree check in `package_unstop_submission.py` to **fail with `return 1`** (unless `--allow-dirty` is explicitly passed), commit all tracked/untracked build files cleanly, and regenerate `dist-submission/`. |
| **`P0-02`** | `README.md:153-170, 211-232`, `scripts/package_unstop_submission.py:50-54`, `docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md:13-14` | `README.md` & `IDEA_CARD.md` claim `0.0%` recall (`17/17` missed, `5018 ms`), contradicting `data/models/stratified_eval.json` & `/benchmarks` (`47.1%` 5-fold OOF recall, `25.0%` DAY FPR, `1082 ms`). | Update `README.md` §6.1, §6.5–6.6, `IDEA_CARD.md` Point 7, and `DATASETS_AND_CLIPS_MANIFEST.md` §0 to match `stratified_eval.json` (`M-02b` 5-fold OOF) + exact test/route/precache counts (`116` py, `36` vision, `42` web, `8` routes, `57` pwa, `5.66 MB` precache). |
| **`P0-03`** | `NOTICE.md` (missing root file) | `PROJECT_BRIEF.md:171` & `DATASETS_AND_CLIPS_MANIFEST.md:187` promise `NOTICE.md`, which does not exist; `CC BY-NC 4.0` & `AGPL-3.0` (`yolo11n.onnx`) assets lack root attribution notice. | Create comprehensive root `NOTICE.md` satisfying Apache-2.0 §4(d), CoERS Rule 01, and FAQ #15 for all datasets, ONNX weights, TTS voices, OSM data, and OSS libraries. |
| **`P0-04`** | `apps/rakshak-pwa/Dockerfile:12-17`, `apps/rakshak-pwa/src/voice/audio.ts:76-89` | `:3001/audio/manifest.json` is `{}` (`3` bytes) in Docker because `Dockerfile` lacks `COPY data/audio_bank` + `COPY data/models`, wiping offline Odia/Tamil/Hindi audio! | Add `COPY data/audio_bank data/audio_bank` and `COPY data/models data/models` before `pnpm build` in `apps/rakshak-pwa/Dockerfile`, and add online `fetch(apiAudioUrl(lang, id))` fallback in `audio.ts`. |
| **`P0-05`** | `apps/web/Dockerfile:35-37` | `:3000/favicon.svg`, `/favicon.ico`, `/og-image.png` return HTTP `404` in Docker Next.js standalone mode. | Add `COPY --from=build --chown=web:web /repo/apps/web/public ./apps/web/public` in `apps/web/Dockerfile`. |
| **`P0-06`** | `apps/web/src/components/sho/ShoView.tsx` | `/api/v1/simulator/replay` auto-approves cases (`19` verified, `0` pending), hiding `<ApproveForm />` (`Approve eDAR victim ID`) and live countdown ring on 100% of cases, with no cold-start generator on `/sho`. | Add 1-click **`"Draft live pending PM-RAHAT case"`** button in `ShoView` (header + empty state) calling `API-01` + `API-02` + `API-05` + `API-10` *without* `API-11`, selecting the new `PROVISIONAL_STABILIZATION` case immediately. |
| **`P0-07`** | `services/agent-orchestrator/src/chakadola_orchestrator/routes/audit.py:20-45`, `ledger_store.py:91-132` | Rehydrated PostGIS incidents return HTTP `404` on `/merkle-proof` and `/bsa63.pdf` after `router` restart, and lack `routes`/`triage` in RAM. | Rehydrate `routing_decisions` & `triage_assessments` in `reload_recent()`, and replay/fallback PostGIS `merkle_audit_leaves` into `router` (or serve proof + fallback PDF from PostGIS leaves) when `router` returns `404`. |
| **`P1-01`** | `apps/web/src/components/er/ErView.tsx:40`, `IncomingPanel.tsx:112,492-540`, `routes/reads.py:48-51` | Default `/er` tab (`SCB Cuttack`) has `0 inbound` even after replays; cold-start kicks judge to `/simulator`; `Tangi CHC` pit-stop omitted from `GET /api/v1/incidents`. | Return `stabilize_pitstop_hfr` in `reads.py`; match pit-stop HFR + fallback `amb = "OD-108-ALS-001"` in `IncomingPanel.tsx`; auto-focus first HFR with active inbound when `?hfr=` unset; add 1-click `"Simulate inbound P1 pre-alert"` right on `/er`. |
| **`P1-02`** | `apps/web/src/components/mesh/CorridorHeader.tsx`, `IncidentCard.tsx:487,597`, `Omnibox.tsx` | Zero UI trigger for `AIS-140 $EPB` (`API-02`); `Run TPL + blood solver` disappears once `decision` exists; `IncidentCard` lacks links to `/er` and `/audit`. | Add 1-click `"Test AIS-140 $EPB"` trigger, keep `"Re-solve TPL"` button visible alongside `decision`, and add `/er` + `/audit` deep-link pills on `IncidentCard`. |
| **`P1-03`** | `apps/web/src/components/audit/AuditView.tsx:142-154` | Cold-start `/audit` (`0` incidents) disables `Rah-Veer` minting and kicks judge to `/simulator`. | Add in-place 1-click **`"Generate live T0–T4 Merkle chain"`** button in `AuditView` that runs a replay and loads its proof directly on `/audit`. |
| **`P1-04`** | `apps/web/src/components/vision/YoloStudioTab.tsx:536-557`, `routes/vision_ml.py` | Judge without a local `.mp4` file cannot test multipart upload; desktop judge on `/vision` cannot hear offline 4-language ATLS WAV prompts. | Add `GET /api/v1/vision/clips/{clip_id}/mp4` + 1-click **`"Test multipart .mp4 upload (clip C)"`** pill + 4-language (`or`/`ta`/`hi`/`en`) Tier-1 ATLS WAV audition player on `/vision`. |
| **`P1-05`** | `apps/web/src/components/shell/TopBar.tsx`, `AppShell.tsx` | Hurried evaluator lacks a single guided 1-click CoERS rubric verification checklist (`⌘J` / `Ctrl+J`). | Add non-intrusive **`"Judge verify"` (`⌘J`)** pill & modal/drawer with 1-click verification triggers and live pass badges across `F-01..F-15`, `Rule 02`, `BSA Sec 63 PDF`, `Zero-PII Rah-Veer`, and `:3001` PWA. |
| **`P1-06`** | `api/openapi.yaml`, `services/agent-orchestrator/src/chakadola_orchestrator/app.py` | `22` live public endpoints (`/api/v1/vision/*`, `/api/v1/ml/*`, `/bsa63.pdf`, `/audio/*`, list reads) missing from `api/openapi.yaml`; raw `Request` handlers show blank schemas in `:8080/docs`. | Document all `22` public helper/vision/ML/PDF/audio routes in `api/openapi.yaml` (keeping `x-api-id: API-01..API-18` intact so `just contract` stays 100% green!) and enrich `:8080/docs` schemas. |
| **`P1-07`** | `Justfile:28-32, 52`, `CLAUDE.md:10-15`, `CONTRIBUTING.md:11` | `just rust` fails on Windows PowerShell without MSVC `link.exe` despite working `gnu` toolchain; `just evals` omits `test_fuzz_guard.py`; docs cite non-existent `just test`/`just check`/`just eval`/`*.hurl`. | Auto-detect Windows `gnu` fallback in `Justfile` `rust` recipe, add `tests/test_fuzz_guard.py` to `just evals`, add `test`/`check`/`eval` aliases in `Justfile`, and fix `CLAUDE.md` commands. |
| **`P2-01`** | `MAP.md:117-125`, `CLAUDE.md`, `AI_EVALS.md`, `PITCH.md`, `CHANGELOG.md`, `ci.yml:85`, `vision-moi/Dockerfile:19` | Stale skeleton tree in `MAP.md`, `#FCFCFC` vs `#FAF9F9` token prose, `6 routes` vs `8 routes` in `ci.yml`, aspirational `CADP` vs measured `Australian_Roads` framing, `4.74 MB` unused `brand/png/*-2400w.png`. | Update directory tree in `MAP.md`, harmonize token/model (`M-01..M-10`) docs, add Rule 02 scope callouts to `AI_EVALS.md`/`PITCH.md`, update `ci.yml` label to `8 routes`, and exclude unused `2400w` brand PNGs from repo zip. |

---

*`<promise>COMPLETE</promise>` — Signed by the War Room Council & 11-Seat Supreme Pantheon (`TASK-51`).*
