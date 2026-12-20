//! `POST /internal/rakshaks/nearest` — RakshakDispatchResponse-compatible list.

use crate::error::{ApiJson, AppError};
use crate::state::AppState;
use axum::Json;
use axum::extract::State;
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

#[derive(Debug, Deserialize)]
pub struct NearestRequest {
    pub lat: f64,
    pub lon: f64,
    #[serde(default)]
    pub incident_id: Option<Uuid>,
    #[serde(default = "default_radius")]
    pub radius_meters: f64,
    #[serde(default = "default_max")]
    pub max_responders: usize,
    #[serde(default = "default_langs")]
    pub preferred_languages: Vec<String>,
}

fn default_radius() -> f64 {
    1500.0
}
fn default_max() -> usize {
    3
}
fn default_langs() -> Vec<String> {
    vec!["or".into(), "hi".into()]
}

pub async fn nearest(
    State(state): State<AppState>,
    ApiJson(req): ApiJson<NearestRequest>,
) -> Result<Json<Value>, AppError> {
    if !req.lat.is_finite()
        || !req.lon.is_finite()
        || !(-90.0..=90.0).contains(&req.lat)
        || !(-180.0..=180.0).contains(&req.lon)
    {
        return Err(AppError::bad_request(
            "INVALID_COORDINATES",
            "lat must be finite within -90..=90 and lon within -180..=180",
        ));
    }
    if !req.radius_meters.is_finite() || !(250.0..=5000.0).contains(&req.radius_meters) {
        return Err(AppError::unprocessable(
            "INVALID_RADIUS",
            "radius_meters must be within 250..5000",
        ));
    }
    if !(1..=10).contains(&req.max_responders) {
        return Err(AppError::unprocessable(
            "INVALID_MAX_RESPONDERS",
            "max_responders must be within 1..10",
        ));
    }
    if let Some(bad) = req
        .preferred_languages
        .iter()
        .find(|l| !["or", "ta", "hi", "en"].contains(&l.as_str()))
    {
        return Err(AppError::unprocessable(
            "INVALID_LANGUAGE",
            format!("unsupported language '{bad}' (or, ta, hi, en)"),
        ));
    }
    let responders = state.rakshaks.nearest(
        req.lat,
        req.lon,
        req.radius_meters,
        req.max_responders,
        &req.preferred_languages,
    );
    let incident = req.incident_id.unwrap_or_else(Uuid::new_v4);
    // Unguessable link token: first 16 bytes of a node signature over (incident, nonce).
    let nonce = Uuid::new_v4();
    let sig = state
        .node
        .sign_hex(format!("CHK-RAKSHAK-LINK-v1|{incident}|{nonce}").as_bytes());
    let token = &sig[..32];
    let url = format!(
        "{}/r/{token}?incident_id={incident}",
        state.cfg.rakshak_pwa_url.trim_end_matches('/')
    );
    Ok(Json(json!({
        "incident_id": incident,
        "mobilized_count": responders.len(),
        "responders": responders,
        "zero_login_pwa_url": url,
        "zero_login_token": token,
        "searched_radius_meters": req.radius_meters,
        "preferred_languages": req.preferred_languages,
    })))
}
