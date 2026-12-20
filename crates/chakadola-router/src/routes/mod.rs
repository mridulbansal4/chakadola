//! HTTP router assembly for :8082.

pub mod blood;
pub mod corridor;
pub mod hospitals;
pub mod merkle;
pub mod rahveer;
pub mod rakshak;
pub mod route;

use crate::error::AppError;
use crate::state::AppState;
use axum::extract::DefaultBodyLimit;
use axum::http::{HeaderName, HeaderValue, Method, Uri, header};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde_json::{Value, json};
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
            HeaderName::from_static("idempotency-key"),
            HeaderName::from_static("x-ed25519-signature"),
            HeaderName::from_static("x-ed25519-pubkey"),
            HeaderName::from_static("x-chakadola-hmac-sha256"),
        ])
}

async fn health() -> Json<Value> {
    Json(json!({"status": "ok", "service": "chakadola-router"}))
}

async fn not_found(uri: Uri) -> AppError {
    AppError::NotFound(format!(
        "route {} not found on chakadola-router",
        uri.path()
    ))
}

pub fn build_router(state: AppState) -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/internal/route", post(route::route))
        .route(
            "/internal/incidents/{incident_id}/release",
            post(route::release),
        )
        .route("/internal/rakshaks/nearest", post(rakshak::nearest))
        .route("/internal/hospitals", get(hospitals::list))
        .route(
            "/api/v1/hospitals/{hfr_id}/tpl-heartbeat",
            post(hospitals::tpl_heartbeat),
        )
        .route(
            "/api/v1/hospitals/{hfr_id}/pre-alert",
            post(hospitals::pre_alert),
        )
        .route("/api/v1/uhi/blood-stock/search", post(blood::search))
        .route("/api/v1/corridor/preempt", post(corridor::preempt))
        .route("/internal/corridor/junctions", get(corridor::junctions))
        .route(
            "/internal/corridor/lookahead",
            post(corridor::lookahead_route),
        )
        .route(
            "/api/v1/rah-veer/poa-handshake",
            post(rahveer::poa_handshake),
        )
        .route("/api/v1/rah-veer/verify-claim", post(rahveer::verify_claim))
        .route(
            "/internal/rah-veer/demo-emt-sign",
            post(rahveer::demo_emt_sign),
        )
        .route("/internal/merkle/append", post(merkle::append))
        .route("/internal/merkle/rehydrate", post(merkle::rehydrate))
        .route("/internal/merkle/leaves", get(merkle::leaves))
        .route(
            "/internal/merkle/{incident_id}/bsa63.pdf",
            get(merkle::bsa63_pdf),
        )
        .route(
            "/api/v1/incidents/{incident_id}/merkle-proof",
            get(merkle::proof),
        )
        .route("/internal/node-pubkey", get(merkle::node_pubkey))
        .fallback(not_found)
        .layer(DefaultBodyLimit::max(262_144))
        .layer(cors_layer())
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
