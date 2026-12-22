# CODING STANDARDS & OXIDIZED TOOLCHAIN (`Rustyard 0.18.0`) - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal Toolchain & Code Quality Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [DESIGN.md](../../DESIGN.md) · [FRONTEND](./FRONTEND.md) · [BACKEND](./BACKEND.md) · [TESTING](./TESTING.md) · [GIT_WORKFLOW](./GIT_WORKFLOW.md)

---

## 1. Core Engineering Ethos: Karpathy Simplicity & Surgical Discipline

CHAKADOLA is life-safety emergency infrastructure. Every line of Rust, Python, and TypeScript obeys the **Karpathy Minimalist & Surgical Engineering Rules**:

1. **Think Before Coding - Zero Speculative Abstractions:** Never build generic "plugin factories", abstract repository layers over 1-implementation services, or unused configuration knobs. Write the simplest, most transparent data transformation that satisfies the clinical, statutory (`S.O. 2489(E)`, `BSA Sec 63`, `DPDP Sec 7(f)`), and latency (`<2 ms` ingest, `<5 ms` route) invariants.
2. **Make Invalid Clinical & Statutory States Unrepresentable in Types:**
   - An outbound ATLS triage instruction **cannot** be an arbitrary `String`; it must be a closed enum `AtlsVerifiedPromptId` mapped 1:1 to clinician-audited Opus files (`R-01`).
   - A `GoodSamaritanPoAToken` (`E-10`) **cannot** contain a `phone_number` or `name` field in its struct/schema (`R-06`).
3. **Surgical Changes Only:** Touch only the files required by the feature `F-xx` or bug fix. Match surrounding module idioms. Delete dead code immediately rather than commenting it out.
4. **100% Oxidized Toolchain (`Rustyard 0.18.0`):** Every formatter, linter, package manager, task runner, API contract runner, load generator, and PDF engine runs at native Rust speed (`<1.5 seconds` local pre-commit verification across the entire polyglot monorepo).

---

## 2. Unified `Rustyard 0.18.0` Toolchain Matrix

| Workflow Task | Legacy Slow Tool (Banned) | Locked `Rustyard 0.18.0` Tool | Command Recipe (`justfile`) |
| :--- | :--- | :--- | :--- |
| **AI Coding Agent Context / Tool Server** | Ad-hoc shell scripts | **`rustyard mcp`** (`v0.18.0`) | `rustyard mcp serve --workspace .` |
| **Task Runner & Orchestration** | `Makefile` / `npm scripts` maze | **`just`** (`v1.38+`) | `just check`, `just dev`, `just demo` |
| **Live File-Watch Rebuild** | `nodemon` | **`watchexec`** (`v2.2+`) | `watchexec -r -e rs,toml -- cargo run` |
| **Code & File Search** | `grep -rn` / `find` | **`ripgrep` (`rg`) + `fd`** | `rg --type rust` / `fd -e tsx` |
| **Python Packaging & Virtualenvs** | `pip` / `poetry` / `conda` | **`uv`** (`v0.5+`) | `uv sync --frozen --all-packages` |
| **Python Lint & Format** | `flake8` + `black` + `isort` | **`ruff`** (`v0.8+`) + `mypy --strict` | `uv run ruff check . && uv run ruff format --check .` |
| **TS / React Lint & Format** | `eslint` + `prettier` | **`biome` (`v1.9+`) + `oxlint` (`v0.15+`)** | `pnpm biome check . && pnpm oxlint --deny-warnings` |
| **Rust Lint, Format & Test** | Raw `cargo test` | **`cargo clippy` + `rustfmt` + `cargo nextest`** | `cargo clippy --workspace --all-targets -- -D warnings` |
| **Deterministic API Contract Tests** | Postman / Newman GUI blobs | **`hurl`** (`v6.0+`) | `hurl --test tests/contract/*.hurl` |
| **HTTP Load & Latency Histogram Gate** | `ab` / `JMeter` | **`oha`** (`v1.7+`) | `oha -z 15s -c 128 --latency-correction ...` |
| **Statutory `BSA Sec 63` PDF Generation** | Puppeteer / `wkhtmltopdf` (`900ms`) | **`typst`** (`v0.12+`) (`<45ms`) | `typst compile templates/bsa_sec63.typ` |

---

## 3. Rust Coding Standards (`crates/*`)

Applies to `crates/chakadola-ingestor`, `crates/chakadola-router`, and `crates/chakadola-crypto`.

### 3.1 Compiler & Clippy Lints (`Cargo.toml` Workspace Policy)
```toml
[workspace.lints.rust]
unsafe_code = "forbid"
unused_must_use = "deny"
rust_2018_idioms = { level = "deny", priority = -1 }

[workspace.lints.clippy]
all = { level = "deny", priority = -1 }
pedantic = { level = "warn", priority = -1 }
unwrap_used = "deny"
expect_used = "deny"
panic = "deny"
todo = "deny"
dbg_macro = "deny"
float_cmp = "deny"
large_futures = "warn"
```

