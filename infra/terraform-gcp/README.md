# infra/terraform-gcp

Cloud parity stack for `asia-south1` (Mumbai): Cloud Run (6 services), Cloud SQL PostgreSQL 16,
Firestore Native, GCS WORM evidence bucket (7-year retention, lock manually), Secret Manager, Artifact Registry.

```
terraform init
terraform plan -var project_id=<your-project>
```

NOT applied by the build agent: deploying needs the team's GCP credentials and billing (TASK-40).
Push images first: `docker build -f <svc>/Dockerfile . -t asia-south1-docker.pkg.dev/<project>/chakadola/<svc>`.
