//! Best-effort orchestrator notification (`POST {ORCHESTRATOR_URL}/internal/incidents/upsert`).
//! Fire-and-forget on a spawned task with a short timeout; never blocks or fails the request.

use std::sync::Arc;
use std::time::Duration;
use tokio::sync::Semaphore;

const MAX_INFLIGHT_NOTIFICATIONS: usize = 64;

#[derive(Debug, Clone)]
pub struct Notifier {
    client: Option<reqwest::Client>,
    upsert_url: Option<String>,
    internal_token: Option<String>,
    inflight: Arc<Semaphore>,
}

impl Notifier {
    /// `base_url = None` disables notifications (tests).
    #[must_use]
    pub fn new(base_url: Option<String>) -> Self {
        Self::with_token(base_url, None)
    }

    #[must_use]
    pub fn with_token(base_url: Option<String>, internal_token: Option<String>) -> Self {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_millis(800))
            .connect_timeout(Duration::from_millis(300))
            .build()
            .ok();
        let upsert_url =
            base_url.map(|b| format!("{}/internal/incidents/upsert", b.trim_end_matches('/')));
        Self {
            client,
            upsert_url,
            internal_token,
            inflight: Arc::new(Semaphore::new(MAX_INFLIGHT_NOTIFICATIONS)),
        }
    }

    #[must_use]
    pub fn disabled() -> Self {
        Self {
            client: None,
            upsert_url: None,
            internal_token: None,
            inflight: Arc::new(Semaphore::new(MAX_INFLIGHT_NOTIFICATIONS)),
        }
    }

    pub fn upsert_incident(&self, body: serde_json::Value) {
        let (Some(client), Some(url)) = (self.client.clone(), self.upsert_url.clone()) else {
            return;
        };
        let Ok(permit) = Arc::clone(&self.inflight).try_acquire_owned() else {
            tracing::warn!("orchestrator upsert backpressure cap reached; dropping duplicate sync");
            return;
        };
        let tok = self.internal_token.clone();
        tokio::spawn(async move {
            let _permit = permit;
            let mut req = client.post(&url).json(&body);
            if let Some(ref t) = tok {
                req = req.header("x-internal-token", t);
            }
            match req.send().await {
                Ok(r) if r.status().is_success() => tracing::debug!(%url, "orchestrator upsert ok"),
                Ok(r) => tracing::warn!(%url, status = %r.status(), "orchestrator upsert rejected"),
                Err(e) => {
                    tracing::debug!(%url, error = %e, "orchestrator unreachable (best-effort)")
                }
            }
        });
    }
}