### 3.2 Mandatory Rust Rules
1. **Zero `.unwrap()`, `.expect()`, or `panic!()` in Request/Packet Paths:** Malformed highway `AIS-140` TCP bytes (`$EPB` truncated by 2G fade) must return `Result<Ais140Frame, IngestError>` via `thiserror`, increment the `ais140_malformed_frames_total` counter, and keep the TCP connection loop alive. `.expect("...")` is permitted **only** in `#[cfg(test)]` modules or one-time startup invariant parsing before binding sockets.
2. **Strong Newtypes for Domain Identifiers & Units:**
   - Never pass raw `f64` or `String` where unit confusion kills: use `Meters(f64)`, `Seconds(f64)`, `DeltaVKmh(f32)`, `HfrId(Arc<str>)`, `IncidentId(Ulid)`, and `EphemeralPubkeyHash([u8; 32])`.
3. **Non-Blocking Async Discipline:** Never call `std::fs`, synchronous `typst` subprocesses, or heavy CPU hashing directly on Tokio worker threads without `tokio::task::spawn_blocking`. Keep mutex guards (`parking_lot::RwLock` or `DashMap`) strictly non-`await`-spanning.
4. **Constant-Time Cryptographic Comparisons:** Use `ed25519_dalek::Verifier::verify_strict` (rejecting small-order subgroup malleability) and `subtle::ConstantTimeEq` for HMAC/digest checks.

---

## 4. Python Coding Standards (`services/*`)

Applies to `services/agent-orchestrator` and `services/vision-moi` (`Python 3.12`, managed exclusively via `uv`).

### 4.1 `ruff` & `mypy` Configuration (`pyproject.toml`)
```toml
[tool.ruff]
target-version = "py312"
line-length = 100

[tool.ruff.lint]
select = ["E", "F", "W", "I", "N", "UP", "B", "A", "ASYNC", "S", "BLE", "C4", "DTZ", "T20", "PT", "RUF"]
ignore = []

[tool.ruff.lint.per-file-ignores]
"tests/**/*.py" = ["S101"] # allow assert in pytest

[tool.mypy]
python_version = "3.12"
strict = true
disallow_any_generics = true
warn_unreachable = true
plugins = ["pydantic.mypy"]
```

### 4.2 Mandatory Python Rules
1. **Pydantic `v2.10` `ConfigDict(strict=True, extra="forbid", frozen=True)` Everywhere:** Every external API payload, ADK Gemini structured-output schema, and LangGraph state transition node uses immutable strict Pydantic models. Naive `dict[str, Any]` payloads between agent nodes are banned.
2. **Timezone-Aware UTC Timestamps Only (`ruff DTZ`):** `datetime.now()` without `tz=timezone.utc` is a lint error. Statutory `PM-RAHAT` 24h/48h deadlines (`S.O. 2489(E)`) and `BSA Section 63` certificates store UTC ISO-8601 (`2026-12-18T15:04:12.418Z`) and render `Asia/Kolkata (IST, UTC+05:30)` only at display/PDF formatting boundaries.
3. **Zero `print()` Statements (`ruff T20`):** All diagnostics emit structured JSON via `structlog` bound with `trace_id` and `incident_id`.
4. **Explicit Timeouts on Every `httpx` / Cloud SDK Call:** Every outbound network call (`Vertex AI`, `Sarvam AI`, `Bhashini`, `chakadola-router`) must declare an explicit `httpx.Timeout(connect=0.3, read=...)`. Unbounded awaits are forbidden.

---

## 5. TypeScript & React Coding Standards (`apps/web` & `apps/rakshak-pwa`)

Applies to `apps/web`, `apps/rakshak-pwa`, `packages/design-tokens`, and `packages/shared-schemas` (`TypeScript 5.7`).

### 5.1 `tsconfig.json`, `biome.json` & `oxlint` Policy
- **Compiler Flags:** `"strict": true`, `"noUncheckedIndexedAccess": true`, `"exactOptionalPropertyTypes": true`, `"noImplicitOverride": true`, `"verbatimModuleSyntax": true`.
- **Zero `any` or `@ts-ignore`:** `biome` enforces `noExplicitAny: "error"`. Unknown external JSON (`DeviceMotionEvent`, `localStorage`, SSE frames) must be parsed through `zod` / `valibot` schemas from `@chakadola/shared-schemas`.

### 5.2 `DESIGN.md` & `Hallmark` Automated UI Rules
1. **Zero Inline Hex / RGB Colors Outside `packages/design-tokens/tokens.css`:**
   A custom pre-commit `ripgrep` check (`just check-design-tokens`) fails CI if any `.tsx` or component `.css` file contains raw `#([0-9a-fA-F]{3,8})` literals, `transition-all`, or `transition: all`. Always reference semantic Tailwind v4 tokens (`bg-canvas`, `bg-surface`, `text-ink`, `border-hairline`, `bg-action-primary`, `bg-gemini-sky`, `text-p1-critical`, `text-rahat-sealed`).
