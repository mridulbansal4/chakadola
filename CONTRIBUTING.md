# Contributing to CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (`ଚକାଡୋଳା`) · Owner: Engineering & Release Lead · Status: Final v1.0 · Last updated: 2026-12-18
> Related: [CLAUDE.md](./CLAUDE.md) · [CODING_STANDARDS](./docs/03-engineering/CODING_STANDARDS.md) · [GIT_WORKFLOW](./docs/03-engineering/GIT_WORKFLOW.md) · [TESTING](./docs/03-engineering/TESTING.md)

## 1. Prerequisites & 2-Minute Local Setup
Follow [`docs/03-engineering/ENVIRONMENT_SETUP.md`](./docs/03-engineering/ENVIRONMENT_SETUP.md) to install **Rustyard `0.18.0`** (`uv`, `ruff`, `biome`, `just`, `oha`, `hurl`, `typst`), **Rust `1.88+`**, **Python `3.12`**, **Node `22 LTS` (`pnpm 9`)**, and **Docker Desktop**, then run:

```bash
cp .env.example .env
just setup
just test
```

## 2. Branch Naming & Conventional Commits
- Branches follow `<type>/<task-id>-<short-slug>`, mapped to [`docs/08-project/BACKLOG.md`](./docs/08-project/BACKLOG.md):
  - `feat/task-05-ais140-rust-parser`
  - `feat/task-19-langgraph-pm-rahat-fsm`
  - `fix/task-28-rakshak-pwa-offline-sms`
- Commits strictly follow **Conventional Commits v1.0.0**:
  - `feat(router): add 8-min airway stabilize-and-roll pit-stop constraint [F-06]`
  - `fix(crypto): pin samay1.nic.in NTP offset in BSA Sec 63 PDF header [F-09]`

## 3. Pull Request Review Checklist & Definition of Done (DoD)
A task (`TASK-01..TASK-42`) is `DONE` only when every item below passes:
- [ ] Maps to a canonical ID in [`PROJECT_BRIEF.md`](./docs/00-overview/PROJECT_BRIEF.md) and [`api/openapi.yaml`](./api/openapi.yaml).
- [ ] Zero secrets, API keys, or unredacted PII in code, logs, or test fixtures (`gitleaks` clean).
- [ ] Clinical zero-hallucination rule intact (`0` free-form LLM medical instructions; `Promptfoo` suite green).
- [ ] UI components strictly use `DESIGN.md` CSS custom properties (`0` literal hex colors, `biome` & `21st review` clean, `@media (prefers-reduced-motion)` respected).
- [ ] Rust (`cargo clippy -D warnings` + `cargo nextest`), Python (`ruff` + `mypy` + `pytest`), Web (`tsc` + `vitest`), and `hurl` contract checks pass.
