//! HTTP router assembly for :8082.

pub mod blood;
pub mod corridor;
pub mod hospitals;
pub mod merkle;
pub mod rahveer;
pub mod rakshak;
pub mod route;

use crate::state::AppState;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde_json::{Value, json};
use tower_http::cors::CorsLayer;
use tower_http::trace::TraceLayer;

async fn health() -> Json<Value> {
    Json(json!({"status": "ok", "service": "chakadola-router"}))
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
        .layer(CorsLayer::permissive())
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
