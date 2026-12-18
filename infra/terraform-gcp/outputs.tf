output "service_urls" {
  value = { for k, s in google_cloud_run_v2_service.svc : k => s.uri }
}

output "artifact_registry" {
  value = google_artifact_registry_repository.images.name
}

output "evidence_bucket" {
  value = google_storage_bucket.evidence.name
}

output "cloudsql_connection_name" {
  value = google_sql_database_instance.pg.connection_name
}
