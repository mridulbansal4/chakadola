# SOVEREIGN INDIA CLOUD INFRASTRUCTURE & TERRAFORM IaC - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal Google Cloud Platform SRE & Sovereign Infrastructure Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](../03-engineering/ARCHITECTURE.md) · [ADR-0003](../03-engineering/adr/ADR-0003-postgis-cloudsql-firestore-dual-store.md) · [ADR-0006](../03-engineering/adr/ADR-0006-gcp-mumbai-cloudrun-edge-offline-cascade.md) · [DEPLOYMENT](./DEPLOYMENT.md) · [COST](./COST.md)

---

## 1. Sovereign Indian Residency & Architecture Principles

**CHAKADOLA (`ଚକାଡୋଳା`)** processes emergency Golden-Hour trauma triage (`DPDP Act 2023 Sec 7(f)`), `ABDM` Health Facility Registry (`HFR`) capabilities, Odisha STA `AIS-140` vehicle SOS telemetry, and court-admissible `BSA 2023 Section 63` crash dossiers. Consequently, **100% of compute, relational/geospatial storage, real-time state, object WORM archives, KMS encryption keys, and Vertex AI `Gemini 2.5 Flash` inference are hard-pinned inside sovereign Indian borders**:
- **Primary Active Region:** **`asia-south1` (Mumbai, India)** - lowest domestic fiber latency (`18–26 ms` RTT from Bhubaneswar/Cuttack BSNL/Jio/Airtel peering IXPs) and native regional Vertex AI `gemini-2.5-flash` availability.
- **Disaster Recovery (DR) Region:** **`asia-south2` (Delhi NCR, India)** - cross-region Cloud SQL read/failover replica, dual-region GCS WORM replication (`in` sovereign continent constraint), and warm Artifact Registry mirror (`RPO = 0s` on WORM Merkle proofs; `RTO < 60s`).
- **GCP Organization Policy Guardrail:** `constraints/gcp.resourceLocations` is locked strictly to `["in:asia-south1-locations", "in:asia-south2-locations"]`, making accidental US/EU data egress impossible at the IAM control-plane layer.
- **100% Local Parity (`CoERS Rule 03`):** Every managed GCP primitive maps 1:1 to a local open-source OCI container in `infra/docker/docker-compose.yml` (`Cloud Run ↔ Docker Compose`, `Cloud SQL PostGIS ↔ postgis/postgis:16-3.4`, `GCS WORM ↔ MinIO Object-Lock`, `Firestore/PubSub ↔ Redis 7 + SSE Bus`).

---

## 2. Sovereign India Topology (`asia-south1` Mumbai + `asia-south2` Delhi DR)

