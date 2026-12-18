# CLAUDE.md — CHAKADOLA (`ଚକାଡୋଳା`)

## Context
**CHAKADOLA** is an autonomous Golden-Hour Trauma Orchestration, Capacitated `CoERS TPL` + `e-RaktKosh` Routing, `<5-Min` `eDAR ↔ PM-RAHAT` (`₹1.5L` cashless) Pre-Authorization, and Zero-PII `Ed25519` `Rah-Veer` (`₹25,000` Good Samaritan) OS built for **IIT Madras CoERS Road Safety Hackathon 2027 (Theme 03, Unstop `#1849206`)**.
Read [`docs/00-overview/PROJECT_BRIEF.md`](./docs/00-overview/PROJECT_BRIEF.md) for canonical IDs (`F-01..F-16`, `E-01..E-14`, `API-01..API-18`, `M-01..M-08`, `R-01..R-12`), [`DESIGN.md`](./DESIGN.md) before ANY UI work, and [`MAP.md`](./MAP.md) to locate any specification.

## Commands (Rustyard `0.18.0` Oxidized Toolchain)
- Bootstrap tools & datasets: `just setup` (uses `uv`, `pnpm`, `cargo`, `rustyard`)
- Full local stack (`CoERS Rule 03` parity): `just demo` (or `docker compose up --build`)
- Rust workspace tests & lints: `cargo fmt --check && cargo clippy --workspace -- -D warnings && cargo nextest run`
- Python orchestrator & vision tests: `uv run ruff check . && uv run mypy services && uv run pytest`
- Web & Offline PWA checks: `pnpm biome check . && pnpm --filter @chakadola/web typecheck && pnpm test`
- OpenAPI 3.1 contract suite: `hurl --test tests/contract/*.hurl`
- Clinical zero-hallucination & statutory evals: `npx promptfoo@latest eval -c ai/evals/promptfoo.yaml`
- Rust HTTP throughput benchmark: `oha -z 15s -c 100 http://localhost:8081/health`

## Architecture in 10 Lines
1. `apps/web` (`:3000`): Next.js `15.1` + React `19` + Tailwind v4 + `MapLibre GL` + `Motion` (`DESIGN.md` Sarvam×Gemini Day/Night shell).
2. `apps/rakshak-pwa` (`:3001`): `<12 MB` offline-first Vite React PWA (`85 KB` `1D-TCN` IMU+Audio crash gate, `<8 MB` Odia/Tamil/Hindi Opus ATLS prompts, `sms:112` fallback, `Ed25519` QR).
3. `crates/chakadola-ingestor` (`:8081`): Rust `Axum`/`Tokio` parsing `AIS-140` `$EPB`/`$PVT` TCP/HTTP/SMS frames (`<1.8 ms`) + SSE event fan-out.
4. `crates/chakadola-router` (`:8082`): Rust survival-probability maximizer over NH-16 `OSRM` ETA + live `CoERS TPL` + `e-RaktKosh` blood stock + **8-Min Airway Stabilize-and-Roll CHC Pit-Stop** (`<4 ms`).
5. `crates/chakadola-crypto` (`:8082`): Rust `rs_merkle` RFC 6962 `SHA-256` evidence chain + `ed25519-dalek` Zero-PII `Rah-Veer` tokens + `typst` `<45 ms` **BSA 2023 Sec 63** PDF certificates.
6. `services/agent-orchestrator` (`:8080`): Python `3.12` `FastAPI` uniting **Google ADK `2.17.1`** (`Gemini 2.5 Flash` / `Gemini Live` on Vertex AI `asia-south1`) with **LangGraph `1.3.4`** deterministic check-pointed ATLS & `PM-RAHAT` (`S.O. 2489(E)`) state machines.
7. `services/vision-moi` (`:8083`): `YOLO11s` INT8 + `ByteTrack` + IPM homography $\Delta v$/ejection/rollover/fire `MOI` scorer + `PP-OCRv4` ANPR + **in-RAM Gaussian face/plate blur**.
8. Persistence: Cloud SQL PostgreSQL `16` + `PostGIS 3.4` (`E-01..E-14`), Firestore Native live state mirror, GCS Object-Lock WORM evidence bucket.
9. Adapter toggle: `DPI_ADAPTER_MODE=sandbox_local` (100% deterministic offline judge demo) vs `hybrid_live_ai` (live GCP Vertex AI + Sarvam/Bhashini).
10. Sync clocks strictly to NIC NTP (`samay1.nic.in`) for `CERT-In` & `BSA Section 63` legal validity.

## Hard Invariants & Preventable Mistakes (NEVER Violate)
- **Naming:** Product is exclusively **`CHAKADOLA` (`ଚକାଡୋଳା`)**. Never introduce legacy working titles or collide with CoERS tool names (`RATH`, `SANJAYA`, `VEERA`, `THINNAI`).
- **Clinical Zero-Hallucination Lock (`R-01`):** LLMs (`Gemini`, etc.) are **FORBIDDEN** from generating free-form first-aid instructions. Outbound medical instructions MUST select strictly from pre-verified deterministic ATLS Opus/text nodes (`M-05` -> `M-06` Tier 1).
- **Design Lock (`DESIGN.md`):** Zero inline hex colors outside `packages/design-tokens/tokens.css`, zero `transition: all`, zero purple-to-blue gradients, zero emojis as UI icons, `9999px` pill actions, `14px` hairline `#E6E6E6` Bento cards, `64×64px` touch targets on `rakshak-pwa`.
- **Privacy & Security (`DPDP Sec 7(f)` & `Sec 134A`):** Blur bystander faces/non-offending plates in RAM *before* writing to disk/GCS. Never store or transmit a Good Samaritan's phone/name/address to `eDAR`—only log `SHA256(pk_B)`. Never commit `.env` or GCP credentials.
- **Rust Quality:** Zero `.unwrap()` or `.expect()` in `Axum` request handlers; return typed `AppError` mapped to RFC 9457 `application/problem+json`.
- **CoERS Rule 02 & 03:** Never inflate accuracy claims; keep night/rain/fog/rural failure metrics honest, and ensure every feature shown in the demo video runs from `just demo`.

## Key References
- Full Execution & Friend Skill Setup: [`docs/00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md`](./docs/00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md)
- Atomic Ralph-Loop Task Queue (`TASK-01..TASK-42`): [`docs/08-project/BACKLOG.md`](./docs/08-project/BACKLOG.md)
- OpenAPI 3.1 Contract: [`api/openapi.yaml`](./api/openapi.yaml)
- Datasets & Curated Demo Clips: [`docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md`](./docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md)
