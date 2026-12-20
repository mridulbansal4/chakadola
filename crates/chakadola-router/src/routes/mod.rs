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
use axum::extract::{DefaultBodyLimit, Request, State};
use axum::http::{HeaderName, HeaderValue, Method, Uri, header};
use axum::middleware::{self, Next};
use axum::response::Response;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde_json::{Value, json};
use tower_http::cors::{AllowOrigin, CorsLayer};
use tower_http::trace::TraceLayer;

fn ct_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    a.iter()
        .zip(b.iter())
        .fold(0u8, |acc, (x, y)| acc | (x ^ y))
        == 0
}

async fn require_internal_token(
    State(state): State<AppState>,
    req: Request,
    next: Next,
) -> Result<Response, AppError> {
    if let Some(ref expected) = state.cfg.internal_token {
        let got = req
            .headers()
            .get("x-internal-token")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        if !ct_eq(got.as_bytes(), expected.as_bytes()) {
            return Err(AppError::forbidden(
                "FORBIDDEN",
                "missing or invalid X-Internal-Token header",
            ));
        }
    }
    Ok(next.run(req).await)
}

async fn security_headers(req: Request, next: Next) -> Response {
    let mut resp = next.run(req).await;
    resp.headers_mut().insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    resp
}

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
            HeaderName::from_static("x-internal-token"),
        ])
}

async fn health(State(state): State<AppState>) -> Json<Value> {
    Json(json!({
        "status": "ok",
        "service": "chakadola-router",
        "node_ed25519_pubkey": state.node.pubkey_hex(),
        "dev_default_seed": state.node.is_dev_default(),
        "dpi_adapter_mode": state.cfg.dpi_adapter_mode,
    }))
}

async fn not_found(uri: Uri) -> AppError {
    AppError::NotFound(format!(
        "route {} not found on chakadola-router",
        uri.path()
    ))
}

pub fn build_router(state: AppState) -> Router {
    let internal = Router::new()
        .route("/internal/route", post(route::route))
        .route(
            "/internal/incidents/{incident_id}/release",
            post(route::release),
        )
        .route("/internal/ambulances", get(route::list_ambulances))
        .route("/internal/rakshaks/nearest", post(rakshak::nearest))
        .route("/internal/hospitals", get(hospitals::list))
        .route("/internal/corridor/junctions", get(corridor::junctions))
        .route(
            "/internal/corridor/lookahead",
            post(corridor::lookahead_route),
        )
        .route(
            "/internal/rah-veer/demo-emt-sign",
            post(rahveer::demo_emt_sign),
        )
        .route(
            "/internal/rah-veer/rehydrate-poa",
            post(rahveer::rehydrate_poa),
        )
        .route("/internal/merkle/append", post(merkle::append))
        .route("/internal/merkle/rehydrate", post(merkle::rehydrate))
        .route("/internal/merkle/leaves", get(merkle::leaves))
        .route(
            "/internal/merkle/{incident_id}/bsa63.pdf",
            get(merkle::bsa63_pdf),
        )
        .route("/internal/node-pubkey", get(merkle::node_pubkey))
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            require_internal_token,
        ));

    Router::new()
        .route("/health", get(health))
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
        .route(
            "/api/v1/rah-veer/poa-handshake",
            post(rahveer::poa_handshake),
        )
        .route("/api/v1/rah-veer/verify-claim", post(rahveer::verify_claim))
        .route(
            "/api/v1/incidents/{incident_id}/merkle-proof",
            get(merkle::proof),
        )
        .merge(internal)
        .fallback(not_found)
        .layer(DefaultBodyLimit::max(262_144))
        .layer(middleware::from_fn(security_headers))
        .layer(cors_layer())
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
