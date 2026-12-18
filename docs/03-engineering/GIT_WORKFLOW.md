# GIT WORKFLOW & SUBMISSION PACKAGING — CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Release Engineering & DevEx Lead · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [CODING_STANDARDS](./CODING_STANDARDS.md) · [TESTING](./TESTING.md) · [CICD](../05-ops/CICD.md) · [HACKATHON_PLAN](../00-overview/HACKATHON_PLAN.md)

---

## 1. Branching Model: High-Velocity Trunk-Based Flow (1–4 Engineers)

For a 1–4 person founding engineering team shipping polyglot Rust (`crates/*`), Python AI (`services/*`), and React/PWA (`apps/*`) under hackathon and pilot deadlines, GitFlow release branches create merge paralysis. **CHAKADOLA** enforces **Short-Lived Feature-Branch Trunk-Based Development**:

```mermaid
gitGraph
   commit id: "v0.1.0-scaffold"
   branch feat/F-02-rust-ais140-ingestor
   checkout feat/F-02-rust-ais140-ingestor
   commit id: "feat(ingestor): parse AIS-140 $EPB & $PVT"
   checkout main
   merge feat/F-02-rust-ais140-ingestor id: "squash: F-02 (<1.8ms verified)"
   branch feat/F-06-tpl-survival-router
   checkout feat/F-06-tpl-survival-router
   commit id: "feat(router): 8-min airway pit-stop rule"
   checkout main
   branch feat/F-05-odia-atls-fsm
   checkout feat/F-05-odia-atls-fsm
   commit id: "feat(orchestrator): LangGraph ATLS + Opus bank"
   checkout main
   merge feat/F-06-tpl-survival-router id: "squash: F-06"
   merge feat/F-05-odia-atls-fsm id: "squash: F-05"
   commit id: "release: coers-2027-submission" tag: "v1.0.0-coers-2027"
```

### Core Cadence Rules
1. **`main` Is Always Demo-Ready (`just demo` Always Works):** Every commit on `main` must boot cleanly via `just demo` (`docker compose up`) and pass the `Rustyard 0.18.0` quality gate (`just check && just test-contract`). Force-pushing to `main` is hardware-blocked.
2. **Maximum Branch Lifespan <= 8 Hours (Hackathon) / <= 24 Hours (v1 Pilot):** Slice vertical capabilities by canonical IDs from [`PROJECT_BRIEF.md`](../00-overview/PROJECT_BRIEF.md) and squash-merge as soon as `hurl` contract tests turn green.
3. **Contract-First Parallelism:** Before splitting frontend and backend branches, lock any OpenAPI change in `api/openapi.yaml` and regenerate `@chakadola/shared-schemas` on `main` first so `apps/web`, `crates/*`, and `services/*` never drift.

---

## 2. Branch Naming Convention

All branches follow `<type>/<ID>-<kebab-summary>`:

| Prefix | When to Use | Canonical CHAKADOLA Examples |
| :--- | :--- | :--- |
| `feat/` | New capability mapped to `F-01..F-16` or `API-01..API-18` | `feat/F-06-tpl-eraktkosh-router`, `feat/F-08-rah-veer-ed25519-poa` |
| `fix/` | Bug or risk mitigation mapped to `R-01..R-12` | `fix/R-02-airway-pitstop-detour-bound`, `fix/R-08-pothole-harmonic-gate` |
| `perf/` | Latency, FPS, bundle, or `oha` throughput optimization | `perf/API-02-zero-copy-ais140-nom`, `perf/F-09-typst-prewarm-fonts` |
| `eval/` | Dataset benchmark, `Promptfoo` suite, or CoERS Rule 02 matrix | `eval/M-01-cadp-night-monsoon-honesty` |
| `docs/` | Architecture, ADRs, runbooks, or submission docs | `docs/03-engineering-rustyard-setup` |
| `chore/` | `justfile`, Docker, `uv.lock`, CI workflows | `chore/docker-osrm-odisha-nh16-seed` |

---

## 3. Commit Message Standard (Conventional Commits)

