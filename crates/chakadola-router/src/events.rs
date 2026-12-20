//! Best-effort event emission to the ingestor bus (`POST {INGESTOR_URL}/internal/events`).

use std::sync::Arc;
use std::time::Duration;
use tokio::sync::Semaphore;
use uuid::Uuid;

const MAX_INFLIGHT_EVENTS: usize = 64;

#[derive(Debug, Clone)]
pub struct Emitter {
    client: Option<reqwest::Client>,
    url: Option<String>,
    internal_token: Option<String>,
    inflight: Arc<Semaphore>,
}

impl Emitter {
    #[must_use]
    pub fn new(ingestor_url: Option<String>) -> Self {
        Self::with_token(ingestor_url, None)
    }

    #[must_use]
    pub fn with_token(ingestor_url: Option<String>, internal_token: Option<String>) -> Self {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_millis(800))
            .connect_timeout(Duration::from_millis(300))
            .build()
            .ok();
        Self {
            client,
            url: ingestor_url.map(|u| format!("{}/internal/events", u.trim_end_matches('/'))),
            internal_token,
            inflight: Arc::new(Semaphore::new(MAX_INFLIGHT_EVENTS)),
        }
    }

    /// Fire-and-forget; never blocks the caller.
    pub fn emit(&self, event_type: &str, incident_id: Option<Uuid>, payload: serde_json::Value) {
        let (Some(client), Some(url)) = (self.client.clone(), self.url.clone()) else {
            return;
        };
        let Ok(permit) = Arc::clone(&self.inflight).try_acquire_owned() else {
            tracing::warn!("ingestor event bus backpressure cap reached; dropping emit");
            return;
        };
        let tok = self.internal_token.clone();
        let body =
            serde_json::json!({"type": event_type, "incident_id": incident_id, "payload": payload});
        tokio::spawn(async move {
            let _permit = permit;
            let mut req = client.post(&url).json(&body);
            if let Some(ref t) = tok {
                req = req.header("x-internal-token", t);
            }
            if let Err(e) = req.send().await {
                tracing::debug!(%url, error = %e, "ingestor event bus unreachable (best-effort)");
            }
        });
    }
}