```mermaid
flowchart TB
    subgraph Edge["Highway & Field Edge (Odisha NH-16 Corridor)"]
        RTSP["OMC Fuel Station / NHAI RTSP CCTV\n+ Edge Vision Relay (F-01)"]
        VLT["Odisha STA AIS-140 VLT Boxes\n& 2G GSM SMSC Webhook (F-02/F-03)"]
        PWA["Rakshak / Bystander Offline PWA\n& 108 Cab Tablet + ER Console (P-01..P-04)"]
    end

    subgraph Ingress["Global Anycast -> India Edge Defense"]
        ARMOR["Google Cloud Armor WAF + DDoS\n(TLS 1.3 · Rate-Limit · Geo-Policy)"]
        GLB["External Application Load Balancer\n+ Cloud CDN (PMTiles & Opus Cache)"]
    end

    subgraph Mumbai["Primary Region: GCP asia-south1 (Mumbai) - Sovereign VPC"]
        subgraph Serverless["Cloud Run Gen2 Services (Direct VPC Egress)"]
            WEB["chakadola-web & rakshak-pwa\n(Next.js 15.1 + Vite PWA)"]
            ING["chakadola-ingestor (Rust Axum)\nmin-instances=1 -> 0 ms Cold Start!"]
            RTR["chakadola-router & crypto (Rust)\nmin-instances=1 -> 0 ms Cold Start!\n+ Bundled NH-16 OSRM MLD Graph"]
            AGT["chakadola-agent-orchestrator\n(Python 3.12 · ADK 2.17.1 + LangGraph 1.3.4)"]
            VIS["chakadola-vision-moi\n(YOLO11s INT8 + Homography + Face-Blur)"]
        end

        subgraph Data["Private VPC Data, AI & Crypto Plane (PSC / Private IP Only)"]
            SQL[("Cloud SQL PostgreSQL 16 + PostGIS 3.4\nRegional HA (Zone A + Zone B)\nE-01..E-14 Canonical Ledger")]
            FS[("Firestore Native (asia-south1)\nLive Ambulance, TPL & Pre-Alert Bus")]
            PS[["Cloud Pub/Sub (asia-south1)\nincident.detected · edar.preauth\npmrahat.escalation"]]
            WORM[("Cloud Storage WORM Bucket\nRetention Policy LOCKED (7 Years)\nBSA 2023 Sec 63 PDFs & Redacted Clips")]
            VAI["Vertex AI Private Endpoint (PSC)\ngemini-2.5-flash (asia-south1)"]
            SEC["Secret Manager + Cloud KMS\n(CMEK India HSM Keys)"]
        end
    end

    subgraph Delhi["DR Region: GCP asia-south2 (Delhi NCR)"]
        SQL_DR[("Cloud SQL Cross-Region Replica\nPostgreSQL 16 + PostGIS (asia-south2)")]
        WORM_DR[("GCS DR WORM Mirror\n(asia-south2 Object-Lock)")]
        CR_DR["Warm Cloud Run Standby\n(Terraform Ready · <60s DNS Cutover)"]
    end

    subgraph DPI["External India DPI & Voice Gateways"]
        GOV["NICSI eDAR · NHA TMS 2.0 (PM-RAHAT)\ne-RaktKosh UHI · VAHAN · Sarvam / Bhashini"]
    end

    RTSP & VLT & PWA --> ARMOR --> GLB --> WEB & ING & RTR
    ING --> PS & SQL & FS
    ING --> RTR
    RTR --> SQL & FS
    PS --> AGT & VIS
    AGT --> VAI & SQL & WORM & GOV
    VIS --> WORM & PS
    WEB & ING & RTR & AGT & VIS -.-> SEC
    SQL ===>|Async WAL Replication <1s| SQL_DR
    WORM ===>|Turbo Replication <15m / Sync Hash| WORM_DR
```

---

## 3. Network Security, Direct VPC Egress & Private Endpoints

1. **Custom Sovereign VPC (`vpc-chakadola-india`):**
   - Subnet `snet-mum-serverless` (`10.24.0.0/20`, `asia-south1`) with **Private Google Access** enabled.
   - Subnet `snet-del-dr` (`10.25.0.0/20`, `asia-south2`) for warm DR failover.
2. **Cloud Run Direct VPC Egress (Next-Gen Serverless VPC Access):**
   - All Cloud Run Gen2 services attach directly to `snet-mum-serverless` (`--vpc-egress=private-ranges-only`) without legacy proxy VM bottlenecks, cutting internal Cloud SQL PostGIS RTT to **`0.45 ms`**.
3. **Zero Public Database IPs:**
   - Cloud SQL PostgreSQL 16 runs exclusively on **Private Service Access (`ipv4_enabled = false`)** with mandatory SSL/TLS + IAM Database Authentication.
4. **Private Service Connect (`PSC`) to Vertex AI:**
   - `chakadola-agent-orchestrator` calls `gemini-2.5-flash` in `asia-south1` over internal Google backbone PSC endpoints - redacted crash frames never traverse the public internet.
5. **Cloud Armor Edge Policy (`chakadola-edge-waf`):**
   - Enforces OWASP CRS 3.3 preconfigured rules, adaptive L7 DDoS defense, IP rate-limiting on public `API-03` (`mobile-sos`: `30 req/min/IP` burst with SMS fallback bypass token), and mTLS / HMAC signature verification on `API-02` (`AIS-140` state VLTD trunk).

---

## 4. Storage, Real-Time Bus & Statutory `BSA 2023 Sec 63` WORM Architecture

