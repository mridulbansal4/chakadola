//! HTTP router assembly.

pub mod events;
pub mod ingest;

use crate::error::AppError;
use crate::state::AppState;
use axum::Router;
use axum::extract::DefaultBodyLimit;
use axum::http::{HeaderName, HeaderValue, Method, Uri, header};
use axum::routing::{get, post};
use tower_http::cors::{AllowOrigin, CorsLayer};
use tower_http::trace::TraceLayer;

fn cors_layer() -> CorsLayer {
    let defaults = [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
    ];
    let mut origins: Vec<HeaderValue> = defaults
        .iter()
        .filter_map(|o| HeaderValue::from_str(o).ok())
        .collect();
    if let Ok(extra) = std::env::var("CORS_ALLOWED_ORIGINS") {
        for raw in extra.split(',') {
            let trimmed = raw.trim();
            if !trimmed.is_empty()
                && let Ok(hv) = HeaderValue::from_str(trimmed)
            {
                origins.push(hv);
            }
        }
    }
    CorsLayer::new()
        .allow_origin(AllowOrigin::list(origins))
        .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
        .allow_headers([
            header::CONTENT_TYPE,
            header::ACCEPT,
            header::AUTHORIZATION,
            header::CACHE_CONTROL,
            HeaderName::from_static("idempotency-key"),
            HeaderName::from_static("x-ed25519-signature"),
            HeaderName::from_static("x-ed25519-pubkey"),
            HeaderName::from_static("x-chakadola-hmac-sha256"),
            HeaderName::from_static("last-event-id"),
        ])
}

async fn not_found(uri: Uri) -> AppError {
    AppError::NotFound(format!(
        "route {} not found on chakadola-ingestor",
        uri.path()
    ))
}

pub fn build_router(state: AppState) -> Router {
    Router::new()
        .route("/health", get(events::health))
        .route("/api/v1/ingest/ais140", post(ingest::ingest_ais140))
        .route("/api/v1/ingest/mobile-sos", post(ingest::ingest_mobile_sos))
        .route("/api/v1/stream/events", get(events::stream_events))
        .route("/internal/events", post(events::publish_event))
        .route("/internal/incidents/fuse", post(events::fuse_incident))
        .fallback(not_found)
        .layer(DefaultBodyLimit::max(65_536))
        .layer(cors_layer())
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
