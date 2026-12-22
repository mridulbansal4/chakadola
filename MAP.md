# MAP.md - Master Repository & Bible Navigation (`CHAKADOLA` · `ଚକାଡୋଳା`)
> Project: **CHAKADOLA (`ଚକାଡୋଳା`)** · Competition: **IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027** (Unstop `#1849206`, Theme 03) · Status: Final v1.0 · Last updated: 2026-12-18
> Related: [README](./README.md) · [BENCHMARKS.md](./BENCHMARKS.md) · [CONTRIBUTING.md](./CONTRIBUTING.md) · [SECURITY.md](./SECURITY.md) · [DESIGN.md](./DESIGN.md) · [PROJECT_BRIEF](./docs/00-overview/PROJECT_BRIEF.md)

---

## 1. Complete Directory & File Tree (Full Polyglot Implementation + 66-Doc Bible)

```text
chakadola/
├── README.md                                        # CoERS 8-Section Front Door + Honest Rule 02 OOF Failure Matrix
├── LICENSE                                          # Full Apache License 2.0 text for original CHAKADOLA source code
├── NOTICE.md                                        # CoERS Rule 01 & FAQ #15 Third-Party Datasets, ONNX & OSS Attribution
├── MAP.md                                           # This file: Master navigation map, "Where do I find...?" & reading orders
├── DESIGN.md                                        # Locked v2.0 Design Spec (Gemini Pro × Apple Fluid × Anduril × Sarvam)
├── CLAUDE.md                                        # Master AI Coding Agent Contract (Justfile, clinical lock, security rules)
├── AGENTS.md                                        # Universal multi-harness agent router (Cursor, Claude, Codex, Ralph Loop)
├── Justfile                                         # Cross-platform task runner (setup, demo, rust, py, web, contract, evals)
├── docker-compose.yml                               # 7-container local Rule 03 stack (PostGIS + Rust + Python + Next.js + PWA)
├── CONTRIBUTING.md                                  # Setup, Conventional Commits & Definition of Done
├── SECURITY.md                                      # Vulnerability SLAs, CERT-In 6h & DPDP 72h escalation policy
├── BENCHMARKS.md                                    # Measured Rule 02 evals, oha throughput & red-team summary
├── CHANGELOG.md                                     # Keep-a-Changelog release history
├── CODE_OF_CONDUCT.md                               # Life-safety integrity & frontline dignity pledge
├── .env.example                                     # Complete grouped env template (defaults to offline sandbox_local)
│
├── api/
│   └── openapi.yaml                                 # OpenAPI 3.1.0 spec (47 live public paths; API-01..API-18 + E-01..E-14)
│
├── .github/
│   ├── CODEOWNERS                                   # Review routing for critical subsystems
│   ├── PULL_REQUEST_TEMPLATE.md                     # Clinical, Zero-PII, Rule 02 & build verification checklist
│   ├── dependabot.yml                               # Weekly Cargo/npm/pip & monthly Actions/Docker updates
│   ├── ISSUE_TEMPLATE/                              # Bug, clinical/statutory safety & proposal forms
│   └── workflows/
│       ├── ci.yml                                   # CI: Rust clippy/tests + Python uv/ruff/pytest + Web/PWA + contract + a11y
│       ├── ai-evals.yml                             # Red-team & fuzz guard: ATLS 0%-hallucination, Zero-PII & S.O. 2489(E)
│       ├── deploy-gcp.yml                           # Keyless OIDC -> Artifact Registry -> GCP Cloud Run Mumbai (asia-south1)
│       └── security-audit.yml                       # Gitleaks, cargo-audit, pip-audit & pnpm audit
│
├── docs/
│   ├── 00-overview/
│   │   ├── PROJECT_BRIEF.md                         # SINGLE SOURCE OF TRUTH (F-01..16, P-01..05, E-01..14, API-01..18, M-01..10, R-01..12)
│   │   ├── VISION.md                                # 1/5/10-yr trajectory, Jagannath Chakadola ethos & Bezos Working-Backwards PR/FAQ
│   │   ├── PITCH.md                                 # Unstop Card 01 (8-pt Idea), 10-Slide Novelty-First Deck, 120s Video Script & 25 Q&As
│   │   ├── DEMO_120S_LIVE_RUNBOOK.md                # Frame-accurate 120.0s (20s-70s-30s) live repository capture cue sheet
│   │   ├── R11_INCOGNITO_CHECKLIST.md               # Unstop #1849206 8-file Drive manifest & cellular incognito verification
│   │   └── HACKATHON_PLAN.md                        # 7-Phase execution plan & 100-Point CoERS Rubric verification matrix
│   │
│   ├── 01-product/
│   │   ├── PRD.md                                   # Complete functional (F-01..F-16) & non-functional requirements + MoRTH 2024/2025 data
│   │   ├── PERSONAS.md                              # P-01 Rakshak, P-02 108 EMT, P-03 ER CMO, P-04 Police SHO, P-05 Night 2W Victim
│   │   ├── USER_JOURNEYS.md                         # Legacy 58m death vs CHAKADOLA 24m save + 8-min CHC Airway Pit-Stop shadow flows
│   │   ├── USER_STORIES.md                          # 5 Epics -> US-01..US-24 with executable Gherkin Given/When/Then criteria
│   │   ├── FEATURES.md                              # MoSCoW traceability matrix, runtime feature flags & CoERS rule alignment
│   │   ├── ROADMAP.md                               # Hackathon -> 90-day Odisha NH-16 Pilot -> CoERS DDHI 100 Districts -> National DPI
│   │   ├── METRICS.md                               # North Star, clinical SLIs, PostHog/OTel PII-free event schemas & DiD/TRISS eval
│   │   └── COMPETITIVE_ANALYSIS.md                  # 9-way comparison (112, 108, BIMSTEC RoadSoS, RapidSOS, Apple/Google) & DPI moat
│   │
│   ├── 02-design/
│   │   ├── DESIGN_SYSTEM.md                         # Sarvam Snow/Indigo + Gemini 288px Rail/64px Pill + Apple Springs + Night #090B10
│   │   ├── UI_SPEC.md                               # ASCII wireframes & 5 runtime states across all 7 Command, ER, SHO & PWA screens
│   │   ├── ACCESSIBILITY.md                         # WCAG 2.2 AA/AAA, bloody-hand 64px targets, cracked-screen voice & GIGW 3.0 / RPwD
│   │   └── LOCALIZATION.md                          # Odia (or), Tamil (ta), Hindi (hi), English (en) fonts & 3-tier Opus/Sarvam/Bhashini voice
│   │
│   ├── 03-engineering/
│   │   ├── ARCHITECTURE.md                          # C4 L1-L3, CapacitatedSurvivalSolver math, 4 sequence diagrams & offline sync FSM
│   │   ├── TECH_STACK.md                            # Karpathy Software 1.0/2.0/3.0 matrix + Rustyard 0.18.0 oxidized toolchain
│   │   ├── DATA_MODEL.md                            # PostgreSQL 16 + PostGIS 3.4 DDL for E-01..E-14, Firestore mirror & DPDP PII tiers
│   │   ├── API_SPEC.md                              # Full REST/SSE payloads for API-01..API-18, RFC 9457 errors & 4 DPI webhooks
│   │   ├── INTEGRATIONS.md                          # CoERS eDAR/TPL/Sanjaya/RATH, NHA TMS 2.0, ABDM HFR, e-RaktKosh UHI, Sarvam, Bhashini
│   │   ├── FRONTEND.md                              # Next.js 15.5 App Router, MapLibre NH-16 vector layers, 21st/Hallmark build flow
│   │   ├── BACKEND.md                               # Rust crates (ingestor, router, crypto) + Python (google-adk 2.17.1 + langgraph 1.3.4)
│   │   ├── MOBILE.md                                # <12 MB Offline Rakshak PWA, WASM 1D-TCN, 160B 2G-SMS URI & Ed25519 QR handshake
│   │   ├── HARDWARE.md                              # Optional ₹690 Kavach-Tag (LSM6DS3 + A7670C + 865MHz LoRa) & ₹1,450 LiFePO4 Rakshak-Box
│   │   ├── CODING_STANDARDS.md                      # Rust clippy, Python ruff/mypy, TS biome/oxlint & PII-redacted logging rules
│   │   ├── GIT_WORKFLOW.md                          # Trunk/feature cadence, Conventional Commits & Unstop Google Drive ZIP packager
│   │   ├── TESTING.md                               # cargo nextest/proptest, pytest, hurl API contracts, Playwright & 10-step Judge Script
│   │   ├── PERFORMANCE.md                           # <1.89ms ingest, <4ms router, <18ms WAV/Opus voice, <1ms PDF 1.4 & oha >100k req/s proof
│   │   ├── ENVIRONMENT_SETUP.md                     # Windows 11 PowerShell, macOS & Linux setup + seed data bootstrap
│   │   └── adr/
│   │       ├── ADR-0000-template.md                 # MADR decision template
│   │       ├── ADR-0001-rust-python-polyglot-hotpath.md
│   │       ├── ADR-0002-google-adk-langgraph-hybrid-agents.md
│   │       ├── ADR-0003-postgis-cloudsql-firestore-dual-store.md
│   │       ├── ADR-0004-hybrid-opus-sarvam-bhashini-voice.md
│   │       ├── ADR-0005-ed25519-merkle-zero-pii-rahveer-bsa63.md
│   │       └── ADR-0006-gcp-mumbai-cloudrun-edge-offline-cascade.md
│   │
│   ├── 04-ai/
│   │   ├── MODELS.md                                # Model cards, latencies, ₹/1k calls & fallbacks for M-01..M-10
│   │   ├── PROMPTS.md                               # Versioned Google ADK 2.17.1 & LangGraph 1.3.4 prompts + hard ATLS 0%-hallucination lock
│   │   ├── AI_EVALS.md                              # 186-case pytest red-team gate & Mandatory CoERS Rule 02 Night/Rain/Fog/Rural Failure Matrix
│   │   ├── DATA_PIPELINE.md                         # In-RAM DPDP face/plate redaction, AIS-140 stream & statutory RAG grounding
│   │   ├── RESPONSIBLE_AI.md                        # Odia/Tamil dialect equity, anti-dumping audit, SHO/CMO/EMT HITL & IndiaAI safety
│   │   ├── FINE_TUNING.md                           # Phase-2 Vertex AI L4 recipes for YOLO11 (UVH-26+CADP), 1D-TCN & GBM (MVP ships YOLO11n + M-02b)
│   │   └── DATASETS_AND_CLIPS_MANIFEST.md           # Download URLs, licenses, 18 Odisha HFR hospitals & 6-Clip Demo Playlist
│   │
│   ├── 05-ops/
│   │   ├── CICD.md                                  # Pipeline stages, Rustyard caching, OIDC security & 30s Cloud Run rollback
│   │   ├── INFRASTRUCTURE.md                        # GCP asia-south1 Mumbai + asia-south2 Delhi DR + GCS WORM + Terraform HCL
│   │   ├── DEPLOYMENT.md                            # Track A: 1-command `just demo` for judges | Track B: Production GCP Mumbai deploy
│   │   ├── OBSERVABILITY.md                         # OpenTelemetry across Rust + ADK 2.17.1, CERT-In 180d logs & samay1.nic.in NTP
│   │   ├── RUNBOOK.md                               # Top 10 failure playbooks, CERT-In 6h / DPDP 72h SOPs & Bhubaneswar Finale Wi-Fi failover
│   │   ├── COST.md                                  # 100 / 10k / 1M crash economics (<₹1.85 variable cost/crash!) & GCP credit levers
│   │   └── SLA.md                                   # 99.95% B2G EMS / Police & B2B Motor TP Insurer SLA commitments
│   │
│   ├── 06-security-compliance/
│   │   ├── SECURITY_ARCHITECTURE.md                 # Zero-Trust mTLS/OIDC/Ed25519, KMS CMEK & OWASP Web + LLM Top 10 mitigations
│   │   ├── THREAT_MODEL.md                          # STRIDE + 7 street-level fraud defenses (staged PM-RAHAT, Rah-Veer farming, hospital dumping)
│   │   ├── PRIVACY.md                               # DPDP Act 2023 Sec 7(f) Emergency Exemption -> ABDM Consent transition & bilingual notice
│   │   ├── COMPLIANCE.md                            # PM-RAHAT S.O. 2489(E), Rah-Veer Sec 134A, BSA 2023 Sec 63, CERT-In, AIS-140 & CoERS Rules
│   │   ├── RISK_REGISTER.md                         # Munger/Taleb pre-mortem table for R-01..R-12
│   │   └── MEDICAL_DEVICE.md                        # CDSCO MDR 2017 SaMD boundary & ICMR 2023 Ethical AI compliance
│   │
│   ├── 07-business/
│   │   ├── BUSINESS_MODEL.md                        # B2G (MoRTH/NHM/STA) + B2B (GI Council Motor TP Insurers) Lean Canvas & pricing
│   │   ├── GTM.md                                   # NH-16 Bhubaneswar-Cuttack-Khordha 120km beachhead -> CoERS DDHI 100 Districts
│   │   ├── FINANCIALS.md                            # ₹96,257 Cr MACT backlog math (15x-25x insurer ROI per saved TBI) & 3-yr P&L
│   │   ├── IMPACT.md                                # Platinum-10 & Golden-Hour survival curves, SDG 3.6 & TRISS evaluation
│   │   └── PROCUREMENT.md                           # Odisha AI Policy-2025 (Res. 3227/E&IT; ₹8.40L PoC -> ₹50L Scale, 100% IP) & GeM GFR 170/173
│   │
│   ├── assets/                                      # Day Civic light-mode screenshots & sample BSA Sec 63 PDF
│   │   ├── README.md
│   │   ├── samples/bsa63-sample-certificate.pdf
│   │   └── screenshots/
│   └── 08-project/
│       ├── BACKLOG.md                               # 7 Epics -> TASK-01..TASK-42 atomic tickets for GitHub Issues & @pageai/ralph-loop
│       ├── TEAM.md                                  # 4-person / 2-person pod split, RACI matrix & captain green-trunk merge train
│       └── GLOSSARY.md                              # 68-term Odia/CoERS/Trauma/DPI/Crypto authoritative dictionary
│
├── apps/
│   ├── web/                                         # Next.js 15.5 (:3000) - 9 routes (/, /console, /er, /sho, /audit, /vision, /bystander, /simulator, /benchmarks + ⌘J Judge Verify)
│   │   └── src/
│   │       ├── app/page.tsx                         # / Antigravity platform overview, 3D architecture & Odisha DPI landing
│   │       ├── app/console/page.tsx                 # /console Live NH-16 Golden-Hour Trauma Mesh command workstation
│   │       └── components/landing/                  # LandingHeader, VortexParticleCanvas, HeroVortexSection, Chakadola3DOrbitalStage, ManifestoMeaningSection, OdishaEmblems, OdishaEcosystemSection, FeatureExplorerSection, TrainingEvolutionSlider, LaunchBannerFooter
│   └── rakshak-pwa/                                 # Offline Vite React PWA (:3001, 5.69 MB precache) - 22.6 KB 1D-TCN WASM, 64-WAV 4-lang ATLS, CHK1 2G SMS, Ed25519 QR
├── crates/
│   ├── chakadola-ingestor/                          # Rust Axum (:8081 + TCP :9140) - AIS-140 $EPB/$PVT, CHK1 SMS, 150m/90s fusion, SSE bus
│   ├── chakadola-router/                            # Rust Axum (:8082) - M-08 survival solver + 8-min CHC pit-stop, Rakshak R*-tree, ATCS, UHI blood
│   └── chakadola-crypto/                            # Rust library - RFC 6962 SHA-256 Merkle ledger, Ed25519 Zero-PII Rah-Veer, in-process PDF 1.4 BSA Sec 63
├── services/
│   ├── agent-orchestrator/                          # Python 3.12 FastAPI (:8080) - Google ADK + LangGraph ATLS & PM-RAHAT FSMs, M-09/M-10 ML, PostGIS sync
│   └── vision-moi/                                  # Python 3.12 FastAPI (:8083) - YOLO11n ONNX, M-02b DashcamCrashNet 5-fold OOF, RapidOCR ANPR, RAM face blur
├── packages/
│   ├── design-tokens/                               # Canonical DESIGN.md CSS custom properties (tokens.css, tailwind-theme.css, brand SVGs)
│   └── shared-schemas/                              # TypeScript OpenAPI types generated from api/openapi.yaml
├── db/
│   ├── migrations/0001_chakadola_core.sql           # PostgreSQL 16 + PostGIS 3.4 DDL (E-01..E-14, DEFAULT partition, immutable Merkle WORM trigger)
│   └── seed/0002_seed_odisha_nh16.sql               # Deterministic 18 NH-16 HFR hospitals, blood stock, 12 ambulances, 30 Rakshaks
├── data/
│   ├── audio_bank/                                  # 64 pre-rendered 8 kHz mono WAV ATLS prompts (or, ta, hi, en; 4.89 MB) + manifest.json
│   ├── demo_clips/                                  # 6 real CC BY-NC 4.0 dashcam clips (clip_A..F.mp4; 3.40 MB) + MANIFEST.json
│   ├── models/                                      # yolo11n.onnx, dashcam_crash_net.onnx, crash_imu_tcn*.onnx, stratified_eval.json
│   └── seed/odisha_nh16.json                        # NH-16 corridor polyline, 18 hospitals, blood stock, 12 ambulances & 30 Rakshaks
├── infra/terraform-gcp/                             # Least-privilege GCP asia-south1 Mumbai Cloud Run v2, Cloud SQL, WORM GCS & Secret Manager HCL
├── scripts/
│   ├── seed_odisha_nh16.py                          # Deterministic NH-16 JSON + SQL seed generator
│   ├── wait_for_stack.py                            # Health-poll barrier for docker compose stack
│   ├── generate_unstop_pdfs.py                      # Fallback vector Card 01 / Card 04 PDF generator
│   └── package_unstop_submission.py                 # Clean-tree Unstop #1849206 repo zip + Canva PDFs/PPTX + IDEA_CARD.md + SHA256SUMS packager
├── submission/                                      # Final CoERS 2027 Card 01 PDF, Card 04 10-slide PDF/PPTX & verified SUBMISSION_LINKS.md
└── tests/contract/                                  # Live 18-endpoint OpenAPI 3.1 JSON Schema contract suite (test_contract_flow.py)
```

