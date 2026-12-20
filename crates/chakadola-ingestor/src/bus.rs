//! In-process SSE event bus (`tokio::sync::broadcast` fan-out).
//! Envelope: `{"event_id", "type", "incident_id", "ts_ms", "payload"}` (CONTRACTS.md).

use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::sync::{Arc, Mutex};
use tokio::sync::broadcast;
use uuid::Uuid;

pub const BUS_CAPACITY: usize = 4096;
pub const REPLAY_CAPACITY: usize = 4096;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Envelope {
    pub event_id: Uuid,
    #[serde(rename = "type")]
    pub event_type: String,
    pub incident_id: Option<Uuid>,
    pub ts_ms: i64,
    pub payload: serde_json::Value,
}

#[derive(Debug, Clone)]
pub struct EventBus {
    tx: broadcast::Sender<Arc<Envelope>>,
    recent: Arc<Mutex<VecDeque<Arc<Envelope>>>>,
}

impl Default for EventBus {
    fn default() -> Self {
        Self::new()
    }
}

#[must_use]
pub fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

impl EventBus {
    #[must_use]
    pub fn new() -> Self {
        let (tx, _) = broadcast::channel(BUS_CAPACITY);
        Self {
            tx,
            recent: Arc::new(Mutex::new(VecDeque::with_capacity(REPLAY_CAPACITY))),
        }
    }

    /// Publish; returns the envelope (send errors just mean "no subscribers").
    pub fn publish(
        &self,
        event_type: &str,
        incident_id: Option<Uuid>,
        payload: serde_json::Value,
    ) -> Arc<Envelope> {
        let env = Arc::new(Envelope {
            event_id: Uuid::new_v4(),
            event_type: event_type.to_string(),
            incident_id,
            ts_ms: now_ms(),
            payload,
        });
        if let Ok(mut ring) = self.recent.lock() {
            if ring.len() >= REPLAY_CAPACITY {
                ring.pop_front();
            }
            ring.push_back(Arc::clone(&env));
        }
        let _ = self.tx.send(Arc::clone(&env));
        env
    }

    /// Replay envelopes published strictly after `last_event_id`, returning `None` if `last_event_id`
    /// is missing / evicted from the ring so SSE can emit `stream.lagged`.
    #[must_use]
    pub fn try_replay_after(&self, last_event_id: Uuid) -> Option<Vec<Arc<Envelope>>> {
        let ring = self.recent.lock().ok()?;
        let pos = ring.iter().position(|e| e.event_id == last_event_id)?;
        Some(ring.iter().skip(pos + 1).cloned().collect())
    }

    /// Replay envelopes published strictly after `last_event_id` if still in the hot ring.
    #[must_use]
    pub fn replay_after(&self, last_event_id: Uuid) -> Vec<Arc<Envelope>> {
        self.try_replay_after(last_event_id).unwrap_or_default()
    }

    #[must_use]
    pub fn subscribe(&self) -> broadcast::Receiver<Arc<Envelope>> {
        self.tx.subscribe()
    }

    #[must_use]
    pub fn subscriber_count(&self) -> usize {
        self.tx.receiver_count()
    }
}

/// Event types are lowercase dotted identifiers, e.g. `incident.detected`.
#[must_use]
pub fn valid_event_type(t: &str) -> bool {
    !t.is_empty()
        && t.len() <= 64
        && t.bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'.' || b == b'_')
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn fan_out_to_two_subscribers() {
        let bus = EventBus::new();
        let (mut a, mut b) = (bus.subscribe(), bus.subscribe());
        let sent = bus.publish("incident.detected", None, serde_json::json!({"k": 1}));
        assert_eq!(a.recv().await.unwrap().event_id, sent.event_id);
        assert_eq!(b.recv().await.unwrap().event_type, "incident.detected");
        assert!(valid_event_type("route.decided") && !valid_event_type("Bad Type"));
    }
}
