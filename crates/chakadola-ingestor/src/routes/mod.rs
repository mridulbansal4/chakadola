//! HTTP router assembly.

pub mod events;
pub mod ingest;

use crate::error::AppError;
use crate::state::AppState;
use axum::Router;
use axum::extract::{DefaultBodyLimit, Request, State};
use axum::http::{HeaderName, HeaderValue, Method, Uri, header};
use axum::middleware::{self, Next};
use axum::response::Response;
use axum::routing::{get, post};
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
    if let Some(ref expected) = state.config.internal_token {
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
            header::CACHE_CONTROL,
            HeaderName::from_static("idempotency-key"),
            HeaderName::from_static("x-ed25519-signature"),
            HeaderName::from_static("x-ed25519-pubkey"),
            HeaderName::from_static("x-chakadola-hmac-sha256"),
            HeaderName::from_static("x-internal-token"),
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
    let internal = Router::new()
        .route("/internal/events", post(events::publish_event))
        .route("/internal/incidents/fuse", post(events::fuse_incident))
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            require_internal_token,
        ));
    Router::new()
        .route("/health", get(events::health))
        .route("/api/v1/ingest/ais140", post(ingest::ingest_ais140))
        .route("/api/v1/ingest/mobile-sos", post(ingest::ingest_mobile_sos))
        .route("/api/v1/stream/events", get(events::stream_events))
        .merge(internal)
        .fallback(not_found)
        .layer(DefaultBodyLimit::max(65_536))
        .layer(middleware::from_fn(security_headers))
        .layer(cors_layer())
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}