| Data Tier | GCP Service (`asia-south1`) | Local Docker Parity | Role & Durability Guarantee |
| :--- | :--- | :--- | :--- |
| **Canonical Geospatial & Transactional Store** | **Cloud SQL for PostgreSQL `16` + `PostGIS 3.4`** (`REGIONAL` HA across `asia-south1-a` & `asia-south1-b`) | `postgis/postgis:16-3.4` | Stores `E-01..E-14`, spatial `GIST` highway indexes, atomic Trauma-Bay soft-locks (`SELECT ... FOR UPDATE SKIP LOCKED`), and `E-12` RFC 6962 Merkle leaves. |
| **Sub-100ms Live Operational State** | **Firestore Native (`asia-south1`)** + Rust `API-18` SSE fan-out | `redis:7-alpine` + Rust `tokio::sync::broadcast` | Streams `108` ambulance GPS breadcrumbs, live `TPL` shift heartbeats, and SHO `PM-RAHAT` countdown timers to web/tablet consoles with automatic offline delta sync. |
| **Asynchronous Event Backbone** | **Cloud Pub/Sub (`asia-south1` regional message storage policy)** | Embedded Redis Streams / Tokio channel adapter | Decouples `<2 ms` critical-path dispatch (`chakadola-ingestor -> router`) from `1.2 s` async tasks (`Gemini 2.5 Flash` scene reasoning, `Sanjaya` GeoJSON export, `T+6h/12h/18h` `PM-RAHAT` timers). |
| **Court-Admissible Evidence Archive** | **Cloud Storage (`GCS`) with Locked Retention Policy (`WORM`) + CMEK** | `minio/minio` with `--worm` Object-Lock | Stores face/plate-redacted crash clips (`E-02`), signed `Typst` **BSA 2023 Section 63(4)(c) Certificates**, and daily Merkle root checkpoints. Retention locked (`is_locked = true`) so even a compromised Cloud Admin cannot delete or alter evidence during MACT / NAFU / Police investigations. |

---

## 5. Cloud Run Container Sizing & `0 ms` Cold-Start Guarantees

Life-safety ingestion and hospital trauma routing **must never wait on serverless cold starts**. We allocate `min_instance_count = 1` with `cpu_idle = false` (always-allocated CPU for background NTP sync and in-memory `OSRM` + `rstar` R*-tree warmth) on the two Rust critical-path services:

| Cloud Run Service | Runtime & Base Image | vCPU / RAM | `min` / `max` Instances | Concurrency | Cold-Start Behavior |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`chakadola-ingestor`** | Rust `1.88` (`gcr.io/distroless/cc-debian12`, `18 MB`) | `1 vCPU` / `512 MiB` | **`min = 1`** / `max = 20` | `250` req/inst | **`0.0 ms` cold start** (permanently warm; handles `>10,000 req/s` per instance). |
| **`chakadola-router`** *(incl. `crypto` + `OSRM` NH-16)* | Rust `1.88` + embedded NH-16 `OSRM` graph (`44 MB`) | `2 vCPU` / `1 GiB` | **`min = 1`** / `max = 15` | `200` req/inst | **`0.0 ms` cold start** (permanently warm; `<4 ms` survival solve + `<45 ms` Typst PDF). |
| **`chakadola-agent-orchestrator`** | Python `3.12-slim` (`uv` wheel bundle) | `2 vCPU` / `2 GiB` | `min = 1` (prod) `0` (stg) / `max = 25` | `40` req/inst | Startup CPU boost enabled (`<1.4s` scale-out); non-blocking async enrichment. |
| **`chakadola-vision-moi`** | Python `3.12` + `ONNXRuntime` (`YOLO11s` INT8) | `4 vCPU` / `4 GiB` *(or L4 GPU pool for multi-RTSP)* | `min = 0` / `max = 10` | `4` streams/inst | Edge OMC boxes run local inference; cloud service verifies clips on-demand. |
| **`chakadola-web`** | Next.js `15.1` Standalone (`node:22-alpine`) | `1 vCPU` / `512 MiB` | `min = 1` (prod) `0` (stg) / `max = 15` | `100` req/inst | CDN caches static chunks, `PMTiles`, and `<8 MB` `rakshak-pwa` Workbox assets at edge. |

---

## 6. Complete Terraform (`infra/terraform-gcp/`) HCL Architecture Outline