Every commit header conforms to **`<type>(<scope>): <imperative summary> [<Feature/Risk ID>]`** (`<= 72` characters):

### Allowed Scopes
- **Rust Crates:** `ingestor`, `router`, `crypto`
- **Python Services:** `orchestrator`, `vision-moi`
- **Frontend & Edge:** `web`, `rakshak-pwa`, `design-tokens`, `schemas`, `hardware`
- **Platform & QA:** `api`, `evals`, `contract`, `docker`, `infra`, `docs`

### Good vs. Rejected Examples
```text
# GOOD — Surgical, traceable to PROJECT_BRIEF IDs, explains clinical/statutory why
feat(router): enforce 8-min airway stabilize-and-roll pit-stop rule [F-06, R-02]

When airway_status == OBSTRUCTED and optimal TPL Level-1 ETA > 20m,
evaluate corridor PM-RAHAT CHCs within <=12m ETA and <=9m total detour
before committing single-leg bypass. Verified via proptest (10,000 cases).

# GOOD — Latency quantified with oha / cargo nextest
perf(crypto): compile BSA Sec 63 Part A/B PDF via embedded typst in 31ms [F-09]

# REJECTED — Vague, untracked, non-atomic
update backend and fix ui stuff
```

---

## 4. Pull Request & Merge Checklist

Every PR (even self-reviewed in a 1–2 person sprint after automated `rustyard mcp` + CI checks) must verify these 7 gates before **Squash & Merge**:

- [ ] **1. Oxidized Lint & Type Gate (`just check`):** `cargo clippy -- -D warnings`, `ruff check`, `mypy --strict`, `biome check`, and `oxlint --deny-warnings` pass with `0` warnings.
- [ ] **2. Clinical & Privacy Safety Invariants (`R-01`, `R-06`):**
  - Outbound medical voice/text prompts strictly reference locked `AtlsVerifiedPromptId` enums (zero free-form LLM medical advice).
  - Zero raw bystander PII (`name`, `phone`, `address`) enters `eDAR` payloads, `GoodSamaritanPoAToken` (`E-10`), or structured JSON logs.
- [ ] **3. `DESIGN.md` & `Hallmark` Anti-Slop Floor (UI PRs):** Zero raw hex colors outside `tokens.css`, zero `transition: all`, full-pill `9999px` interactive controls, critically damped `Motion` springs (`bounce: 0`), `tabular-nums` on timers/hashes, and `>= 64px` touch targets in `apps/rakshak-pwa`.
- [ ] **4. Deterministic Contract & Unit Tests (`just test`):** `cargo nextest run`, `uv run pytest`, `pnpm test`, and `hurl --test tests/contract/*.hurl` pass.
- [ ] **5. CoERS Rule 02 Radical Honesty:** Any model benchmark or evaluation metric change updates exact precision/recall AND night/rain/rural failure boundaries without cherry-picking.
- [ ] **6. CoERS Rule 03 100% Repo Demonstrability:** Every UI element or workflow added runs end-to-end from `just demo` without closed-source Figma mockups or hardcoded fake `setTimeout` timers.
- [ ] **7. Secret & Attribution Hygiene (CoERS Rule 01):** Zero API keys committed (`.env.example` updated if a new env var was added); any new dataset or open-source model added to `NOTICE.md`.

---

## 5. Semantic Versioning & Milestone Tags

CHAKADOLA uses annotated Git tags (`git tag -a vX.Y.Z -m "..."`) following SemVer `2.0.0`:

| Tag | Milestone Scope | Target Gate |
| :--- | :--- | :--- |
| `v0.1.0-foundation` | Polyglot monorepo skeleton, `DESIGN.md` tokens, PostGIS + NH-16 `OSRM` Docker stack | `just setup && just check` green |
| `v0.5.0-core-loop` | `F-01..F-09` end-to-end Crash → `Rakshak` Odia ATLS → `TPL` Router → `PM-RAHAT` SHO 1-tap → `BSA Sec 63` PDF | All 18 `hurl` contracts green; `oha` `>10k req/s` |
| `v0.9.0-rehearsal-freeze` | Split-Screen Simulator (`F-13`), Offline `Rakshak` PWA (`F-03`), `Promptfoo` honesty matrix | Feature freeze 12h before Unstop submission |
| `v1.0.0-coers-2027` | Locked **IIT Madras CoERS Road Safety Hackathon 2027** (`Unstop #1849206`) final submission artifact | Packaged into `chakadola_repo.zip` + loose `README.md` |
| `v1.1.0-odisha-pilot` | v1 Production Pilot: live NICSI `eDAR` / NHA `TMS 2.0` sandbox mTLS + `vltd.odishatransport.gov.in` tap | Post-PanIIT Odisha Summit (Jan 2027) pilot kickoff |

---

## 6. CoERS Unstop `#1849206` Google Drive Packaging Protocol (`R-11` Mitigation)

Per official **IIT Madras CoERS Road Safety Hackathon 2027** submission rules and Risk `R-11`, judges inspect a shared Google Drive folder (`Anyone with the link -> Viewer`) containing:
1. **`README.md` placed LOOSE at the top level of the Google Drive folder** (so judges can read setup instructions, architecture, dataset attributions, and Rule 02 failure analysis immediately in browser without extracting a multi-hundred-MB archive!).
2. **`chakadola_repo.zip`** containing the clean, reproducible source repository (including lightweight seed fixtures, `CADP` demo clips manifest, and `justfile`, while excluding multi-gigabyte `node_modules/`, `target/`, `.venv/`, and local `.env` secrets).
3. **`CHAKADOLA_Idea_Card.pdf`** and **`CHAKADOLA_2Min_Demo_20_70_30.mp4`**.

### Automated Packaging Recipe (`just package-submission`)

Powered by `Rustyard 0.18.0` (`fd`, `ripgrep`, `just`), running `just package-submission` produces a verified, clean `dist/coers-submission/` folder ready to drag-and-drop into Google Drive:

```powershell
# scripts/package-coers-submission.ps1 (invoked by `just package-submission` on Windows / cross-platform pwsh)
$ErrorActionPreference = "Stop"
$OutDir = "dist/coers-submission"
$ZipPath = "$OutDir/chakadola_repo.zip"

Write-Host "==> [1/5] Running full Rustyard pre-submission check..."
just check

Write-Host "==> [2/5] Scanning tracked files for accidental secrets or .env files..."
$TrackedSecrets = git ls-files | Select-String -Pattern "^\.env$|\.pem$|\.key$|credentials\.json$"
if ($TrackedSecrets) {
    throw "ABORT: Sensitive file tracked in git: $TrackedSecrets"
}

Write-Host "==> [3/5] Preparing clean dist/coers-submission/ directory..."
if (Test-Path $OutDir) { Remove-Item -Recurse -Force $OutDir }
New-Item -ItemType Directory -Path $OutDir | Out-Null

Write-Host "==> [4/5] Copying loose top-level README.md and creating clean git archive chakadola_repo.zip..."
Copy-Item "README.md" "$OutDir/README.md"
git archive --format=zip --prefix="chakadola/" --output="$ZipPath" HEAD

Write-Host "==> [5/5] Computing SHA-256 manifest for submission audit..."
Get-FileHash "$OutDir/README.md", "$ZipPath" -Algorithm SHA256 | Format-Table -AutoSize
```

### Mandatory Pre-Upload Incognito Verification Checklist (`R-11`)
1. Upload `dist/coers-submission/README.md`, `dist/coers-submission/chakadola_repo.zip`, `CHAKADOLA_Idea_Card.pdf`, and `CHAKADOLA_Demo_Video.mp4` to the dedicated Google Drive folder.
2. Set folder **and** all 4 child items to **`General access: Anyone with the link -> Viewer`**.
3. Open a fresh **Incognito / Private Browser Window** (logged out of all Google accounts), paste the Unstop submission Drive URL, download `chakadola_repo.zip` onto a clean directory, unzip, and run `just demo` to verify **100% Rule 03 reproducibility**.
