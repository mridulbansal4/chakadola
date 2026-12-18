# .agent/STATE.md — CHAKADOLA build state (read FIRST on resume)

## Repo
- Root: C:\Projects2\chakadola\chakadola (git, branch main)
- Contracts: .agent/CONTRACTS.md (ports, internal endpoints, event bus) — binding for all services
- Tasks: .agent/tasks.json (TASK-01..42 from docs/08-project/BACKLOG.md)

## Phase 00 decisions (toolchain)
- Present: git, cargo/rustc 1.99, python 3.12, uv 0.11, node 24, pnpm 11, docker 29, ruff, rg, fd.
- Missing: just, hurl, oha, typst, rustyard.
- Third-party agent-skill installers (ralph-loop, hallmark, briefatto, 21st CLI, gstack clone, agent-reach,
  rustyard winget) were NOT run: they modify agent config from unvetted sources. The prompt's inline
  fallback laws (Ralph/Rustyard-split/Karpathy/DESIGN.md) are applied instead. apple-design & gstack skills
  were already installed on this machine.
- BSA Sec 63 PDF: generated natively in Rust (no external typst binary) so the Docker image needs nothing extra.

## Current phase
Phase 01 foundation in progress; parallel workstreams dispatched (rust, vision, orchestrator, web, pwa).