---

## 2. "Where Do I Find…?" Instant Lookup Table

| Question | Exact Document |
| :--- | :--- |
| **Where are the measured benchmarks, Wilson 95% CIs, `oha` throughput, and 186-case red-team results?** | [`BENCHMARKS.md`](./BENCHMARKS.md) & [`docs/03-engineering/PERFORMANCE.md`](./docs/03-engineering/PERFORMANCE.md) |
| **What are all locked IDs (`F-01..16`, `E-01..14`, `API-01..18`, `M-01..10`, `R-01..12`)?** | [`docs/00-overview/PROJECT_BRIEF.md`](./docs/00-overview/PROJECT_BRIEF.md) |
| **How did we fuse Sarvam AI `DESIGN.md` + Google Gemini `DESIGN.md` + Apple springs?** | [`DESIGN.md`](./DESIGN.md) & [`docs/02-design/DESIGN_SYSTEM.md`](./docs/02-design/DESIGN_SYSTEM.md) |
| **Where are the exact crash video clips (`CADP`, `CCD`, `UVH-26`), `MIMIC-IV-ED Demo`, and 18 Odisha `HFR` hospitals?** | [`docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md`](./docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md) |
| **Where is the mandatory CoERS Rule 02 Honest Night / Rain / Fog / Rural Failure Matrix?** | [`README.md` §6](./README.md) & [`docs/04-ai/AI_EVALS.md`](./docs/04-ai/AI_EVALS.md) |
| **How does the `<4 ms` Rust `CoERS TPL` + `e-RaktKosh` router & `8-Min Airway Pit-Stop` math work?** | [`docs/03-engineering/ARCHITECTURE.md`](./docs/03-engineering/ARCHITECTURE.md) & [`BACKEND.md`](./docs/03-engineering/BACKEND.md) |
| **How do `Google ADK 2.17.1` and `LangGraph 1.3.4` divide multimodal AI vs. 0%-hallucination ATLS & `PM-RAHAT` state machines?** | [`docs/03-engineering/adr/ADR-0002-google-adk-langgraph-hybrid-agents.md`](./docs/03-engineering/adr/ADR-0002-google-adk-langgraph-hybrid-agents.md) & [`docs/04-ai/PROMPTS.md`](./docs/04-ai/PROMPTS.md) |
| **How do we solve the `19.3%` `PM-RAHAT` `S.O. 2489(E)` police timeout & `Rah-Veer` Clause 7.1 PII trap legally?** | [`docs/06-security-compliance/COMPLIANCE.md`](./docs/06-security-compliance/COMPLIANCE.md) & [`ADR-0005`](./docs/03-engineering/adr/ADR-0005-ed25519-merkle-zero-pii-rahveer-bsa63.md) |
| **Where is the copy-paste Unstop Card 01 Idea Doc, 10-Slide Novelty-First Deck & 120s (`20s-70s-30s`) Video Script?** | [`docs/00-overview/PITCH.md`](./docs/00-overview/PITCH.md) |
| **Where are the 42 atomic `/ralph-loop` build tasks (`TASK-01..TASK-42`) with `pass` gates?** | [`docs/08-project/BACKLOG.md`](./docs/08-project/BACKLOG.md) |

