# CI/CD PIPELINE, RUSTYARD DEVSECOPS & ZERO-KEY OIDC - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal DevSecOps & Rustyard Build Engineer · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](../03-engineering/ARCHITECTURE.md) · [TESTING](../03-engineering/TESTING.md) · [PERFORMANCE](../03-engineering/PERFORMANCE.md) · [INFRASTRUCTURE](./INFRASTRUCTURE.md) · [DEPLOYMENT](./DEPLOYMENT.md) · [ADR-0006](../03-engineering/adr/ADR-0006-gcp-mumbai-cloudrun-edge-offline-cascade.md)

---

## 1. Pipeline Philosophy & Safety-Critical Release Gates

In an autonomous Golden-Hour trauma mesh (`F-01` through `F-16`), a single unverified merge can cause double-transfer mortality (`R-02`), leak Good Samaritan PII (`R-06`), or hallucinate harmful cervical-spine first-aid instructions (`R-01`). **CHAKADOLA (`ଚକାଡୋଳା`)** enforces a **6-stage deterministic DevSecOps pipeline** powered by **`Rustyard 0.18.0`** oxidized tooling and **100% keyless Google Cloud Workload Identity Federation (`OIDC`)** targeting `asia-south1` (Mumbai).

### Core Engineering Invariants
1. **Sub-4-Minute Pull Request Feedback:** Aggressive Rust/Cargo caching (`Swatinem/rust-cache@v2`), `uv` bytecode caching (`astral-sh/setup-uv@v4`), `pnpm` content-addressable store caching, and `Biome` (`15x` faster than ESLint/Prettier) keep full polyglot PR checks under **`3m 40s`**.
2. **CoERS Rule 03 Offline Judge Gate:** Every PR boots the complete local `docker compose` stack (`PostGIS 16 + OSRM NH-16 + Redis + 6 services`) with external internet egress disabled (`--internal` / `CHAKADOLA_CLOUD_AI_MODE=local_deterministic`) and runs all 18 `hurl` OpenAPI 3.1 contract assertions (`API-01..API-18`). If a judge cannot run it offline in 1 command (`just demo`), the PR cannot merge.
3. **Zero Long-Lived Cloud Credentials:** Zero GCP Service Account JSON keys exist anywhere in GitHub Secrets. All Artifact Registry pushes and Cloud Run deployments authenticate via short-lived (`15-minute` TTL) OIDC tokens issued by `token.actions.githubusercontent.com` to GCP Workload Identity Pool `chakadola-github-pool`.
4. **30-Second Atomic Traffic Rollback:** Cloud Run revisions are immutable and content-addressed by Git SHA; post-deploy `hurl` smoke probes automatically shift `100%` traffic back to the prior revision in **`< 30 seconds`** if `API-02` (`AIS-140`) or `API-05` (`TPL` router) breaches SLOs.

---

## 2. End-to-End CI/CD Architecture Diagram

```mermaid
flowchart LR
    subgraph Trigger["1. Git Events"]
        PR["Pull Request\n(feat/*, fix/*)"]
        MAIN["Push to main\n(Protected Trunk)"]
        TAG["Signed Tag\nv*.*.*"]
    end

    subgraph Stage1["2. Fast Static & Security (<45s)"]
        FMT["cargo fmt + clippy -D warnings\nuv ruff + mypy --strict\npnpm biome + tsc --noEmit"]
        SEC["gitleaks + cargo-audit\npip-audit + Trivy FS"]
    end

    subgraph Stage2["3. Unit, Property & WASM (<90s)"]
        RUST["cargo nextest run\n(10k proptest Merkle/AIS-140/TPL)"]
        PY["uv run pytest -n auto\n(LangGraph ATLS & S.O. 2489E)"]
        WEB["pnpm vitest\n(apps/web + apps/rakshak-pwa)"]
    end

    subgraph Stage3["4. Clinical AI & Sensor Evals (<110s)"]
        PFOO["Promptfoo ATLS Gate\n(0.0% Free-Gen Medical Advice R-01)"]
        PMR["PM-RAHAT 24h/48h\nStatutory Escalation Matrix"]
        IMU["M-03 1D-TCN Pothole Gate\n(<0.1% FPR · >=96.0% Crash Recall)"]
    end

    subgraph Stage4["5. Offline Parity & Contracts (<120s)"]
        DC["docker compose up --wait\n(local-judge Rule 03 Air-Gap)"]
        HURL["hurl --test API-01..API-18\n+ oha Latency Budget Gate"]
    end

    subgraph Stage5["6. Keyless GCP Mumbai Deploy (<90s)"]
        OIDC["GCP Workload Identity\n(Zero JSON Keys)"]
        GAR["Artifact Registry Push\nasia-south1-docker.pkg.dev\n+ Trivy Container Scan"]
        STG["Cloud Run Staging\n(gcp-staging-mumbai + Preview URL)"]
        PROD["Cloud Run Prod Canary\n10% -> hurl Smoke -> 100%\n(30s Auto-Rollback on Fail)"]
    end

    PR --> FMT & SEC
    MAIN --> FMT & SEC
    TAG --> FMT & SEC
    FMT & SEC --> RUST & PY & WEB
    RUST & PY & WEB --> PFOO & PMR & IMU
    PFOO & PMR & IMU --> DC --> HURL
    HURL -->|PR Preview / main| OIDC --> GAR --> STG
    STG -->|Signed Tag / Manual Approval| PROD
```

