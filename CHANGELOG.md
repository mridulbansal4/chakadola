# Changelog — CHAKADOLA (`ଚକାଡୋଳା`)

All notable changes to **CHAKADOLA** follow [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-19
### Added
- Full implementation of the engineering bible: Rust ingestor/router/crypto, FastAPI gateway with LangGraph ATLS +
  PM-RAHAT graphs, vision MOI service, Next.js command console, offline Rakshak PWA, PostGIS schema + NH-16 seed,
  docker compose stack, Terraform for GCP asia-south1, CI workflows.
- Verification: 18/18 live OpenAPI contract suite, axe WCAG 2.2 AA 18/18, red-team (175 cases), promptfoo 7/7, oha bench.
### Honest limitations
- Synthetic clips/traces stand in for CADP/CCD; live Gemini/Sarvam/Bhashini untested; GCP not deployed; demo video not recorded.

## [Unreleased]
- Execution of `TASK-01` through `TASK-42` from [`docs/08-project/BACKLOG.md`](./docs/08-project/BACKLOG.md) via [`docs/00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md`](./docs/00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md).

## [0.1.0] - 2026-12-18
### Added
- **Complete 66+ File CHAKADOLA Architecture & Execution Bible (`/bible` v1.0):**
  - Locked Single Source of Truth ([`docs/00-overview/PROJECT_BRIEF.md`](./docs/00-overview/PROJECT_BRIEF.md)) covering `F-01..F-16`, `P-01..P-05`, `E-01..E-14`, `API-01..API-18`, `M-01..M-08`, `R-01..R-12`, and `ADR-0001..ADR-0006`.
  - Locked **Sarvam AI × Google Gemini × Apple Fluid** root [`DESIGN.md`](./DESIGN.md) + 4-doc `docs/02-design/` suite (`#FCFCFC` Day Civic & `#0B0D12` 2:00 AM Ambulance/ER Night-Command modes).
  - Validated **OpenAPI `3.1.0`** contract ([`api/openapi.yaml`](./api/openapi.yaml)) across all 18 REST/SSE endpoints and 4 outbound DPI webhooks.
  - Polyglot **Rust (`Rustyard 0.18.0` + `Axum` + `ed25519-dalek` + `rs_merkle`) + Python (`google-adk 2.17.1` + `langgraph 1.3.4` + `YOLO11s` INT8)** specifications.
  - Verified open dataset & curated demo video clip manifest ([`docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md`](./docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md)) + CoERS Rule 02 Honest Night/Rain/Fog/Rural Failure Envelope ([`docs/04-ai/AI_EVALS.md`](./docs/04-ai/AI_EVALS.md)).
  - Sovereign Google Cloud Mumbai (`asia-south1`) Terraform/Cloud Run ops suite + 4 GitHub Actions CI/CD/Eval/Security workflows (`.github/workflows/*.yml`).
  - Complete Indian statutory compliance suite (`PM-RAHAT` `S.O. 2489(E)`, `Rah-Veer` Clause 7.1 Zero-PII fix, `BSA 2023 Sec 63`, `DPDP Act 2023 Sec 7(f)`, `CERT-In`, `CDSCO MDR 2017`).
  - Friend-ready Cursor/Claude Skills catalog, exporter/installer scripts, and Phase `0–7` execution prompts ([`docs/00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md`](./docs/00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md)).