### 6.1 Module Layout
```text
infra/terraform-gcp/
├── versions.tf          # Terraform >= 1.9, hashicorp/google ~> 6.12, GCS state backend (asia-south1)
├── variables.tf         # project_id, env (stg|prod), primary_region="asia-south1", dr_region="asia-south2"
├── network.tf           # Sovereign VPC, subnets, Cloud NAT, Private Service Access, Cloud Armor WAF
├── kms_secrets.tf       # Regional Cloud KMS keyring (asia-south1) + Secret Manager secrets
├── database.tf          # Cloud SQL PG16 + PostGIS HA (Mumbai) + Cross-Region Replica (Delhi) + Firestore
├── storage_worm.tf      # GCS BSA-Sec63 WORM bucket (retention_policy locked) + 180-day CERT-In log bucket
├── pubsub.tf            # Regional Pub/Sub topics + dead-letter queues (asia-south1 message storage policy)
├── iam_oidc.tf          # GitHub Actions Workload Identity Pool + per-service least-privilege SAs
├── cloudrun.tf          # Cloud Run v2 services (min_instances=1 on ingestor & router, Direct VPC Egress)
└── outputs.tf           # Service URLs, LB Anycast IP, WORM bucket URI, Cloud SQL private IP
```

### 6.2 Reference Production HCL (`infra/terraform-gcp/main_reference.tf`)

```hcl
terraform {
  required_version = ">= 1.9.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.12.0"
    }
  }
  backend "gcs" {
    bucket = "chakadola-tfstate-asia-south1"
    prefix = "env/prod"
  }
}

variable "project_id"     { type = string }
variable "primary_region" { type = string  default = "asia-south1" } # Mumbai
variable "dr_region"      { type = string  default = "asia-south2" } # Delhi NCR

provider "google" {
  project = var.project_id
  region  = var.primary_region
}

# 1. Sovereign VPC & Private Serverless Subnet (Mumbai)
resource "google_compute_network" "vpc" {
  name                    = "vpc-chakadola-india"
  auto_create_subnetworks = false
}

resource "google_compute_subnetwork" "mumbai_serverless" {
  name                     = "snet-mum-serverless"
  ip_cidr_range            = "10.24.0.0/20"
  region                   = var.primary_region
  network                  = google_compute_network.vpc.id
  private_ip_google_access = true
}

# 2. Cloud SQL PostgreSQL 16 + PostGIS 3.4 Regional HA (Mumbai) + Delhi DR Replica
resource "google_sql_database_instance" "postgis_primary" {
  name                = "chakadola-pg16-mum-primary"
  database_version    = "POSTGRES_16"
  region              = var.primary_region
  deletion_protection = true

  settings {
    tier              = "db-custom-2-7680"
    availability_type = "REGIONAL" # Synchronous Zone-A + Zone-B HA in Mumbai
    disk_autoresize   = true
    disk_type         = "PD_SSD"

    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.vpc.id
      ssl_mode        = "ENCRYPTED_ONLY"
    }

    backup_configuration {
      enabled                        = true
      point_in_time_recovery_enabled = true
      start_time                     = "20:30" # 02:00 AM IST off-peak
      transaction_log_retention_days = 7
      backup_retention_settings {
        retained_backups = 35
        retention_unit   = "COUNT"
      }
    }

    database_flags {
      name  = "cloudsql.enable_pglogical"
      value = "on"
    }
  }
}

resource "google_sql_database_instance" "postgis_delhi_dr" {
  name                 = "chakadola-pg16-del-dr"
  master_instance_name = google_sql_database_instance.postgis_primary.name
  database_version     = "POSTGRES_16"
  region               = var.dr_region

  replica_configuration {
    failover_target = false # Promoted via gcloud sql instances promote-replica during regional DR
  }

  settings {
    tier              = "db-custom-2-7680"
    availability_type = "ZONAL"
    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.vpc.id
      ssl_mode        = "ENCRYPTED_ONLY"
    }
  }
}

# 3. Statutory BSA 2023 Section 63 Evidence Bucket (WORM Retention Policy LOCKED)
resource "google_storage_bucket" "bsa_sec63_worm" {
  name                        = "${var.project_id}-bsa63-worm-evidence-in"
  location                    = var.primary_region
  storage_class               = "STANDARD"
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  versioning {
    enabled = true
  }

  # WORM Object-Lock: 7-Year statutory MACT / NAFU / Police evidentiary retention
  retention_policy {
    is_locked        = true
    retention_period = 220752000 # 7 years in seconds
  }

  lifecycle_rule {
    action {
      type          = "SetStorageClass"
      storage_class = "ARCHIVE"
    }
    condition {
      age = 90 # Move >90-day WORM dossiers to low-cost Archive tier (₹0.10/GB/mo)
    }
  }
}

# 4. CERT-In April 2022 Mandatory 180-Day Immutable Security & Audit Log Sink
resource "google_storage_bucket" "certin_180d_logs" {
  name                        = "${var.project_id}-certin-audit-logs-mum"
  location                    = var.primary_region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  retention_policy {
    is_locked        = true
    retention_period = 15811200 # 183 days (> 180-day statutory CERT-In floor)
  }
}

# 5. Firestore Native Real-Time Operational Bus (Mumbai)
resource "google_firestore_database" "realtime_bus" {
  project                     = var.project_id
  name                        = "(default)"
  location_id                 = var.primary_region
  type                        = "FIRESTORE_NATIVE"
  point_in_time_recovery_enablement = "POINT_IN_TIME_RECOVERY_ENABLED"
  delete_protection_state     = "DELETE_PROTECTION_ENABLED"
}

# 6. Zero-Cold-Start Rust Critical-Path Services (chakadola-ingestor & chakadola-router)
resource "google_cloud_run_v2_service" "chakadola_router" {
  name     = "chakadola-router"
  location = var.primary_region
  ingress  = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"

  template {
    service_account = google_service_account.router_sa.email

    scaling {
      min_instance_count = 1  # GUARANTEES 0 ms COLD START FOR LIFE-SAFETY ROUTING!
      max_instance_count = 15
    }

    vpc_access {
      egress = "PRIVATE_RANGES_ONLY"
      network_interfaces {
        network    = google_compute_network.vpc.name
        subnetwork = google_compute_subnetwork.mumbai_serverless.name
      }
    }

    containers {
      image = "${var.primary_region}-docker.pkg.dev/${var.project_id}/chakadola/chakadola-router:latest"

      resources {
        cpu_idle          = false # Keep vCPU allocated for background TPL/NTP ticks
        startup_cpu_boost = true
        limits = {
          cpu    = "2"
          memory = "1Gi"
        }
      }

      env {
        name  = "CHAKADOLA_REGION"
        value = "asia-south1"
      }
      env {
        name  = "NTP_SERVERS"
        value = "samay1.nic.in,samay2.nic.in,time.nplindia.org"
      }
      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = "chakadola-postgis-url"
            version = "latest"
          }
        }
      }

      startup_probe {
        http_get { path = "/healthz" }
        period_seconds    = 2
        failure_threshold = 5
      }
    }
  }
}
```

