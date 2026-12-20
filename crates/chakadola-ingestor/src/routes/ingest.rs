//! API-02 (AIS-140 HTTP) and API-03 (mobile SOS) handlers.

use crate::bus::now_ms;
use crate::error::{ApiJson, AppError};
use crate::service::{Ais140IngestResponse, fuse_and_announce, ingest_frame};
use crate::sms_codec::{self, FLAG_ACOUSTIC_CRASH, FLAG_CANCEL_WINDOW_ELAPSED, FLAG_MANUAL_SOS};
use crate::state::AppState;
use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use serde::{Deserialize, Serialize};
use serde_json::json;
use uuid::Uuid;

pub const TCN_CRASH_THRESHOLD: f64 = 0.5;
pub const INITIAL_ATLS_PROMPT_ID: &str = "ATLS_START_SCENE_SAFETY";

#[derive(Debug, Deserialize)]
pub struct Ais140Request {
    pub source_gateway: String,
    pub raw_ascii_frame: String,
}

pub async fn ingest_ais140(
    State(state): State<AppState>,
    ApiJson(req): ApiJson<Ais140Request>,
) -> Result<(StatusCode, Json<Ais140IngestResponse>), AppError> {
    let gw = req.source_gateway.trim();
    if gw.is_empty() || gw.len() > 64 {
        return Err(AppError::unprocessable(
            "INVALID_SOURCE_GATEWAY",
            "source_gateway must be 1..64 chars",
        ));
    }
    let resp = ingest_frame(&state, gw, &req.raw_ascii_frame)?;
    Ok((StatusCode::ACCEPTED, Json(resp)))
}

