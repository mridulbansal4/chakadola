# DUAL-TRACK DEPLOYMENT GUIDE (JUDGE LOCAL & GCP MUMBAI) — CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Release Engineering & Field Pilot Operations Lead · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [ENVIRONMENT_SETUP](../03-engineering/ENVIRONMENT_SETUP.md) · [INFRASTRUCTURE](./INFRASTRUCTURE.md) · [CICD](./CICD.md) · [RUNBOOK](./RUNBOOK.md) · [ADR-0006](../03-engineering/adr/ADR-0006-gcp-mumbai-cloudrun-edge-offline-cascade.md)

---

## 1. Dual-Track Deployment Overview

**CHAKADOLA (`ଚକାଡୋଳା`)** supports two 100% container-identical deployment tracks built from the exact same multi-stage `Dockerfile`s:

| Track | Target Audience | Startup Time | Cloud Credentials Needed? | Network Requirement |
| :--- | :--- | :--- | :--- | :--- |
| **Track A: CoERS Judge Reproducible Local Stack (`just demo`)** | IIT Madras CoERS Jury Evaluators (**Rule 03**) & Offline Finale Stage Backup | **`< 90 seconds`** (warm: `< 12s`) | **ZERO** (`cp .env.example .env`) | **Works 100% Offline** after initial build |
| **Track B: Google Cloud Sovereign Mumbai (`asia-south1`)** | Odisha NH-16 Live Pilot (`EMAS-108` / STA / Health & IT Dept) & Live Cloud Hybrid Demo | `~6 minutes` (Terraform + Cloud Run) | Keyless OIDC / `gcloud auth` (`asia-south1`) | Sovereign India VPC + `2G SMS` fallback |

---

## 2. Track A — CoERS Judge 1-Command Reproducible Local Stack (`Rule 03`)

Per **CoERS Road Safety Hackathon 2027 Rule 03** (*"Everything shown in your video must run from your repository"*), every feature shown in our 2-minute demonstration video (`RTSP CADP crash kinematics -> AIS-140 Rust ingestor -> Odia/Tamil/Hindi ATLS voice coach -> TPL + e-RaktKosh survival router -> 90s SHO PM-RAHAT unlock -> BSA Sec 63 PDF -> Euclidean vs. CHAKADOLA Split-Screen Replay`) boots locally in **one command**.

### 2.1 Prerequisites Check
- **Docker Engine `27+` & Docker Compose `v2.30+`** (`>= 6 GB` RAM, `4` vCPUs allocated in Docker Desktop).
-*(Optional)* `just` command runner (`winget install Casey.Just` / `brew install just`). Standard `docker compose` commands are provided below if `just` is not installed.

### 2.2 Step-by-Step 1-Command Launch

```bash
# Step 1: Enter repository root (zero secrets required — DPI_ADAPTER_MODE=sandbox_local is default)
cd chakadola

# Step 2 (Option 1 — With `just`): Boot stack, run migrations, seed 18 Odisha NH-16 hospitals & 6 dashcam clips, verify health
just demo

# Step 2 (Option 2 — Pure Docker Compose without `just`):
docker compose up --build -d
python scripts/wait_for_stack.py
```

### 2.3 Local Service Port Map & Verification

Once `docker compose` reports all containers `Healthy`:

| Local URL | Service / Persona View | Instant Verification Check |
| :--- | :--- | :--- |
| `http://localhost:3000` | **`apps/web` — 9-Route Next.js 15.5 Platform (`/`, `/console`, `/er`, `/sho`, `/audit`, `/vision`, `/bystander`, `/simulator`, `/benchmarks` + `⌘J` Judge Verify)** | Open `http://localhost:3000/simulator?clip=B&run=1` or press `⌘J` / `Ctrl+J` |
| `http://localhost:3001` | **`apps/rakshak-pwa` — Zero-Install Bystander / `Rakshak` Offline 64-WAV Voice & `Rah-Veer` QR PWA (`P-01`)** | Toggle Chrome DevTools → **Network: Offline** → Verify `<18 ms` Odia/Tamil/Hindi WAV ATLS audio + `CHK1|` SMS URI! |
| `http://localhost:8080/health` · `http://localhost:8080/docs` | **`services/agent-orchestrator` (`API-01..API-18` Unified Gateway, `google-adk 2.17.1` + `langgraph 1.3.4` + OpenAPI 3.1 UI)** | `curl -fsS http://localhost:8080/health` returns `"status": "ok"` and all downstream health flags |
| `http://127.0.0.1:8081/health` · `127.0.0.1:9140` | **`crates/chakadola-ingestor` (`AIS-140` HTTP/TCP + `CHK1` SMS + SSE Event Bus, loopback-bound)** | `curl -fsS http://127.0.0.1:8081/health` |
| `http://127.0.0.1:8082/health` | **`crates/chakadola-router` (`M-08` `CoERS TPL` + `e-RaktKosh` Solver + `RFC 6962` Merkle + PDF 1.4 `BSA Sec 63`, loopback-bound)** | `curl -fsS http://127.0.0.1:8082/health` |
| `http://127.0.0.1:8083/health` | **`services/vision-moi` (`YOLO11n` ONNX + `M-02b` 5-Fold OOF + `M-03` `22.6 KB` `1D-TCN` + in-RAM `DPDP` blur, loopback-bound)** | `curl -fsS http://127.0.0.1:8083/health` |

