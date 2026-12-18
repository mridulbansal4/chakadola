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
# Step 1: Enter repository root and initialize zero-secret judge config
cd chakadola
cp .env.example .env

# Step 2 (Option 1 — With `just`): Boot stack, run migrations, seed 18 Odisha HFR hospitals & CADP clips, verify health
just demo

# Step 2 (Option 2 — Pure Docker Compose without `just`):
docker compose -f infra/docker/docker-compose.yml up --build -d --wait
```

### 2.3 Local Service Port Map & Verification

Once `docker compose` reports all containers `Healthy`:

| Local URL | Service / Persona View | Instant Verification Check |
| :--- | :--- | :--- |
| `http://localhost:3000` | **`apps/web` — Unified Golden-Hour Command, ER Trauma Desk (`P-03`), Police `eDAR` Approval (`P-04`) & Split-Screen Judge Replay (`F-13`)** | Open in browser → Click **"Run NH-16 Tangi Replay"** |
| `http://localhost:3001` | **`apps/rakshak-pwa` — Zero-Install Bystander / `Rakshak` Offline Voice & `Rah-Veer` QR PWA (`P-01`)** | Toggle Chrome DevTools → **Network: Offline** → Verify `<18 ms` Odia/Tamil/Hindi Opus ATLS audio still plays! |
| `http://localhost:8080/healthz` | **`crates/chakadola-ingestor` & `chakadola-router` (`API-01..API-18` Gateway)** | `curl -s http://localhost:8080/healthz` returns `{"status":"ok","osrm_nh16":"ready","hfr_count":18}` |
| `http://localhost:8090/docs` | **`services/agent-orchestrator` (`google-adk 2.17.1` + `langgraph 1.3.4` OpenAPI UI)** | Inspect deterministic ATLS & `PM-RAHAT` `S.O. 2489(E)` state machines |
| `http://localhost:9001` | **Local MinIO WORM Evidence Console** (`BSA 2023 Sec 63` PDFs & face-blurred clips) | Inspect immutable Merkle-anchored crash dossiers |

```bash
# Step 3 (Optional): Run all 18 OpenAPI contract assertions against your local stack in <10 seconds
hurl --test --variable base_url=http://localhost:8080 tests/contract/*.hurl
```

### 2.4 Upgrading Track A to Live Cloud Hybrid AI (Optional for Judges with GCP / Sarvam Keys)
By default, `.env.example` sets `CHAKADOLA_CLOUD_AI_MODE=local_deterministic` so judges need zero API keys. To enable live **Vertex AI `Gemini 2.5 Flash` (`asia-south1`)** + **Sarvam AI `Saaras v3` / `Bulbul v2`** + **MeitY `Bhashini`** locally:
```bash
# Edit .env:
CHAKADOLA_CLOUD_AI_MODE=live_hybrid
GOOGLE_CLOUD_PROJECT=your-gcp-project
GOOGLE_CLOUD_LOCATION=asia-south1
SARVAM_API_KEY=sk_sarvam_...
BHASHINI_ULCA_API_KEY=...

# Restart only the AI orchestrator container
docker compose -f infra/docker/docker-compose.yml up -d agent-orchestrator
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

for SVC in chakadola-ingestor chakadola-router agent-orchestrator vision-moi web; do
  docker buildx build --platform linux/amd64 \
    -f "infra/docker/${SVC}.Dockerfile" \
    -t "${REGISTRY}/${SVC}:${GIT_SHA}" \
    -t "${REGISTRY}/${SVC}:latest" \
    --push .
done
```

---

## 4. Zero-Downtime Database Migrations (`sqlx-cli` Expand-and-Contract)

PostgreSQL `16` + `PostGIS 3.4` schema migrations live in `infra/migrations/` (sequentially numbered `0001_enable_postgis.up.sql` .. `0014_green_corridor_leases.up.sql`) and follow strict **Expand-and-Contract** rules so active Cloud Run revisions never error mid-rollout:

1. **No Destructive Locks on Active Deploy:** Never `DROP COLUMN`, `RENAME COLUMN`, or add an unindexed `NOT NULL` constraint without a `DEFAULT` in the same release as code reading it. Use `CREATE INDEX CONCURRENTLY` on `ais140_packet_logs` and `merkle_audit_leaves`.
2. **Cloud Run Job Execution Inside Sovereign VPC:** Because Cloud SQL has **zero public IP**, migrations execute as an ephemeral one-shot **Cloud Run Job (`chakadola-db-migrate`)** attached to `snet-mum-serverless` *before* new service revisions receive traffic:

```bash
gcloud run jobs execute chakadola-db-migrate \
  --region=asia-south1 \
  --wait
```

3. **Seed Idempotency:** `0015_seed_odisha_nh16_hfr.sql` uses `INSERT INTO hospital_facility_tpl ... ON CONFLICT (hfr_id) DO NOTHING` so corridor `ABDM HFR` seeds never overwrite live ER shift heartbeats (`E-05`).

---

## 5. Runtime Feature Flags & Circuit-Breaker Toggles

All runtime flags can be toggled via Cloud Run environment updates (or Firestore `/config/runtime_flags` live watch) in **`< 5 seconds`** without rebuilding containers:

| Feature Flag | Default (`local-judge`) | Default (`gcp-prod-mumbai`) | Emergency / Operational Purpose |
| :--- | :--- | :--- | :--- |
| `CHAKADOLA_CLOUD_AI_MODE` | `local_deterministic` | `live_hybrid` | Switches `Gemini 2.5 Flash` + `Sarvam/Bhashini` between live cloud APIs (with `<900 ms` fallback) and 100% deterministic local mode. |
| `FF_ENABLE_TWO_TIER_PITSTOP` | `true` | `true` | Enforces the `"8-Min Airway Stabilize-and-Roll"` intermediate `PM-RAHAT` CHC pit-stop constraint (`R-02`). |
| `FF_ENABLE_ATCS_GREEN_WAVE` | `true` (`simulated`) | `advisory_only` | Controls `API-15` `300m` lookahead municipal `ATCS` traffic-signal preemption (`F-12`, `R-09`). |
| `FF_STRICT_MULTI_ENTROPY_PMRAHAT` | `true` | `true` | Requires $\ge 2$ orthogonal physical proofs before auto-queuing `PM-RAHAT` pre-auth (`R-05` anti-fraud). |
| `FF_SMS_2G_INGEST_ENABLED` | `true` | `true` | Accepts `CHK1:` `160-byte` GSM-7 2G SMS crash frames on `API-03` (`F-03`, `R-07`). |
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

# 2. Run Hurl deterministic clinical & cryptographic contract check against dark tag URL
CANARY_URL=$(gcloud run services describe chakadola-router --region=asia-south1 \
  --format="value(status.traffic.filter(tag:canary-${GIT_SHA}).url)")
hurl --test --variable base_url="${CANARY_URL}" tests/contract/03_tpl_blood_routing_corridor.hurl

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
