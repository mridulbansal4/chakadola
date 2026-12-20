# CLAUDE.md — CHAKADOLA (`ଚକାଡୋଳା`)

## Context
**CHAKADOLA** is an autonomous Golden-Hour Trauma Orchestration, Capacitated `CoERS TPL` + `e-RaktKosh` Routing, `<5-Min` `eDAR ↔ PM-RAHAT` (`₹1.5L` cashless) Pre-Authorization, and Zero-PII `Ed25519` `Rah-Veer` (`₹25,000` Good Samaritan) OS built for **IIT Madras CoERS Road Safety Hackathon 2027 (Theme 03, Unstop `#1849206`)**.
Read [`docs/00-overview/PROJECT_BRIEF.md`](./docs/00-overview/PROJECT_BRIEF.md) for canonical IDs (`F-01..F-16`, `E-01..E-14`, `API-01..API-18`, `M-01..M-10` incl. `M-02b`/`M-09`/`M-10`, `R-01..R-12`), [`DESIGN.md`](./DESIGN.md) before ANY UI work, [`NOTICE.md`](./NOTICE.md) for third-party attribution, and [`MAP.md`](./MAP.md) to locate any specification.

## Commands (`Justfile` Polyglot Toolchain — Linux/macOS & Windows PowerShell)
- Bootstrap tools & datasets: `just setup` (uses `uv`, `pnpm`, `cargo`)
- Full local stack (`CoERS Rule 03` parity): `just demo` (or `docker compose up --build -d`)
- Rust workspace tests & lints: `just rust` (`cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo test --workspace`; auto-selects `+stable-x86_64-pc-windows-gnu` on Windows when MSVC `cl.exe` is absent)
- Python orchestrator & vision tests: `just py` (`uv run ruff check .` + `uv run pytest -q` across `services/agent-orchestrator` & `services/vision-moi`)
- Web & Offline PWA checks: `just web` (`lint:design` + `typecheck` + `vitest` + `build` across `@chakadola/web` & `@chakadola/rakshak-pwa`)
- OpenAPI 3.1 contract suite (`18/18` `API-01..API-18`): `just contract` (`pytest tests/contract` against `:8080`)
- Clinical zero-hallucination, statutory & fuzz red-team evals: `just evals` (alias `just eval`)
- Full repo verification (`rust + py + web`): `just verify` (aliases `just test`, `just check`)
- Rust HTTP throughput benchmark: `just bench` (`oha -z 15s -c 100 --no-tui http://127.0.0.1:8081/health`)