```bash
# Step 3 (Optional): Run all live OpenAPI 3.1 contract assertions against your local stack
just contract
```

### 2.4 Upgrading Track A to Live Cloud Hybrid AI (Optional for Judges with GCP / Sarvam Keys)
By default, `docker-compose.yml` sets `DPI_ADAPTER_MODE=sandbox_local` so judges need zero API keys. To enable live **Vertex AI `Gemini 2.5 Flash` (`asia-south1`)** + **Sarvam AI `Saaras v3` / `Bulbul v2`** + **MeitY `Bhashini`** locally:
```bash
# Edit .env:
DPI_ADAPTER_MODE=hybrid_live_ai
GOOGLE_CLOUD_PROJECT=your-gcp-project
GOOGLE_CLOUD_LOCATION=asia-south1
SARVAM_API_KEY=sk_sarvam_...
BHASHINI_API_KEY=...

# Restart the stack with live hybrid credentials
docker compose up -d orchestrator
```

---

## 3. Track B — Google Cloud Mumbai (`asia-south1`) Production Deployment

### 3.1 Step 1: Bootstrap GCP Project & Enable Sovereign India APIs

```bash
export GCP_PROJECT_ID="chakadola-prod-mum"
export GCP_REGION="asia-south1"

gcloud config set project "${GCP_PROJECT_ID}"
gcloud config set run/region "${GCP_REGION}"

# Enable required sovereign compute, database, WORM storage, KMS, and Vertex AI APIs
gcloud services enable \
  run.googleapis.com \
  sqladmin.googleapis.com \
  firestore.googleapis.com \
  pubsub.googleapis.com \
  storage.googleapis.com \
  aiplatform.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  cloudkms.googleapis.com \
  compute.googleapis.com \
  cloudtrace.googleapis.com \
  monitoring.googleapis.com \
  logging.googleapis.com
```

### 3.2 Step 2: Provision Sovereign Infrastructure via Terraform

```bash
# Create locked Terraform state bucket in Mumbai (asia-south1)
gcloud storage buckets create "gs://chakadola-tfstate-asia-south1" \
  --location=asia-south1 \
  --uniform-bucket-level-access \
  --public-access-prevention

# Initialize and apply sovereign Mumbai + Delhi DR topology
cd infra/terraform-gcp
terraform init
terraform plan -var="project_id=${GCP_PROJECT_ID}" -out=mum-prod.tfplan
terraform apply "mum-prod.tfplan"
```

### 3.3 Step 3: Populate Regional Secrets in GCP Secret Manager (`asia-south1`)

```bash
# Secrets are replicated ONLY inside asia-south1 (zero global secret replication!)
printf "%s" "${SARVAM_API_KEY}" | gcloud secrets create chakadola-sarvam-key \
  --replication-policy="user-managed" --locations="asia-south1" --data-file=-

printf "%s" "${BHASHINI_ULCA_API_KEY}" | gcloud secrets create chakadola-bhashini-key \
  --replication-policy="user-managed" --locations="asia-south1" --data-file=-

# Generate hardware-backed Ed25519 node signing seed for RFC 6962 Merkle & BSA Sec 63 certificates
openssl rand -hex 32 | gcloud secrets create chakadola-ed25519-node-seed \
  --replication-policy="user-managed" --locations="asia-south1" --data-file=-
```

### 3.4 Step 4: Build & Push Multi-Stage OCI Images to Artifact Registry Mumbai

```bash
gcloud auth configure-docker asia-south1-docker.pkg.dev --quiet
export REGISTRY="asia-south1-docker.pkg.dev/${GCP_PROJECT_ID}/chakadola"
export GIT_SHA=$(git rev-parse --short HEAD)

for ITEM in \
  "chakadola-ingestor:crates/chakadola-ingestor/Dockerfile" \
  "chakadola-router:crates/chakadola-router/Dockerfile" \
  "agent-orchestrator:services/agent-orchestrator/Dockerfile" \
  "vision-moi:services/vision-moi/Dockerfile" \
  "web:apps/web/Dockerfile" \
  "rakshak-pwa:apps/rakshak-pwa/Dockerfile"; do
  SVC="${ITEM%%:*}"
  DOCKERFILE="${ITEM#*:}"
  docker buildx build --platform linux/amd64 \
    -f "${DOCKERFILE}" \
    -t "${REGISTRY}/${SVC}:${GIT_SHA}" \
    -t "${REGISTRY}/${SVC}:latest" \
    --push .
done
```

---

## 4. Zero-Downtime Database Migrations (`sqlx-cli` Expand-and-Contract)