---

## 3. Document Dependency Graph

```mermaid
flowchart TD
    PB["docs/00-overview/PROJECT_BRIEF.md<br/>(Single Source of Truth)"]
    DES["DESIGN.md<br/>(Sarvam x Gemini x Apple Lock)"]
    BEN["BENCHMARKS.md<br/>(Rule 02 Evals & oha Load)"]

    PB --> PRD["01-product/PRD.md & FEATURES.md"]
    PB --> ARCH["03-engineering/ARCHITECTURE.md & ADRs"]
    PB --> DATA["03-engineering/DATA_MODEL.md"]
    PB --> API["03-engineering/API_SPEC.md & api/openapi.yaml"]
    PB --> AIM["04-ai/MODELS.md, PROMPTS.md & DATASETS_AND_CLIPS_MANIFEST.md"]
    PB --> LAW["06-security-compliance/COMPLIANCE.md, PRIVACY.md & THREAT_MODEL.md"]
    PB --> BIZ["07-business/FINANCIALS.md, PROCUREMENT.md & PITCH.md"]

    DES --> DS["02-design/DESIGN_SYSTEM.md & UI_SPEC.md"]
    DS --> FE["03-engineering/FRONTEND.md & MOBILE.md"]
    ARCH & DATA & API --> BE["03-engineering/BACKEND.md"]
    AIM --> EVAL["04-ai/AI_EVALS.md (CoERS Rule 02)"]
    BE & FE & EVAL --> OPS["05-ops/DEPLOYMENT.md, CICD.md & .github/workflows/*.yml"]
    OPS & BEN --> BKL["08-project/BACKLOG.md (TASK-01..TASK-42)"]
```