/// Openapi `MobileSOSInput`; every field optional when `sms_body` (CHK1) is supplied.
#[derive(Debug, Default, Deserialize)]
pub struct MobileSosRequest {
    pub transport_channel: Option<String>,
    pub lat: Option<f64>,
    pub lon: Option<f64>,
    pub peak_g: Option<f64>,
    pub pre_impact_speed_kmh: Option<f64>,
    pub acoustic_crash_prob: Option<f64>,
    pub tcn_crash_confidence: Option<f64>,
    pub cancel_window_15s_elapsed: Option<bool>,
    pub ephemeral_pubkey_hex: Option<String>,
    pub sms_body: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct MobileSosResponse {
    pub incident_id: Option<Uuid>,
    pub deduplicated_existing: bool,
    pub trigger_sources: Vec<String>,
    pub trigger_quorum_count: usize,
    pub initial_atls_opus_prompt_id: &'static str,
    pub status: &'static str,
    pub transport_channel: String,
    pub decoded_from_sms: bool,
    pub lat: f64,
    pub lon: f64,
    pub peak_g: f64,
}

struct Normalised {
    channel: String,
    lat: f64,
    lon: f64,
    peak_g: f64,
    tcn: f64,
    acoustic: Option<f64>,
    cancel_elapsed: bool,
    manual_sos: bool,
    ts_ms: i64,
    from_sms: bool,
}

fn normalise(req: &MobileSosRequest) -> Result<Normalised, AppError> {
    if let Some(body) = req.sms_body.as_deref() {
        let m = sms_codec::decode(body)
            .map_err(|e| AppError::bad_request("CHK1_SMS_DECODE_ERROR", e.to_string()))?;
        let server_now_ms = now_ms();
        let server_now_s = server_now_ms / 1000;
        let ts_ms = if m.unix_ts.abs_diff(server_now_s) <= 300 {
            m.unix_ts.saturating_mul(1000)
        } else {
            server_now_ms
        };
        let manual_sos = (m.flags & FLAG_MANUAL_SOS) != 0;
        return Ok(Normalised {
            channel: req
                .transport_channel
                .clone()
                .unwrap_or_else(|| "GSM_2G_SMS".into()),
            lat: m.lat,
            lon: m.lon,
            peak_g: m.peak_g,
            tcn: f64::from(m.tcn_pct) / 100.0,
            acoustic: Some(if m.flags & FLAG_ACOUSTIC_CRASH != 0 {
                1.0
            } else {
                0.0
            }),
            cancel_elapsed: (m.flags & (FLAG_CANCEL_WINDOW_ELAPSED | FLAG_MANUAL_SOS)) != 0,
            manual_sos,
            ts_ms,
            from_sms: true,
        });
    }
    let missing = |f: &str| {
        AppError::unprocessable(
            "MISSING_FIELD",
            format!("{f} is required (or send sms_body)"),
        )
    };
    let (lat, lon) = (
        req.lat.ok_or_else(|| missing("lat"))?,
        req.lon.ok_or_else(|| missing("lon"))?,
    );
    if !lat.is_finite()
        || !lon.is_finite()
        || !(-90.0..=90.0).contains(&lat)
        || !(-180.0..=180.0).contains(&lon)
    {
        return Err(AppError::unprocessable(
            "INVALID_COORDINATES",
            "lat/lon out of range",
        ));
    }
    let tcn = req
        .tcn_crash_confidence
        .ok_or_else(|| missing("tcn_crash_confidence"))?;
    if !tcn.is_finite() || !(0.0..=1.0).contains(&tcn) {
        return Err(AppError::unprocessable(
            "INVALID_CONFIDENCE",
            "tcn_crash_confidence must be within 0..1",
        ));
    }
    let peak_g = req.peak_g.ok_or_else(|| missing("peak_g"))?;
    if !peak_g.is_finite() || !(0.0..=200.0).contains(&peak_g) {
        return Err(AppError::unprocessable(
            "INVALID_PEAK_G",
            "peak_g must be finite within 0..=200",
        ));
    }
    if let Some(ac) = req.acoustic_crash_prob
        && (!ac.is_finite() || !(0.0..=1.0).contains(&ac))
    {
        return Err(AppError::unprocessable(
            "INVALID_ACOUSTIC_PROB",
            "acoustic_crash_prob must be finite within 0..=1",
        ));
    }
    if let Some(spd) = req.pre_impact_speed_kmh
        && (!spd.is_finite() || !(0.0..=400.0).contains(&spd))
    {
        return Err(AppError::unprocessable(
            "INVALID_SPEED",
            "pre_impact_speed_kmh must be finite within 0..=400",
        ));
    }
    Ok(Normalised {
        channel: req
            .transport_channel
            .clone()
            .unwrap_or_else(|| "HTTPS_PWA".into()),
        lat,
        lon,
        peak_g,
        tcn,
        acoustic: req.acoustic_crash_prob,
        cancel_elapsed: req
            .cancel_window_15s_elapsed
            .ok_or_else(|| missing("cancel_window_15s_elapsed"))?,
        manual_sos: false,
        ts_ms: now_ms(),
        from_sms: false,
    })
}

pub async fn ingest_mobile_sos(
    State(state): State<AppState>,
    ApiJson(req): ApiJson<MobileSosRequest>,
) -> Result<(StatusCode, Json<MobileSosResponse>), AppError> {
    let n = normalise(&req)?;
    let source = match n.channel.as_str() {
        "HTTPS_PWA" => "MOBILE_PWA_IMU",
        "GSM_2G_SMS" => "GSM_2G_SMS",
        "BLE_LORA_RELAY" => "BLE_LORA_RELAY",
        _ => {
            return Err(AppError::unprocessable(
                "INVALID_TRANSPORT_CHANNEL",
                "transport_channel must be HTTPS_PWA, GSM_2G_SMS or BLE_LORA_RELAY",
            ));
        }
    };
    let mut resp = MobileSosResponse {
        incident_id: None,
        deduplicated_existing: false,
        trigger_sources: Vec::new(),
        trigger_quorum_count: 0,
        initial_atls_opus_prompt_id: INITIAL_ATLS_PROMPT_ID,
        status: "NOT_TRIGGERED_CANCEL_WINDOW_OPEN",
        transport_channel: n.channel.clone(),
        decoded_from_sms: n.from_sms,
        lat: n.lat,
        lon: n.lon,
        peak_g: n.peak_g,
    };
    if n.cancel_elapsed && n.tcn < TCN_CRASH_THRESHOLD && !n.manual_sos {
        resp.status = "NOT_TRIGGERED_BELOW_CRASH_THRESHOLD";
    }
    if (n.cancel_elapsed && n.tcn >= TCN_CRASH_THRESHOLD) || n.manual_sos {
        let extra = json!({"peak_g": n.peak_g, "tcn_crash_confidence": n.tcn,
            "acoustic_crash_prob": n.acoustic, "pre_impact_speed_kmh": req.pre_impact_speed_kmh,
            "transport_channel": n.channel, "manual_sos": n.manual_sos});
        let out = fuse_and_announce(&state, n.lat, n.lon, source, n.ts_ms, extra, true)?;
        resp.incident_id = Some(out.incident_id);
        resp.deduplicated_existing = out.fused;
        resp.trigger_quorum_count = out.trigger_quorum_count;
        resp.trigger_sources = out.trigger_sources;
        resp.status = "DETECTED";
    }
    Ok((StatusCode::CREATED, Json(resp)))
}
