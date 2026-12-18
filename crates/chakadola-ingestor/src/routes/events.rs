//! API-18 SSE stream, internal event publish, internal fusion and health.

use crate::bus::{Envelope, now_ms, valid_event_type};
use crate::error::{ApiJson, ApiQuery, AppError};
use crate::fusion::FuseOutcome;
use crate::service::fuse_with_mode;
use crate::state::AppState;
use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use axum::response::sse::{Event, KeepAlive, Sse};
use futures_util::Stream;
use serde::Deserialize;
use serde_json::{Value, json};
use std::convert::Infallible;
use std::sync::Arc;
use std::time::Duration;
use tokio_stream::StreamExt;
use tokio_stream::wrappers::BroadcastStream;
use uuid::Uuid;

pub async fn health(State(state): State<AppState>) -> Json<Value> {
    Json(json!({
        "status": "ok",
        "service": "chakadola-ingestor",
        "sse_subscribers": state.bus.subscriber_count(),
        "checksum_mode": if state.config.checksum_strict { "strict" } else { "lenient" },
    }))
}

#[derive(Debug, Deserialize)]
pub struct StreamQuery {
    pub incident_id: Option<Uuid>,
}

fn to_event(env: &Envelope) -> Event {
    Event::default()
        .event(env.event_type.clone())
        .id(env.event_id.to_string())
        .data(serde_json::to_string(env).unwrap_or_else(|_| "{}".into()))
}

pub async fn stream_events(
    State(state): State<AppState>,
    ApiQuery(q): ApiQuery<StreamQuery>,
) -> Sse<impl Stream<Item = Result<Event, Infallible>>> {
    let filter = q.incident_id;
    let stream = BroadcastStream::new(state.bus.subscribe()).filter_map(move |msg| {
        let env: Arc<Envelope> = msg.ok()?;
        match filter {
            Some(id) if env.incident_id != Some(id) => None,
            _ => Some(Ok(to_event(&env))),
        }
    });
    Sse::new(stream).keep_alive(
        KeepAlive::new()
            .interval(Duration::from_secs(15))
            .text("keepalive"),
    )
}

#[derive(Debug, Deserialize)]
pub struct PublishRequest {
    #[serde(rename = "type")]
    pub event_type: String,
    #[serde(default)]
    pub incident_id: Option<Uuid>,
    #[serde(default)]
    pub payload: Value,
}

pub async fn publish_event(
    State(state): State<AppState>,
    ApiJson(req): ApiJson<PublishRequest>,
) -> Result<(StatusCode, Json<Value>), AppError> {
    if !valid_event_type(&req.event_type) {
        return Err(AppError::unprocessable(
            "INVALID_EVENT_TYPE",
            "type must be a lowercase dotted identifier, e.g. route.decided",
        ));
    }
    let payload = if req.payload.is_null() {
        json!({})
    } else {
        req.payload
    };
    let env = state.bus.publish(&req.event_type, req.incident_id, payload);
    Ok((
        StatusCode::ACCEPTED,
        Json(json!({"event_id": env.event_id, "ts_ms": env.ts_ms})),
    ))
}

#[derive(Debug, Deserialize)]
pub struct FuseRequest {
    pub lat: f64,
    pub lon: f64,
    pub trigger_source: String,
    #[serde(default)]
    pub ts_ms: Option<i64>,
    /// When true the ingestor also emits `incident.detected/updated` and notifies the
    /// orchestrator. Default false: the caller (orchestrator) owns announcement.
    #[serde(default)]
    pub announce: bool,
    /// Start a fresh incident even if one exists within 150 m / 30 s (judge replays).
    #[serde(default)]
    pub force_new: bool,
}

pub async fn fuse_incident(
    State(state): State<AppState>,
    ApiJson(req): ApiJson<FuseRequest>,
) -> Result<Json<FuseOutcome>, AppError> {
    if !(-90.0..=90.0).contains(&req.lat) || !(-180.0..=180.0).contains(&req.lon) {
        return Err(AppError::unprocessable(
            "INVALID_COORDINATES",
            "lat/lon out of range",
        ));
    }
    let src = req.trigger_source.trim();
    if src.is_empty() || src.len() > 64 {
        return Err(AppError::unprocessable(
            "INVALID_TRIGGER_SOURCE",
            "trigger_source must be 1..64 chars",
        ));
    }
    let ts = req.ts_ms.unwrap_or_else(now_ms);
    let out = fuse_with_mode(
        &state,
        req.lat,
        req.lon,
        src,
        ts,
        json!({}),
        req.announce,
        req.force_new,
    )?;
    Ok(Json(out))
}
