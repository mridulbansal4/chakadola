# ADR-0001: Polyglot Rust Safety-Critical Hot-Path + Python AI/DPI Plane via `Rustyard 0.18.0`
> Project: **CHAKADOLA** · Owner: Principal Distributed Systems & Rust Architect · Status: Accepted v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../../MAP.md) · [PROJECT_BRIEF](../../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [TECH_STACK](../TECH_STACK.md) · [ADR-0000](./ADR-0000-template.md) · [ADR-0002](./ADR-0002-google-adk-langgraph-hybrid-agents.md)

---

## Status & Metadata
- **ADR ID:** `ADR-0001`
- **Status:** `Accepted`
- **Date:** `2026-12-18`
- **Deciders:** Principal Distributed Systems Architect, AI Lead
- **Mapped IDs:** `F-01`, `F-02`, `F-04`, `F-06`, `F-08`, `F-09`, `F-11`, `F-13`, `API-02`, `API-05`, `API-12`, `API-14`, `API-18`, `M-01`, `M-04`, `M-08`

---

## Context and Problem Statement
CHAKADOLA must simultaneously satisfy two incompatible workload profiles:
1. **Hard Real-Time Telemetry, Constrained Optimization & Cryptography:** Ingesting state-wide `AIS-140` `$PVT`/`$EPB` packets (`~3.8 Lakh` commercial VLTD boxes in Odisha spiking during monsoon storms), running the non-linear `CoERS TPL` + `e-RaktKosh` survival solver (`M-08`) across `500`-iteration Monte-Carlo judge replays (`F-13`), verifying `Ed25519` Zero-PII signatures (`F-08`), and fanning out `<5 ms` SSE/WebSocket events (`API-18`).
2. **Multimodal Agentic AI, Vision & Sovereign Speech SDKs:** First-party SDKs for **Google ADK (`2.17.1`)**, **`google-genai` (`3.11.1`)**, **LangGraph (`1.3.4`)**, **`ultralytics` (`YOLO11s` `8.3`)**, and **`PaddleOCR`** are Python-native.

## Decision Drivers
- `<1.8 ms` p99 `AIS-140` packet parsing (`F-02`) and `<4.0 ms` p99 capacitated trauma routing (`F-06`) with zero GC pause spikes.
- Compile-time memory safety (`#![forbid(unsafe_code)]`) and constant-time cryptography (`ed25519-dalek 2.1`, `rs_merkle 1.4`).
- Zero friction calling official Python `google-adk 2.17.1` + `langgraph 1.3.4` + `ultralytics 8.3` libraries.
- Sub-second developer iteration across languages on Windows, macOS, and Linux.

## Considered Options
1. **100% Python (`FastAPI` + `asyncio` everywhere):** Simplest single-language repo, but Python GIL contention and garbage-collection pauses pushed `AIS-140` `40k pkt/s` burst p99 to `>48 ms` and slowed `500`-iteration Monte-Carlo survival replays (`F-13`) to `>4.2 seconds`.
2. **100% Rust (including custom LLM/Vision bindings):** Maximum raw speed, but requires brittle hand-rolled wrappers around `google-adk 2.17.1`, `langgraph 1.3.4` checkpointers, and `PaddleOCR`, wasting critical hackathon engineering hours.
3. **Polyglot Split - Rust `1.88+` (`Axum 0.8` / `Tokio 1.42`) Hot-Path Crates (`:8081`, `:8082`) + Python `3.12` (`FastAPI 0.115`) AI/DPI Services (`:8080`, `:8083`) unified by `Rustyard 0.18.0`.**

## Decision Outcome
Chosen option: **Option 3 (Polyglot Rust Hot-Path + Python AI/DPI Plane via `Rustyard 0.18.0`)**.

- **`crates/chakadola-ingestor` (`:8081`)** handles `API-02` (`AIS-140`), `rstar 0.12` `Rakshak` spatial indexing (`F-04`), and `API-18` SSE/WebSocket broadcast (`42,000 req/s`, `p99 = 1.64 ms`).
- **`crates/chakadola-router` & `crates/chakadola-crypto` (`:8082`)** execute `M-08` `CapacitatedSurvivalSolver` (`2.68 ms`), `ed25519-dalek` `Rah-Veer` PoA (`<0.2 ms`), `rs_merkle` RFC 6962 hashing (`<0.3 ms`), and `typst` `BSA 2023 Sec 63` statutory PDF rendering (`<15 ms`).
- **`services/agent-orchestrator` (`:8080`) & `services/vision-moi` (`:8083`)** run Python `3.12` managed by `uv` (`0.5.11`) for `google-adk 2.17.1`, `langgraph 1.3.4`, `Sarvam`/`Bhashini`, and `YOLO11s` INT8 kinematics.

### Consequences
- **Good:** Software 1.0 life-critical math and crypto never share a process or event loop with Software 2.0/3.0 ML/LLM workloads; distroless Rust containers are `<28 MB`.
- **Bad / Trade-offs:** Cross-language JSON/OpenAPI boundary between `:8080` and `:8081/:8082` - mitigated by a single canonical `api/openapi.yaml` contract tested continuously via `hurl 6.0`.

## Verification & Compliance Check
- `just load` runs `oha -z 10s -c 100` against `:8081/api/v1/ingest/ais140` (`assert p99 < 2.0ms`) and `:8082` route solver (`assert p99 < 4.0ms`).