---

## 3. `Rustyard 0.18.0` Build & Test Speed Optimizations

| Toolchain Component | Legacy Baseline | `Rustyard 0.18.0` Choice in CHAKADOLA | Wall-Clock Speedup | Exact CI Mechanism |
| :--- | :--- | :--- | :--- | :--- |
| **Rust Compilation (`crates/*`)** | `cargo test` cold build (`6m 20s`) | `Swatinem/rust-cache@v2` + `cargo-nextest` + `lld` linker | **`4.8x` faster (`1m 18s`)** | Caches `~/.cargo` & workspace `target/` keyed on `Cargo.lock` + `RUSTFLAGS="-C link-arg=-fuse-ld=lld"`. |
| **Python Packaging (`services/*`)** | `pip install` (`2m 10s`) | `astral-sh/setup-uv@v4` (`enable-cache: true`, `--frozen`) | **`11x` faster (`11s`)** | Zero-resolver lockfile sync via `uv.lock` across `agent-orchestrator` & `vision-moi`. |
| **Python Lint & Typecheck** | `flake8` + `black` + `isort` (`38s`) | `ruff check` + `ruff format --check` + `mypy` (`4s`) | **`9.5x` faster (`4s`)** | Rust-native AST linter enforcing strict async/Pydantic v2 rules. |
| **Web/PWA Workspace (`apps/*`)** | `npm install` + `eslint` + `prettier` (`1m 55s`) | `pnpm/action-setup@v4` + `@biomejs/biome ci` (`14s`) | **`8.2x` faster (`14s`)** | Hard-linked `pnpm` store + single-pass Rust `Biome` formatter/linter across Next.js 15.1 & Vite 6.0. |
| **API Contract & Load Verification** | Heavy Postman/Newman + JMeter (`3m 10s`) | `hurl 6.0` + `oha 1.7` (`Rustyard 0.18.0`) | **`12x` faster (`16s`)** | Native libcurl/Tokio binaries executing `API-01..API-18` functional + `p99 < 2 ms` latency assertions. |
| **Clinical Safety AI Evals** | Manual notebook review | `Promptfoo` deterministic + programmatic assertions | **Automated CI Gate** | Blocks merge if `M-04` / `M-05` ever emits free-form medical advice (`R-01`) or violates `S.O. 2489(E)`. |

---

## 4. Branch Protection, Merge Queue & Versioning Rules

Configured on `main` via GitHub Repository Rulesets:
- **Protected Trunk (`main`):** Direct pushes disabled (including administrators). All changes require a Pull Request.
- **Required Status Checks (Strict Up-to-Date):**
  1. `ci / rust-crates` (`cargo fmt`, `clippy -D warnings`, `cargo nextest`)
  2. `ci / python-services` (`uv`, `ruff`, `mypy`, `pytest`)
  3. `ci / web-and-rakshak-pwa` (`pnpm`, `biome`, `tsc`, `vitest`, offline bundle `< 12 MB` budget check)
  4. `ci / hurl-openapi-contracts` (18/18 endpoints green on `docker compose`)
  5. `ai-evals / atls-clinical-zero-hallucination` (`Promptfoo` 0% medical hallucination)
  6. `ai-evals / pm-rahat-statutory-matrix` (`S.O. 2489(E)` Clauses 6.3–7.9)
  7. `ai-evals / imu-pothole-fpr-gate` (`M-03` `< 0.1%` pothole false-positive rate)
  8. `security-audit / secret-and-vuln-gate` (`gitleaks`, `cargo-audit`, `pip-audit`, `trivy` HIGH/CRITICAL = 0)