2. **Named Exports & Function Components:** One primary component per file (`PascalCase.tsx` for components, `use-kebab-case.ts` for hooks). Never use `React.FC`; type props explicitly with `interface Props { ... }`.
3. **Accessibility & Multilingual Attributes:** Every dynamic Indic transcript block must pass explicit `lang={locale}` (`"or" | "ta" | "hi" | "en"`) so screen readers and browser OpenType shapers select the exact `Noto Sans Oriya / Tamil / Devanagari` glyph tables. Every icon-only pill button requires `aria-label`.

---

## 6. Naming Conventions Across the Monorepo

| Artifact | Convention | Canonical CHAKADOLA Example |
| :--- | :--- | :--- |
| **Product Branding** | `CHAKADOLA` (`ଚକାଡୋଳା`) | Never use legacy/deprecated codenames anywhere in code, env vars, or comments. |
| **Environment Variables** | `CHAKADOLA_<SERVICE>_<KEY>` | `CHAKADOLA_INGESTOR_TCP_PORT=9140`, `CHAKADOLA_VERTEX_REGION=asia-south1` |
| **REST Paths & JSON Keys** | `kebab-case` paths, `snake_case` JSON fields | `POST /api/v1/pm-rahat/preauth` → `{ "incident_id": "...", "mvaf_account_bucket": "HIT_AND_RUN" }` |
| **Entity Primary Keys** | Prefix + Monotonic **ULID** (`snake_case`) | `inc_01JFD8K92M...`, `poa_01JFD8N44X...`, `case_01JFD8P19Z...` |
| **Database Tables & Columns** | `snake_case` plural tables (`PostGIS`) | `crash_incidents`, `hospital_facility_tpls`, `merkle_audit_leaves` |
| **SSE Event Types** | `<domain>.<past_tense_verb>` | `incident.detected`, `routing.solved`, `pm_rahat.police_approved` |

---

## 7. Structured, PII-Redacted JSON Logging (`DPDP Act 2023` + `CERT-In`)

All services emit single-line JSON logs to `stdout` conforming to OpenTelemetry semantic conventions, retained for `180 days` in production (`CERT-In` mandate) while enforcing **zero raw PII leakage (`DPDP Act 2023`)**:

```json
{
  "ts": "2026-12-18T15:04:10.112Z",
  "level": "INFO",
  "service": "chakadola-router",
  "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736",
  "span_id": "00f067aa0ba902b7",
  "incident_id": "inc_01JFD8K92M7V3R8Q1P0Z",
  "event": "trauma_route_solved",
  "euclidean_nearest_hfr": "IN-OD-HFR-KHD-CHC02",
  "selected_optimal_hfr": "IN-OD-HFR-BBS-AIIMS01",
  "stabilize_pitstop_hfr": null,
  "solve_latency_us": 2840,
  "survival_delta_pct": 56.4
}
```

### Hard Logging Prohibitions (Enforced by Redaction Filter & Unit Tests)
- **NEVER log:** Bystander phone numbers, bystander names, raw `Ed25519` private keys (`sk_B`), unredacted victim face crops, raw Aadhaar/ABHA numbers, or `Authorization` / API key headers.
- **ALWAYS log cryptographic surrogates:** Log `ephemeral_pubkey_hash` (`SHA-256(pk_B)` first 16 hex chars), 7-char `geohash7` (`tunbe8k`) instead of exact caller residential coordinates, and `vrn_masked` (`OD-02-**-4821`) in general operational logs (full `offending_vrn_anpr` lives strictly inside encrypted `E-02` statutory `eDAR` dossier).

---

## 8. `just check` - Pre-Commit Gate (< 5 Seconds via `Rustyard 0.18.0`)

Every developer and AI agent runs `just check` before committing:

```just
# Root justfile quality gate
check: check-secrets check-design-tokens check-rust check-python check-ts

check-secrets:
    # Ensure zero leaked GCP / Sarvam / Bhashini API keys or private PEMs exist in tree
    ! rg "AIza[0-9A-Za-z_-]{35}|-----BEGIN (RSA |EC |OPENSSH |)PRIVATE KEY-----" apps crates services packages

check-design-tokens:
    # Forbid inline hex colors and transition-all in UI components
    ! rg "#[0-9a-fA-F]{3,8}\b" apps/web/src/components apps/rakshak-pwa/src/components
    ! rg "transition-all|transition:\s*all" apps/web/src apps/rakshak-pwa/src

check-rust:
    cargo fmt --all -- --check
    cargo clippy --workspace --all-targets -- -D warnings

check-python:
    uv run ruff format --check services
    uv run ruff check services
    uv run mypy services

check-ts:
    pnpm biome check apps packages
    pnpm oxlint --deny-warnings apps packages
    pnpm -r typecheck
```
