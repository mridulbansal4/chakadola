//! Transport-independent ingest logic shared by HTTP and the raw TCP listener.

use crate::ais140::{self, alert_label, is_crash_alert};
use crate::bus::now_ms;
use crate::error::AppError;
use crate::fusion::FuseOutcome;
use crate::state::AppState;
use chrono::{SecondsFormat, Utc};
use serde::Serialize;
use serde_json::json;
use sha2::{Digest, Sha256};
use std::sync::atomic::Ordering;
use std::time::Instant;
use uuid::Uuid;

/// Openapi `AIS140PacketLog` (E-03).
#[derive(Debug, Clone, Serialize)]
pub struct PacketLog {
    pub imei: String,
    pub vrn: String,
    pub packet_type: String,
    pub alert_id: u16,
    pub lat: f64,
    pub lon: f64,
    pub speed_kmh: f64,
    pub cell_id: u32,
    pub lac: u32,
    pub raw_frame_hash: String,
}

/// Openapi `AIS140IngestResponse` + extras.
#[derive(Debug, Clone, Serialize)]
pub struct Ais140IngestResponse {
    pub packet_id: u64,
    pub packet_type: String,
    pub alert_id: u16,
    pub alert_label: &'static str,
    pub fused_incident_id: Option<Uuid>,
    pub parse_latency_us: u64,
    pub raw_frame_hash: String,
    pub checksum_valid: bool,
    pub crash_alert: bool,
    pub trigger_quorum_count: Option<usize>,
    pub packet: PacketLog,
}

/// Fuse a crash trigger into the shared index; emits SSE + notifies orchestrator when asked.
pub fn fuse_and_announce(
    state: &AppState,
    lat: f64,
    lon: f64,
    source: &str,
    ts_ms: i64,
    extra: serde_json::Value,
    announce: bool,
) -> Result<FuseOutcome, AppError> {
    fuse_with_mode(state, lat, lon, source, ts_ms, extra, announce, false)
}

/// Like [`fuse_and_announce`]; `force_new` starts a fresh incident (see `FusionIndex::fuse_new`).
#[allow(clippy::too_many_arguments)]
pub fn fuse_with_mode(
    state: &AppState,
    lat: f64,
    lon: f64,
    source: &str,
    ts_ms: i64,
    extra: serde_json::Value,
    announce: bool,
    force_new: bool,
) -> Result<FuseOutcome, AppError> {
    fuse_with_key(
        state, lat, lon, source, source, ts_ms, extra, announce, force_new,
    )
}

#[allow(clippy::too_many_arguments)]
pub fn fuse_with_key(
    state: &AppState,
    lat: f64,
    lon: f64,
    source: &str,
    quorum_key: &str,
    ts_ms: i64,
    extra: serde_json::Value,
    announce: bool,
    force_new: bool,
) -> Result<FuseOutcome, AppError> {
    let mut idx = state
        .fusion
        .lock()
        .map_err(|_| AppError::Internal("fusion index lock poisoned".into()))?;
    let outcome = if force_new {
        idx.fuse_new_keyed(lat, lon, source, quorum_key, ts_ms)
    } else {
        idx.fuse_keyed(lat, lon, source, quorum_key, ts_ms)
    };
    drop(idx);
    if announce {
        let event = if outcome.fused {
            "incident.updated"
        } else {
            "incident.detected"
        };
        let detected_at_utc = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
        let payload = json!({
            "incident_id": outcome.incident_id,
            "lat": outcome.lat,
            "lon": outcome.lon,
            "detected_at_utc": detected_at_utc,
            "trigger_source": source,
            "trigger_sources": outcome.trigger_sources,
            "trigger_quorum_count": outcome.trigger_quorum_count,
            "fused": outcome.fused,
            "status": "DETECTED",
            "moi": extra.clone(),
            "moi_vector": extra.clone(),
            "detail": extra,
        });
        state.bus.publish(event, Some(outcome.incident_id), payload);
        state.notifier.upsert_incident(json!({
            "incident_id": outcome.incident_id,
            "lat": outcome.lat,
            "lon": outcome.lon,
            "trigger_source": source,
            "trigger_sources": outcome.trigger_sources,
            "trigger_quorum_count": outcome.trigger_quorum_count,
            "fused": outcome.fused,
            "moi": extra,
        }));
    }
    Ok(outcome)
}