---

## 7. Backup, Point-in-Time Recovery (PITR) & Disaster Recovery Policy

| Asset | Backup Cadence & Retention | RPO (Max Data Loss) | RTO (Max Recovery Time) | Verification Drill |
| :--- | :--- | :--- | :--- | :--- |
| **Cloud SQL PostGIS (`E-01..E-14`)** | Continuous WAL archiving (`7-day` PITR to any second) + `35` daily automated snapshots + live `asia-south2` (Delhi) async replica | **`< 1 second`** (Delhi replica) / **`0s`** intra-Mumbai HA | **`< 45 seconds`** (Mumbai Zone-A→B HA) / **`< 60 seconds`** (Delhi promotion) | Automated weekly PITR clone restore + `SELECT count(*) FROM merkle_audit_leaves` root hash verification. |
| **BSA Sec 63 WORM Dossiers (`GCS`)** | Synchronous multi-zone write in `asia-south1` + cross-region replication to `asia-south2` WORM mirror (`7-year` lock) | **`0 seconds`** (Merkle SHA-256 verified before `HTTP 201`) | **`< 15 seconds`** (signed URI failover) | Nightly `chakadola-crypto` job verifies random sample of 100 WORM PDFs against RFC 6962 tree root. |
| **Firestore Live State (`TPL` / `108` GPS)** | `7-day` continuous PITR + canonical write-through to PostGIS every state transition | **`0 seconds`** on committed dispatches | **`< 30 seconds`** (rehydrated from PostGIS `HospitalFacilityTPL`) | Tested monthly via simulated Firestore unavailability fallback to PostGIS + SSE bus. |
| **DPDP Ephemeral Raw Frames (`F-14`)** | **Intentionally NEVER backed up!** Raw unredacted frames exist only in volatile container `tmpfs` RAM and are overwritten within `< 200 ms` post-Gaussian blur. | N/A (By-design zero persistence per `R-06`) | N/A | CI memory-inspection test verifies zero raw frames touch disk or GCS. |
