//! HTTP router assembly.

pub mod events;
pub mod ingest;

use crate::state::AppState;
use axum::Router;
use axum::routing::{get, post};
use tower_http::cors::CorsLayer;
use tower_http::trace::TraceLayer;

pub fn build_router(state: AppState) -> Router {
    Router::new()
        .route("/health", get(events::health))
        .route("/api/v1/ingest/ais140", post(ingest::ingest_ais140))
        .route("/api/v1/ingest/mobile-sos", post(ingest::ingest_mobile_sos))
        .route("/api/v1/stream/events", get(events::stream_events))
        .route("/internal/events", post(events::publish_event))
        .route("/internal/incidents/fuse", post(events::fuse_incident))
        .layer(CorsLayer::permissive())
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
