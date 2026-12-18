//! Best-effort event emission to the ingestor bus (`POST {INGESTOR_URL}/internal/events`).

use std::time::Duration;
use uuid::Uuid;

#[derive(Debug, Clone)]
pub struct Emitter {
    client: Option<reqwest::Client>,
    url: Option<String>,
}

impl Emitter {
    #[must_use]
    pub fn new(ingestor_url: Option<String>) -> Self {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_millis(800))
            .connect_timeout(Duration::from_millis(300))
            .build()
            .ok();
        Self {
            client,
            url: ingestor_url.map(|u| format!("{}/internal/events", u.trim_end_matches('/'))),
        }
    }

    /// Fire-and-forget; never blocks the caller.
    pub fn emit(&self, event_type: &str, incident_id: Option<Uuid>, payload: serde_json::Value) {
        let (Some(client), Some(url)) = (self.client.clone(), self.url.clone()) else {
            return;
        };
        let body =
            serde_json::json!({"type": event_type, "incident_id": incident_id, "payload": payload});
        tokio::spawn(async move {
            if let Err(e) = client.post(&url).json(&body).send().await {
                tracing::debug!(%url, error = %e, "ingestor event bus unreachable (best-effort)");
            }
        });
    }
}