---

## 4. Recommended Reading Orders by Role

### A. For Engineers & Contributors
1. [`docs/00-overview/PROJECT_BRIEF.md`](./docs/00-overview/PROJECT_BRIEF.md) *(lock the system mental model)*
2. [`CONTRIBUTING.md`](./CONTRIBUTING.md) & [`docs/03-engineering/ENVIRONMENT_SETUP.md`](./docs/03-engineering/ENVIRONMENT_SETUP.md) *(toolchain, PR rules & verification gates)*
3. [`DESIGN.md`](./DESIGN.md) & [`docs/02-design/UI_SPEC.md`](./docs/02-design/UI_SPEC.md) *(visual tokens & screens)*
4. [`docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md`](./docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md) *(datasets & demo clips)*
5. [`BENCHMARKS.md`](./BENCHMARKS.md) & [`docs/00-overview/PITCH.md`](./docs/00-overview/PITCH.md) *(measured results & demo script)*

### B. For IIT Madras CoERS / RBG Labs & Odisha Jury Evaluators
1. [`README.md`](./README.md) *(CoERS 8-section summary + Rule 02 honest failure table)*
2. [`docs/00-overview/PITCH.md`](./docs/00-overview/PITCH.md) *(Novelty-first thesis + 100-mark alignment)*
3. [`docs/03-engineering/ARCHITECTURE.md`](./docs/03-engineering/ARCHITECTURE.md) *(Native plug-in to `eDAR`, `TPL`, `VEERA`, `Sanjaya` & Odisha `RATH`)*
4. [`docs/06-security-compliance/COMPLIANCE.md`](./docs/06-security-compliance/COMPLIANCE.md) *(`PM-RAHAT` `S.O. 2489(E)`, `Rah-Veer` Sec 134A, `BSA Sec 63`, `DPDP Sec 7(f)`)*
5. [`docs/07-business/FINANCIALS.md`](./docs/07-business/FINANCIALS.md) & [`PROCUREMENT.md`](./docs/07-business/PROCUREMENT.md) *(`15×–25×` Motor TP insurer ROI & Odisha AI Policy-2025 Res. 3227/E&IT pilot path)*

### C. For an AI Coding Agent (`Cursor` / `Claude Code` / `Ralph Loop`)
1. [`CLAUDE.md`](./CLAUDE.md) → 2. [`DESIGN.md`](./DESIGN.md) → 3. [`docs/00-overview/PROJECT_BRIEF.md`](./docs/00-overview/PROJECT_BRIEF.md) → 4. [`api/openapi.yaml`](./api/openapi.yaml) → 5. Assigned `TASK-xx` spec in [`docs/08-project/BACKLOG.md`](./docs/08-project/BACKLOG.md).
