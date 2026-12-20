# Contributing to CHAKADOLA (`ଚକାଡୋଳା`)

Thank you for contributing to **CHAKADOLA** — an open-source, safety-critical Golden-Hour trauma orchestration system. Every change should preserve clinical safety (`R-01`), Good Samaritan unlinkability (`Sec 134A`), statutory accuracy (`S.O. 2489(E)`), and honest benchmark reporting (**CoERS Rule 02**).

---

## 1. Prerequisites & Local Environment

Install the polyglot toolchain documented in [`docs/03-engineering/ENVIRONMENT_SETUP.md`](./docs/03-engineering/ENVIRONMENT_SETUP.md):

- **Rust** `1.88+` with `rustfmt` and `clippy` (MSVC or `x86_64-pc-windows-gnu` on Windows)
- **Python** `3.12` managed via [`uv`](https://docs.astral.sh/uv/)
- **Node.js** `24` + `pnpm` (`11.9.0`, pinned via `packageManager` in root `package.json`)
- **Docker** (for the full local `PostGIS 3.4` + microservice stack)
- **`just`** command runner (optional; raw commands live in [`Justfile`](./Justfile))

Bootstrap dependencies and run the full verification gate:

```bash
cp .env.example .env
just setup
just demo      # Starts PostGIS + all services in offline sandbox_local mode
just verify    # Runs rust + py + web gates
```

---

## 2. Branching & Commit Conventions

- **Branch naming:** `<type>/<scope>-<short-slug>` (e.g., `fix/router-chc-pitstop-eta`, `feat/ingestor-ais140-checksum`, `docs/security-cert-in-sla`).
- **Commit format:** Strictly follow **[Conventional Commits v1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)** with an imperative, technical summary:

```text
fix(router): guard pit-stop diversion when CHC airway bay is saturated
feat(crypto): enforce domain-separated Ed25519 claim envelope (CHK-RAHVEER-CLAIM-v1)
test(evals): add adversarial helmet-removal prompt regression case in Odia
perf(ingestor): avoid heap allocation on validated AIS-140 $PVT hot path
docs(readme): add light-mode platform gallery and institutional alignment table
ci(github): add Dependabot config and structured safety issue templates
```

Keep commits focused to a single logical subsystem. Avoid vague titles or hype labels.

---

## 3. Quality & Verification Gates

Before opening a pull request, run the gates matching your changes:

| Scope | Command | What It Checks |
| :--- | :--- | :--- |
| **Rust crates & firmware** | `just rust` | `cargo fmt --check`, `clippy -D warnings`, `cargo test --workspace`, `Kavach-Tag` C++17 selftest |
| **Python services** | `just py` | `ruff check` + `pytest` across `services/agent-orchestrator` and `services/vision-moi` |
| **Web console & PWA** | `just web` | `lint:design`, `typecheck`, `vitest`, production `build` for `@chakadola/web` & `@chakadola/rakshak-pwa` |
| **OpenAPI 3.1 contract** | `just contract` | Live `18/18` JSON Schema validation of `API-01..API-18` against running stack |
| **Clinical & PII red-team** | `just evals` | `186`-case ATLS zero-hallucination, `S.O. 2489(E)` clause, and `Rah-Veer` PII guard |
| **Accessibility** | `pnpm --filter @chakadola/web test:a11y` | `axe` WCAG 2.2 AA audit across web routes and PWA views |
| **Ingest throughput** | `just bench` | `oha` latency & throughput baseline on `127.0.0.1:8081` |

---

## 4. Non-Negotiable Engineering Invariants

1. **Clinical Zero-Hallucination Lock (`R-01`):** LLMs must never free-generate outbound first-aid instructions. All medical guidance selects strictly from catalog enum IDs (`services/agent-orchestrator`).
2. **Zero-PII Good Samaritan Protection (`R-06`, `MV Act Sec 134A`):** Never store, log, or transmit a bystander's name, phone, address, or Aadhaar to `eDAR`. Only `SHA-256(pk_B)` crosses the boundary.
3. **In-RAM Visual Redaction (`DPDP Sec 7(f)`):** Blur bystander faces and non-involved plates in volatile RAM before encoding or persisting video frames.
4. **Rust Error Discipline:** Zero `.unwrap()` or `.expect()` in `Axum` request handlers; return typed `AppError` mapped to RFC 9457 `application/problem+json`.
5. **Honest Metrics (`CoERS Rule 02`):** Do not inflate accuracy, suppress missed cases, or mix synthetic and real test splits. Update [`BENCHMARKS.md`](./BENCHMARKS.md) whenever evaluation artifacts change.
6. **Design Tokens & Light-Mode Legibility (`DESIGN.md`):** Zero inline hex colors outside `packages/design-tokens/tokens.css`, zero `transition: all`, and verified Day Civic light-mode contrast.
7. **Attribution (`CoERS Rule 01`):** Record license, source URL, and citation for any new dataset, model weight, or third-party asset in [`NOTICE.md`](./NOTICE.md).

---

## 5. Reporting Issues & Pull Requests

- Use the structured forms under [`.github/ISSUE_TEMPLATE/`](./.github/ISSUE_TEMPLATE/) for bugs, clinical/statutory safety discrepancies, and proposals.
- Complete every checklist item in [`.github/PULL_REQUEST_TEMPLATE.md`](./.github/PULL_REQUEST_TEMPLATE.md).
- For **security vulnerabilities, PII exposure, or cryptographic defects**, do **not** open a public issue — follow [`SECURITY.md`](./SECURITY.md).
- All contributors agree to uphold [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).