/// Parse, verify, log and (for crash alerts) fuse one raw AIS-140 frame.
pub fn ingest_frame(
    state: &AppState,
    gateway: &str,
    raw: &str,
) -> Result<Ais140IngestResponse, AppError> {
    let t0 = Instant::now();
    if raw.len() > 1024 {
        return Err(AppError::bad_request(
            "AIS140_FRAME_TOO_LONG",
            "frame exceeds 1024 bytes",
        ));
    }
    let frame = ais140::parse(raw)
        .map_err(|e| AppError::bad_request("AIS140_PARSE_ERROR", e.to_string()))?;
    if state.config.checksum_strict && !frame.checksum_valid() {
        return Err(AppError::bad_request(
            "AIS140_CHECKSUM_MISMATCH",
            format!(
                "declared *{:02X} but XOR of bytes between '$' and '*' is *{:02X}",
                frame.checksum_declared, frame.checksum_computed
            ),
        ));
    }
    let parse_latency_us = u64::try_from(t0.elapsed().as_micros()).unwrap_or(u64::MAX);
    let raw_frame_hash = hex::encode(Sha256::digest(raw.trim().as_bytes()));
    let packet = PacketLog {
        imei: frame.imei.to_string(),
        vrn: frame.vrn.to_string(),
        packet_type: frame.packet_type.to_string(),
        alert_id: frame.alert_id,
        lat: frame.lat,
        lon: frame.lon,
        speed_kmh: frame.speed_kmh,
        cell_id: frame.cell_id.unwrap_or(0),
        lac: frame.lac.unwrap_or(0),
        raw_frame_hash: raw_frame_hash.clone(),
    };
    let packet_id = state.packet_seq.fetch_add(1, Ordering::Relaxed);
    let valid_fix = frame.gps_fix && !(frame.lat.abs() < 1e-6 && frame.lon.abs() < 1e-6);
    let crash = is_crash_alert(frame.alert_id);
    let corroborating = matches!(frame.alert_id, 3 | 13);
    let trigger_source = format!("AIS140_{}", frame.packet_type);
    let quorum_key = format!("AIS140_IMEI:{}", frame.imei);
    let mut fused = None;
    if valid_fix && crash {
        let extra = json!({
            "ais140": {"imei": packet.imei, "vrn": packet.vrn, "alert_id": packet.alert_id,
                       "alert_label": alert_label(frame.alert_id), "speed_kmh": packet.speed_kmh,
                       "source_gateway": gateway, "raw_frame_hash": raw_frame_hash}
        });
        fused = Some(fuse_with_key(
            state,
            frame.lat,
            frame.lon,
            &trigger_source,
            &quorum_key,
            now_ms(),
            extra,
            true,
            false,
        )?);
    } else if valid_fix && corroborating {
        let ts_ms = now_ms();
        let existing = state
            .fusion
            .lock()
            .map_err(|_| AppError::Internal("fusion index lock poisoned".into()))?
            .fuse_existing_keyed(frame.lat, frame.lon, &trigger_source, &quorum_key, ts_ms);
        if let Some(outcome) = existing {
            let extra = json!({
                "ais140": {"imei": packet.imei, "vrn": packet.vrn, "alert_id": packet.alert_id,
                           "alert_label": alert_label(frame.alert_id), "speed_kmh": packet.speed_kmh,
                           "source_gateway": gateway, "raw_frame_hash": raw_frame_hash}
            });
            let detected_at_utc = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
            state.bus.publish(
                "incident.updated",
                Some(outcome.incident_id),
                json!({
                    "incident_id": outcome.incident_id,
                    "lat": outcome.lat,
                    "lon": outcome.lon,
                    "detected_at_utc": detected_at_utc,
                    "trigger_source": trigger_source,
                    "trigger_sources": outcome.trigger_sources,
                    "trigger_quorum_count": outcome.trigger_quorum_count,
                    "fused": true,
                    "status": "DETECTED",
                    "moi": extra.clone(),
                    "moi_vector": extra.clone(),
                    "detail": extra,
                }),
            );
            state.notifier.upsert_incident(json!({
                "incident_id": outcome.incident_id,
                "lat": outcome.lat,
                "lon": outcome.lon,
                "trigger_source": trigger_source,
                "trigger_sources": outcome.trigger_sources,
                "trigger_quorum_count": outcome.trigger_quorum_count,
                "fused": true,
                "moi": extra,
            }));
            fused = Some(outcome);
        }
    }
    let resp = Ais140IngestResponse {
        packet_id,
        packet_type: packet.packet_type.clone(),
        alert_id: frame.alert_id,
        alert_label: alert_label(frame.alert_id),
        fused_incident_id: fused.as_ref().map(|f| f.incident_id),
        parse_latency_us,
        raw_frame_hash,
        checksum_valid: frame.checksum_valid(),
        crash_alert: crash,
        trigger_quorum_count: fused.as_ref().map(|f| f.trigger_quorum_count),
        packet,
    };
    state.bus.publish(
        "ais140.packet",
        resp.fused_incident_id,
        json!({
            "packet_id": packet_id,
            "source_gateway": gateway,
            "vrn": resp.packet.vrn,
            "lat": resp.packet.lat,
            "lon": resp.packet.lon,
            "speed_kmh": resp.packet.speed_kmh,
            "alert_id": resp.alert_id,
            "alert_label": resp.alert_label,
            "gps_fix": frame.gps_fix,
            "checksum_valid": resp.checksum_valid,
            "packet": resp.packet,
        }),
    );
    Ok(resp)
}