## Architecture in 10 Lines
1. `apps/web` (`:3000`): Next.js `15.5` + React `19` + Tailwind v4 + `MapLibre GL` + `Motion` (`DESIGN.md` v2.0 `#FAF9F9` Day Civic / `#090B10` Night Command shell across 9 routes: `/` Antigravity platform overview & 3D architecture, `/console` live NH-16 mesh, `/vision`, `/bystander`, `/simulator`, `/er`, `/sho`, `/audit`, `/benchmarks` + `⌘J` Judge Verify).
2. `apps/rakshak-pwa` (`:3001`): `<12 MB` (`5.69 MB` precache) offline-first Vite React PWA (`22.6 KB` INT8 ONNX `1D-TCN` IMU+Audio crash gate, `4.89 MB` 64-WAV Odia/Tamil/Hindi/English ATLS prompts, 8-field `CHK1` `sms:112` fallback, per-incident `Ed25519` QR).
3. `crates/chakadola-ingestor` (`:8081` + TCP `:9140`): Rust `Axum`/`Tokio` parsing `AIS-140` `$EPB`/`$PVT` bounded TCP/HTTP/`CHK1` SMS frames (`<1.8 ms`) + SSE event fan-out.
4. `crates/chakadola-router` (`:8082`): Rust `M-08` survival-probability maximizer over NH-16 ETA + live `CoERS TPL` + `e-RaktKosh` blood stock + **8-Min Airway Stabilize-and-Roll CHC Pit-Stop** (`<4 ms`).
5. `crates/chakadola-crypto` (`:8082`): Rust RFC 6962 `SHA-256` Merkle evidence chain + `ed25519-dalek` Zero-PII `Rah-Veer` tokens + zero-dependency **in-process PDF 1.4** (`<1 ms`) **BSA 2023 Sec 63** court certificates.
6. `services/agent-orchestrator` (`:8080`): Python `3.12` `FastAPI` uniting **Google ADK** (`Gemini 2.5 Flash` on Vertex AI `asia-south1`) with **LangGraph** deterministic ATLS & `PM-RAHAT` (`S.O. 2489(E)`) FSMs, plus `M-09` competing-risks trauma survival curves and `M-10` Hawkes NH-16 ambulance staging.
7. `services/vision-moi` (`:8083`): `YOLO11n` ONNX + `M-02b DashcamCrashNet` 5-fold OOF optical-flow kinematics + `RapidOCR` (`PP-OCRv4`) ANPR + **in-RAM Gaussian face/plate blur** (`0` unredacted `/tmp` disk spills).
8. Persistence: PostgreSQL `16` + `PostGIS 3.4` (`E-01..E-14` with `DEFAULT` partition & immutable Merkle WORM trigger), Firestore Native live state mirror, GCS Object-Lock WORM evidence bucket.
9. Adapter toggle: `DPI_ADAPTER_MODE=sandbox_local` (100% deterministic offline judge demo) vs `hybrid_live_ai` / `production_nic` (fail-closed `Ed25519` seed + sandbox endpoints disabled).
10. Sync clocks strictly to NIC NTP (`samay1.nic.in`) for `CERT-In` & `BSA Section 63` legal validity.

## Hard Invariants & Preventable Mistakes (NEVER Violate)
- **Naming:** Product is exclusively **`CHAKADOLA` (`ଚକାଡୋଳା`)**. Never introduce legacy working titles or collide with CoERS tool names (`RATH`, `SANJAYA`, `VEERA`, `THINNAI`).
- **Clinical Zero-Hallucination Lock (`R-01`):** LLMs (`Gemini`, etc.) are **FORBIDDEN** from generating free-form first-aid instructions. Outbound medical instructions MUST select strictly from pre-verified deterministic ATLS audio/text catalog nodes (`M-05` -> `M-06` Tier 1).
- **Design Lock (`DESIGN.md`):** Zero inline hex colors outside `packages/design-tokens/tokens.css` (`#FAF9F9` Day Civic / `#090B10` Night Command), zero `transition: all`, zero purple-to-blue gradients, zero emojis as UI icons, `9999px` sentence-case pill actions, `64×64px` touch targets on `rakshak-pwa`.
- **Privacy & Security (`DPDP Sec 7(f)` & `Sec 134A`):** Blur bystander faces/non-offending plates in RAM *before* writing to disk/GCS. Never store or transmit a Good Samaritan's phone/name/address to `eDAR`—only log `SHA256(pk_B)`. Never commit `.env` or GCP credentials.
- **Rust Quality:** Zero `.unwrap()` or `.expect()` in `Axum` request handlers; return typed `AppError` mapped to RFC 9457 `application/problem+json`.
- **CoERS Rule 02 & 03:** Never inflate accuracy claims; keep night/rain/fog/rural failure metrics honest, and ensure every feature shown in the demo video runs from `just demo`.

## Key References
- Full Execution & Friend Skill Setup: [`docs/00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md`](./docs/00-overview/SKILLS_AND_EXECUTION_PLAYBOOK.md)
- Atomic Ralph-Loop Task Queue (`TASK-01..TASK-42`): [`docs/08-project/BACKLOG.md`](./docs/08-project/BACKLOG.md)
- OpenAPI 3.1 Contract (`47` public paths, `API-01..API-18` core): [`api/openapi.yaml`](./api/openapi.yaml)
- Apache-2.0 License & Third-Party Attribution (`CoERS Rule 01`): [`LICENSE`](./LICENSE) · [`NOTICE.md`](./NOTICE.md)
- Datasets & Curated Demo Clips: [`docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md`](./docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md)