PostgreSQL `16` + `PostGIS 3.4` schema migrations live in `db/migrations/0001_chakadola_core.sql` (`E-01..E-14`) paired with deterministic Odisha NH-16 seed `db/seed/0002_seed_odisha_nh16.sql`, following strict **Expand-and-Contract** rules so active Cloud Run revisions never error mid-rollout:

1. **No Destructive Locks on Active Deploy:** Never `DROP COLUMN`, `RENAME COLUMN`, or add an unindexed `NOT NULL` constraint without a `DEFAULT` in the same release as code reading it. Use `CREATE INDEX CONCURRENTLY` on `ais140_packet_logs` and `merkle_audit_leaves`.
2. **Cloud Run Job Execution Inside Sovereign VPC:** Because Cloud SQL has **zero public IP**, migrations execute as an ephemeral one-shot **Cloud Run Job (`chakadola-db-migrate`)** attached to `snet-mum-serverless` *before* new service revisions receive traffic:

```bash
gcloud run jobs execute chakadola-db-migrate \
  --region=asia-south1 \
  --wait
```

3. **Seed Idempotency:** `db/seed/0002_seed_odisha_nh16.sql` uses `INSERT INTO hospital_facilities_tpl ... ON CONFLICT (hfr_id) DO NOTHING` so corridor `ABDM HFR` seeds never overwrite live ER shift heartbeats (`E-05`).

---

## 5. Runtime Feature Flags & Circuit-Breaker Toggles

All runtime flags can be toggled via Cloud Run environment updates (or Firestore `/config/runtime_flags` live watch) in **`< 5 seconds`** without rebuilding containers:

| Feature Flag | Default (`local-judge`) | Default (`gcp-prod-mumbai`) | Emergency / Operational Purpose |
| :--- | :--- | :--- | :--- |
| `DPI_ADAPTER_MODE` | `sandbox_local` | `production_nic` (or `hybrid_live_ai`) | Controls sandbox emulators vs. live Vertex AI / Sarvam / Bhashini (`hybrid_live_ai`) vs. NICSI `eDAR` / NHA `TMS 2.0` (`production_nic`). |
| `FF_ENABLE_TWO_TIER_PITSTOP` | `true` | `true` | Enforces the `"8-Min Airway Stabilize-and-Roll"` intermediate `PM-RAHAT` CHC pit-stop constraint (`R-02`). |
| `FF_ENABLE_ATCS_GREEN_WAVE` | `true` (`simulated`) | `advisory_only` | Controls `API-15` `300m` lookahead municipal `ATCS` traffic-signal preemption (`F-12`, `R-09`). |
| `FF_STRICT_MULTI_ENTROPY_PMRAHAT` | `true` | `true` | Requires $\ge 2$ orthogonal physical proofs before auto-queuing `PM-RAHAT` pre-auth (`R-05` anti-fraud). |
| `FF_SMS_2G_INGEST_ENABLED` | `true` | `true` | Accepts 8-field `CHK1|...|<crc16>` `160-byte` GSM-7 2G SMS crash frames on `API-03` (`F-03`, `R-07`). |
| `DPI_ADAPTER_MODE` | `sandbox_local` | `sandbox_nicsi_nha` | Targets local deterministic DPI emulators vs. official NICSI `eDAR` / NHA `TMS 2.0` / `UHI` sandboxes. |

---

## 6. Progressive Canary Traffic Splitting & Zero-Downtime Rollout

Production deployments to `asia-south1` never cut `100%` of live `108` / `AIS-140` highway traffic onto an untested revision in one jump:

```bash
# 1. Deploy new revision DARK (0% live traffic, min-instances=1 pre-warmed)
gcloud run deploy chakadola-router \
  --image="${REGISTRY}/chakadola-router:${GIT_SHA}" \
  --region=asia-south1 \
  --min-instances=1 \
  --no-traffic \
  --tag="canary-${GIT_SHA}"

# 2. Run pytest OpenAPI 3.1 clinical & cryptographic contract suite against dark tag URL
CANARY_URL=$(gcloud run services describe agent-orchestrator --region=asia-south1 \
  --format="value(status.traffic.filter(tag:canary-${GIT_SHA}).url)")
CHAKADOLA_BASE_URL="${CANARY_URL}" uv run --no-project --with pytest --with httpx --with pyyaml --with jsonschema --with pynacl pytest -q tests/contract

# 3. Shift 10% live highway traffic to canary revision
gcloud run services update-traffic chakadola-router \
  --region=asia-south1 \
  --to-tags="canary-${GIT_SHA}=10"

# 4. After 5 minutes with 0 error-budget burn (p99 < 5.0 ms, 5xx == 0%), promote to 100%
gcloud run services update-traffic chakadola-router \
  --region=asia-south1 \
  --to-tags="canary-${GIT_SHA}=100"
```

If any metric breaches threshold during Step 3, `gcloud run services update-traffic --to-revisions=${PREV_REV}=100` drains the canary instantaneously in **`< 30 seconds`** with zero dropped TCP connections (`SIGTERM` graceful `15s` in-flight drain in `Axum`).
