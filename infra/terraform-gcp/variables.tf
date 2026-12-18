variable "project_id" {
  type        = string
  description = "GCP project id (data residency: India only)"
}

variable "region" {
  type    = string
  default = "asia-south1" # Mumbai
}

variable "image_tag" {
  type    = string
  default = "latest"
}

variable "dpi_adapter_mode" {
  type    = string
  default = "hybrid_live_ai"
  validation {
    condition     = contains(["sandbox_local", "hybrid_live_ai", "production_nic"], var.dpi_adapter_mode)
    error_message = "dpi_adapter_mode must be sandbox_local, hybrid_live_ai or production_nic."
  }
}

variable "evidence_retention_days" {
  type    = number
  default = 2555 # 7 years (MACT / BSA Sec 63 evidentiary retention)
}

variable "db_tier" {
  type    = string
  default = "db-custom-2-7680"
}
