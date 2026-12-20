terraform {
  required_version = ">= 1.6"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

locals {
  registry = "${var.region}-docker.pkg.dev/${var.project_id}/chakadola"
  services = {
    orchestrator = { image = "orchestrator", port = 8080, public = true }
    ingestor     = { image = "ingestor", port = 8081, public = false }
    router       = { image = "router", port = 8082, public = false }
    vision       = { image = "vision", port = 8083, public = false }
    web          = { image = "web", port = 3000, public = true }
    rakshak-pwa  = { image = "rakshak-pwa", port = 3001, public = true }
  }
  apis = ["run.googleapis.com", "sqladmin.googleapis.com", "firestore.googleapis.com", "secretmanager.googleapis.com",
  "artifactregistry.googleapis.com", "aiplatform.googleapis.com", "pubsub.googleapis.com", "storage.googleapis.com"]
}

resource "google_project_service" "apis" {
  for_each           = toset(local.apis)
  service            = each.value
  disable_on_destroy = false
}

resource "google_artifact_registry_repository" "images" {
  location      = var.region
  repository_id = "chakadola"
  format        = "DOCKER"
  depends_on    = [google_project_service.apis]
}

resource "google_service_account" "runtime" {
  account_id   = "chakadola-runtime"
  display_name = "CHAKADOLA Cloud Run runtime"
}

resource "google_project_iam_member" "runtime_roles" {
  for_each = toset(["roles/cloudsql.client", "roles/datastore.user", "roles/aiplatform.user",
  "roles/secretmanager.secretAccessor", "roles/pubsub.publisher", "roles/storage.objectCreator"])
  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.runtime.email}"
}

# --- Cloud SQL PostgreSQL 16 (+ PostGIS extension created by migration) ---
resource "google_sql_database_instance" "pg" {
  name             = "chakadola-pg-mumbai"
  database_version = "POSTGRES_16"
  region           = var.region
  settings {
    tier              = var.db_tier
    availability_type = "REGIONAL"
    backup_configuration {
      enabled                        = true
      point_in_time_recovery_enabled = true
    }
    ip_configuration {
      ipv4_enabled = false
      ssl_mode     = "ENCRYPTED_ONLY"
    }
  }
  deletion_protection = true
  depends_on          = [google_project_service.apis]
}

resource "google_sql_database" "db" {
  name     = "chakadola_postgis"
  instance = google_sql_database_instance.pg.name
}

# --- Firestore live-state mirror ---
resource "google_firestore_database" "live" {
  name        = "(default)"
  location_id = var.region
  type        = "FIRESTORE_NATIVE"
  depends_on  = [google_project_service.apis]
}

# --- GCS WORM evidence bucket (retention policy, locked separately after review) ---
resource "google_storage_bucket" "evidence" {
  name                        = "${var.project_id}-chakadola-bsa63-worm"
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"
  versioning { enabled = true }
  retention_policy {
    retention_period = var.evidence_retention_days * 86400
    is_locked        = false # lock manually once legal sign-off is obtained (irreversible)
  }
}

# --- Secret Manager (values added out-of-band, never in Terraform state) ---
resource "google_secret_manager_secret" "secrets" {
  for_each  = toset(["node-ed25519-seed", "edge-hmac-secret", "sarvam-api-key", "bhashini-api-key", "database-url"])
  secret_id = "chakadola-${each.value}"
  replication {
    user_managed {
      replicas { location = var.region }
    }
  }
  depends_on = [google_project_service.apis]
}

# --- Cloud Run services ---
resource "google_cloud_run_v2_service" "svc" {
  for_each = local.services
  name     = "chakadola-${each.key}"
  location = var.region
  ingress  = each.value.public ? "INGRESS_TRAFFIC_ALL" : "INGRESS_TRAFFIC_INTERNAL_ONLY"
  template {
    service_account = google_service_account.runtime.email
    scaling {
      min_instance_count = each.key == "orchestrator" || each.key == "ingestor" ? 1 : 0
      max_instance_count = 20
    }
    containers {
      image = "${local.registry}/${each.value.image}:${var.image_tag}"
      ports { container_port = each.value.port }
      env {
        name  = "DPI_ADAPTER_MODE"
        value = var.dpi_adapter_mode
      }
      env {
        name  = "GCP_REGION"
        value = var.region
      }
      env {
        name  = "GOOGLE_GENAI_USE_VERTEXAI"
        value = "true"
      }
      dynamic "env" {
        for_each = each.key == "router" ? [1] : []
        content {
          name = "CHAKADOLA_NODE_ED25519_SEED_HEX"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.secrets["node-ed25519-seed"].secret_id
              version = "latest"
            }
          }
        }
      }
      dynamic "env" {
        for_each = each.key == "orchestrator" ? [1] : []
        content {
          name = "DATABASE_URL"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.secrets["database-url"].secret_id
              version = "latest"
            }
          }
        }
      }
      dynamic "volume_mounts" {
        for_each = each.key == "orchestrator" ? [1] : []
        content {
          name       = "cloudsql"
          mount_path = "/cloudsql"
        }
      }
    }
    dynamic "volumes" {
      for_each = each.key == "orchestrator" ? [1] : []
      content {
        name = "cloudsql"
        cloud_sql_instance { instances = [google_sql_database_instance.pg.connection_name] }
      }
    }
  }
  depends_on = [google_project_iam_member.runtime_roles]
}

resource "google_cloud_run_v2_service_iam_member" "public" {
  for_each = { for k, v in local.services : k => v if v.public }
  name     = google_cloud_run_v2_service.svc[each.key].name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}