- **Code Review Policy:** Minimum `1` approving review from `CODEOWNERS` (`@chakadola/clinical-safety` required for any edit to `ai/prompts/`, `services/agent-orchestrator/atls_*`, or `crates/chakadola-router/`).
- **Signed Commits:** Ed25519 SSH or GPG commit signature verification enforced on `main` and `v*` release tags.

---

## 5. Deployment Environments Matrix (`local-judge`, `gcp-staging-mumbai`, `gcp-prod-mumbai`)

| Environment | Purpose & Trigger | Cloud / Runtime Target | AI & DPI Adapter Mode | Approval & Data Policy |
| :--- | :--- | :--- | :--- | :--- |
| **`local-judge`** | CoERS Evaluator 1-command laptop run (`just demo`) & PR CI `hurl` gate (**Rule 03**) | Local `docker compose` (`PostGIS 16`, `OSRM NH-16`, `Redis 7`, `MinIO WORM`) | `CHAKADOLA_CLOUD_AI_MODE=local_deterministic` · `DPI_ADAPTER_MODE=sandbox_local` | Zero cloud credentials needed; 100% synthetic + public `CADP`/`ABDM HFR` seed data. |
| **`gcp-staging-mumbai`** | Automated integration & PR preview environment on merge to `main` (or `preview-deploy` PR label) | GCP `chakadola-stg-mum` (`asia-south1` Mumbai Cloud Run + Cloud SQL `db-custom-2-7680` + Firestore) | `CHAKADOLA_CLOUD_AI_MODE=live_hybrid` (Vertex AI Gemini 2.5 Flash + Sarvam/Bhashini Sandboxes) | Auto-deployed via OIDC; synthetic `AIS-140` & NICSI `eDAR` / NHA `TMS 2.0` testbed credentials only. |
| **`gcp-prod-mumbai`** | Odisha NH-16 Live Corridor Pilot & PanIIT Bhubaneswar Finale Stage (`v*.*.*` tag) | GCP `chakadola-prod-mum` (`asia-south1` Mumbai HA + `asia-south2` Delhi DR replica + WORM Object-Lock) | `CHAKADOLA_CLOUD_AI_MODE=live_hybrid` with `<900 ms` automatic circuit-breaker to deterministic Opus/Rust | GitHub Environment manual approval (`2` reviewers) + 10% canary smoke gate + Cloud Armor WAF. |

---

## 6. Keyless Workload Identity Federation (`OIDC`) & Secret Management

### 6.1 Zero-JSON-Key OIDC Trust Flow
1. GitHub Actions runner requests an OIDC JWT from GitHub's OIDC provider (`https://token.actions.githubusercontent.com`) with `aud: //iam.googleapis.com/projects/PROJECT_NUM/locations/global/workloadIdentityPools/chakadola-github-pool/providers/github-oidc`.
2. GCP IAM verifies `assertion.repository == "chakadola-org/chakadola"` and `assertion.ref` (`refs/heads/main` for staging; `refs/tags/v*` for production).
3. GCP STS exchanges the JWT for a **15-minute federated access token** impersonating least-privilege deploy account `sa-cicd-deployer@chakadola-prod-mum.iam.gserviceaccount.com`.
4. **Runtime Secrets (`Secret Manager`):** Application secrets (`SARVAM_API_KEY`, `BHASHINI_ULCA_KEY`, `ED25519_NODE_SIGNING_SEED`, `DATABASE_URL`) are **never** stored in GitHub Secrets - they live exclusively in **GCP Secret Manager (`asia-south1` regional secrets)** and are mounted directly into Cloud Run memory at boot via IAM binding (`roles/secretmanager.secretAccessor`).

### 6.2 Pull Request Preview URLs
When a PR carries the `preview` label, Cloud Run deploys an isolated tagged revision (`--no-traffic --tag pr-${PR_NUMBER}`) under `gcp-staging-mumbai`, generating a dedicated HTTPS preview URL:
- `https://pr-42---chakadola-web-mum.a.run.app`
- `https://pr-42---chakadola-rakshak-pwa-mum.a.run.app`
A GitHub Actions bot comment posts the live preview links, Lighthouse/PWA offline precache size (`9.4 MB / 12.0 MB`), and `oha` latency delta directly onto the PR.

---

## 7. 30-Second Atomic Cloud Run Revision Rollback

Every Cloud Run deployment uses `--no-traffic` build verification followed by progressive traffic shifting:

1. **Deploy Revision Dark (`0%` Live Traffic):** New container revision `chakadola-router-00048-sha` boots with `min-instances=1` warm initialization (`OSRM` NH-16 graph + 18 `HFR` hospitals loaded into `DashMap`).
2. **Tagged Revision Smoke Gate:** `hurl` executes `tests/contract/smoke_mumbai.hurl` directly against the revision tag URL (`https://canary-sha---chakadola-router-...run.app`), verifying:
   - `/healthz` returns `200 OK` with `ntp_drift_ms < 25` and `postgis_pool_healthy == true`.
   - `API-02` (`AIS-140` synthetic test packet) completes in `< 15 ms` edge-to-edge HTTPS RTT.
   - `API-05` (`TPL` trauma solver) selects a CT+Blood-ready Level-1 center in `< 20 ms`.
3. **Traffic Promotion or Instant Rollback:**
   - **Pass:** Shifts `10%` canary traffic for `120 seconds`, checks Cloud Monitoring `5xx == 0`, then promotes to `100%`.
   - **Fail:** Runs instant control-plane pointer rollback (zero container rebuild required; completes in **`8–22 seconds`**):

```bash
# Instant <30-second atomic traffic rollback to previous verified revision in asia-south1
PREV_REV=$(gcloud run revisions list \
  --service=chakadola-router \
  --region=asia-south1 \
  --format="value(metadata.name)" \
  --sort-by="~metadata.creationTimestamp" | sed -n '2p')

gcloud run services update-traffic chakadola-router \
  --region=asia-south1 \
  --to-revisions="${PREV_REV}=100"
```

---

## 8. Canonical GitHub Actions Workflow Reference

All four runnable production workflows live in `.github/workflows/` and are maintained in lockstep with this specification:

| Workflow File | Trigger | Primary Responsibility |
| :--- | :--- | :--- |
| [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) | `push`, `pull_request` | Polyglot Rust (`fmt`, `clippy`, `nextest`), Python (`uv`, `ruff`, `mypy`, `pytest`), Web/PWA (`pnpm`, `biome`, `tsc`, `vitest`), and offline `docker compose` + `hurl` OpenAPI 3.1 contract verification. |
| [`.github/workflows/ai-evals.yml`](../../.github/workflows/ai-evals.yml) | `push`, `pull_request`, `schedule` | `Promptfoo` ATLS zero-hallucination clinical safety gate (`R-01`), `PM-RAHAT` `S.O. 2489(E)` statutory state-machine test suite, and `M-03` `1D-TCN` South-Asian pothole `< 0.1%` FPR regression gate. |
| [`.github/workflows/deploy-gcp.yml`](../../.github/workflows/deploy-gcp.yml) | `push` (`main`), `v*.*.*` tags, `workflow_dispatch` | Keyless GCP `OIDC` auth (`google-github-actions/auth@v2`), multi-stage Docker buildx to `asia-south1-docker.pkg.dev`, Cloud Run Mumbai deployment, `hurl` smoke probe, and automatic 30-second rollback on failure. |
| [`.github/workflows/security-audit.yml`](../../.github/workflows/security-audit.yml) | `push`, `pull_request`, `schedule` (daily `02:00 IST`) | `gitleaks` secret scan, `cargo-audit` RustSec advisory check, `pip-audit` Python CVE gate, and `aquasecurity/trivy-action` filesystem & container image vulnerability scan. |

### 8.1 Inline Reference: Keyless OIDC Deploy & Auto-Rollback Step (`deploy-gcp.yml` Core Pattern)

```yaml
- name: Authenticate to Google Cloud Mumbai via Keyless OIDC
  id: auth
  uses: google-github-actions/auth@v2
  with:
    workload_identity_provider: ${{ vars.GCP_WORKLOAD_IDENTITY_PROVIDER }}
    service_account: ${{ vars.GCP_DEPLOYER_SERVICE_ACCOUNT }}
    token_format: access_token

- name: Deploy Dark Revision & Execute 30s Auto-Rollback Smoke Gate
  run: |
    gcloud run deploy chakadola-ingestor \
      --image="asia-south1-docker.pkg.dev/${GCP_PROJECT_ID}/chakadola/chakadola-ingestor:${GITHUB_SHA}" \
      --region=asia-south1 \
      --min-instances=1 \
      --no-traffic \
      --tag="sha-${GITHUB_SHA::7}"
    if hurl --test --variable base_url="${CANDIDATE_URL}" tests/contract/01_ingest_fusion.hurl; then
      gcloud run services update-traffic chakadola-ingestor --region=asia-south1 --to-tags="sha-${GITHUB_SHA::7}=100"
    else
      gcloud run services update-traffic chakadola-ingestor --region=asia-south1 --to-revisions="${PREV_REVISION}=100"
      exit 1
    fi
```
