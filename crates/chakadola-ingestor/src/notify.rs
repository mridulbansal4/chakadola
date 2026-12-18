//! Best-effort orchestrator notification (`POST {ORCHESTRATOR_URL}/internal/incidents/upsert`).
//! Fire-and-forget on a spawned task with a short timeout; never blocks or fails the request.

use std::time::Duration;

#[derive(Debug, Clone)]
pub struct Notifier {
    client: Option<reqwest::Client>,
    upsert_url: Option<String>,
}

impl Notifier {
    /// `base_url = None` disables notifications (tests).
    #[must_use]
    pub fn new(base_url: Option<String>) -> Self {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_millis(800))
            .connect_timeout(Duration::from_millis(300))
            .build()
            .ok();
        let upsert_url =
            base_url.map(|b| format!("{}/internal/incidents/upsert", b.trim_end_matches('/')));
        Self { client, upsert_url }
    }

    #[must_use]
    pub fn disabled() -> Self {
        Self {
            client: None,
            upsert_url: None,
        }
    }

    pub fn upsert_incident(&self, body: serde_json::Value) {
        let (Some(client), Some(url)) = (self.client.clone(), self.upsert_url.clone()) else {
            return;
        };
        tokio::spawn(async move {
            match client.post(&url).json(&body).send().await {
                Ok(r) if r.status().is_success() => tracing::debug!(%url, "orchestrator upsert ok"),
                Ok(r) => tracing::warn!(%url, status = %r.status(), "orchestrator upsert rejected"),
                Err(e) => {
                    tracing::debug!(%url, error = %e, "orchestrator unreachable (best-effort)")
                }
            }
        });
    }
}
