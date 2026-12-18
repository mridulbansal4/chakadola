# ADR-0006: GCP `asia-south1` (Mumbai) Sovereign Cloud Run + 1-Command Offline Docker Parity & 2G-SMS/BLE Dead-Zone Cascade
> Project: **CHAKADOLA** · Owner: Principal Cloud Infrastructure & Edge Reliability Architect · Status: Accepted v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../../MAP.md) · [PROJECT_BRIEF](../../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [INFRASTRUCTURE](../../05-ops/INFRASTRUCTURE.md) · [DEPLOYMENT](../../05-ops/DEPLOYMENT.md) · [ADR-0003](./ADR-0003-postgis-cloudsql-firestore-dual-store.md)

---

## Status & Metadata
- **ADR ID:** `ADR-0006`
- **Status:** `Accepted`
- **Date:** `2026-12-18`
- **Deciders:** Cloud/DevOps Lead, Principal Systems Architect
- **Mapped IDs:** `F-03`, `F-13`, `F-14`, `F-16`, `R-06`, `R-07`, `R-10`

---

## Context and Problem Statement
CHAKADOLA faces three deployment realities:
1. **Indian Sovereign Data Residency (`R-06`):** Emergency medical triage (`DPDP Act 2023`), `ABDM` facility data, and police `eDAR` crash evidence (`CERT-In` 180-day logs) must never leave Indian jurisdiction.
2. **Rural Highway Connectivity Blackouts (`R-07`):** Nighttime crashes along forested/ghat stretches of Odisha (e.g., NH-16 Tangi–Balugaon or NH-55 Angul–Sambalpur) occur where 4G LTE drops to 2G GSM or zero bars.
3. **CoERS Hackathon Rule 03 Judge Reproducibility (`R-10`):** *"Everything shown in your video must run from your repository."* CoERS evaluators cloning `chakadola_repo.zip` must be able to run the full system in 1 command without needing private GCP service-account keys or live highway CCTV feeds.

## Decision Drivers
- 100% Indian data residency (`asia-south1` Mumbai) for compute, DB, object storage, and Vertex AI Gemini inference.
- Scale-to-zero / low-idle-cost container footprint for state pilot sustainability (`<₹18,500/month` corridor baseline).
- Zero-key 1-command local judge startup (`just demo` / `docker compose up`).
- Graceful 3-step edge degradation (`HTTPS/WSS -> 160-byte 2G GSM SMS -> BLE/865MHz LoRa relay`).

## Considered Options
1. **Managed Kubernetes (`GKE Autopilot`) Only:** Powerful for 100-microservice enterprises, but control-plane cost and local `kind`/`k3s` judge setup complexity violate 1-command hackathon reproducibility (`R-10`).
2. **US-Hosted Serverless PaaS (`Vercel US + Supabase US`):** Fast setup, but cross-border health/police telemetry violates Indian government procurement and `NHA`/`NIC` residency rules.
3. **Google Cloud Run Gen2 in `asia-south1` (Mumbai) + 1:1 OCI Container Parity with Local `docker compose` (`PostGIS + OSRM + MinIO + Emulator`) + Edge `HTTPS -> 2G SMS -> BLE/LoRa` Cascade.**

## Decision Outcome
Chosen option: **Option 3 (GCP `asia-south1` Mumbai Cloud Run + 1:1 Local `docker compose` Parity + Edge 2G/BLE Cascade)**.

1. **Sovereign Mumbai Cloud Plane (`asia-south1`):** All 6 containers (`web`, `rakshak-pwa`, `agent-orchestrator`, `chakadola-ingestor`, `chakadola-router/crypto`, `vision-moi`), Cloud SQL PostGIS, Firestore, Pub/Sub, GCS WORM Object-Lock bucket, and Vertex AI `Gemini 2.5 Flash` are pinned to `asia-south1` via Terraform (`infra/terraform-gcp/`).
2. **1-Command Judge Reproducibility (`CoERS Rule 03`):** The exact same `Dockerfile` images run locally via `just demo` (`docker compose -f infra/docker/docker-compose.yml up --build`), bundling Odisha NH-16 `OSRM` routing tiles, 18 real `ABDM HFR` hospitals, `CADP` crash clips, and `DPI_ADAPTER_MODE=sandbox_local` defaults.
3. **Dead-Zone Transport Cascade (`F-03`, `F-16`):** When `HTTPS` RTT exceeds `2.5 s`, `apps/rakshak-pwa` encodes crash telemetry into a `142-byte` CRC16-protected `GSM 2G SMS` URI (`$CHKD,1,...`), and in total cellular blackouts broadcasts BLE advertisements / optional `₹690` `Kavach-Tag` `865 MHz` Indian ISM-band LoRa frames for store-carry-forward relay by passing `AIS-140` commercial trucks.

### Consequences
- **Good:** Ready for Odisha Electronics & IT / Health Department pilot procurement on Day 1 while remaining 100% runnable offline on any CoERS judge's laptop in `<90 seconds`.
- **Bad / Trade-offs:** Maintaining env-driven storage/queue abstractions (`GCS vs MinIO`, `Pub/Sub vs local broker`) — isolated behind clean repository traits (`BlobStore`, `EventBus`) tested in CI on every push.

## Verification & Compliance Check
- CI workflow runs `docker compose up -d --wait` on a clean network-isolated runner (with external internet blocked after build) and passes the full `hurl` (`API-01..API-18`) + `Playwright` Golden-Hour E2E suite.
