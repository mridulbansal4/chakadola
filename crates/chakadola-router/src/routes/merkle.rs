//! Merkle ledger endpoints: append, API-14 proof, BSA 63 PDF, leaves, node pubkey.

use crate::error::{ApiJson, ApiPath, ApiQuery, AppError};
use crate::mlock;
use crate::state::AppState;
use axum::Json;
use axum::extract::State;
use axum::http::header;
use axum::response::{IntoResponse, Response};
use chakadola_crypto::LedgerEventType;
use chakadola_crypto::bsa63::{self, DeviceInfo};
use chrono::{SecondsFormat, Utc};
use serde::Deserialize;
use serde_json::{Value, json};
use std::time::Instant;
use uuid::Uuid;

#[derive(Debug, Deserialize)]
pub struct AppendRequest {
    pub incident_id: Uuid,
    pub event_type: String,
    #[serde(default)]
    pub payload: Value,
}

pub async fn append(
    State(state): State<AppState>,
    ApiJson(req): ApiJson<AppendRequest>,
) -> Result<Json<Value>, AppError> {
    let et: LedgerEventType = req.event_type.parse().map_err(|e: String| {
        let allowed: Vec<&str> = LedgerEventType::ALL.iter().map(|e| e.as_str()).collect();
        AppError::unprocessable(
            "INVALID_EVENT_TYPE",
            format!("{e}; allowed: {}", allowed.join(", ")),
        )
    })?;
    let leaf =
        mlock!(state.ledger)?.append(&state.node, req.incident_id, et, &req.payload, Utc::now());
    let v = serde_json::to_value(&leaf).map_err(|e| AppError::Internal(e.to_string()))?;
    state
        .emitter
        .emit("merkle.appended", Some(req.incident_id), v.clone());
    Ok(Json(v))
}

fn pdf_url(state: &AppState, id: &Uuid) -> String {
    format!(
        "{}/internal/merkle/{id}/bsa63.pdf",
        state.cfg.public_url.trim_end_matches('/')
    )
}

pub async fn proof(
    State(state): State<AppState>,
    ApiPath(id): ApiPath<Uuid>,
) -> Result<Json<Value>, AppError> {
    let ledger = mlock!(state.ledger)?;
    let leaves = ledger.leaves(&id);
    if leaves.is_empty() {
        return Err(AppError::NotFound(format!(
            "no ledger entries for incident {id}"
        )));
    }
    let proofs = ledger.proofs(&id);
    let url = pdf_url(&state, &id);
    let all_ok = proofs.iter().all(|p| p.verified);
    let leaves: Vec<Value> = leaves
        .into_iter()
        .zip(proofs)
        .map(|(l, p)| {
            let mut v = serde_json::to_value(&l).unwrap_or_default();
            v["bsa_sec63_cert_uri"] = json!(url);
            v["inclusion_proof"] = json!({"audit_path": p.audit_path, "tree_size": p.tree_size, "verified": p.verified});
            v
        })
        .collect();
    Ok(Json(json!({
        "incident_id": id,
        "tree_size": ledger.tree_size(&id),
        "current_root_hash": ledger.root_hex(&id),
        "node_ed25519_pubkey": state.node.pubkey_hex(),
        "bsa_sec63_pdf_url": url,
        "all_inclusion_proofs_verified": all_ok,
        "hash_scheme": "RFC6962_SHA256 (leaf 0x00 / node 0x01)",
        "leaves": leaves,
    })))
}

pub async fn bsa63_pdf(
    State(state): State<AppState>,
    ApiPath(id): ApiPath<Uuid>,
) -> Result<Response, AppError> {
    let device = DeviceInfo {
        device_id: state.cfg.device_id.clone(),
        software: format!(
            "chakadola-router {} (chakadola-crypto)",
            env!("CARGO_PKG_VERSION")
        ),
        ntp_sync_status:
            "NOT VERIFIED by this process (host clock assumed NTP-disciplined to samay1.nic.in)"
                .into(),
    };
    let generated = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
    let t0 = Instant::now();
    let cert = {
        let ledger = mlock!(state.ledger)?;
        bsa63::build(&ledger, &state.node, &id, &device, &generated)
    }
    .ok_or_else(|| AppError::NotFound(format!("no ledger entries for incident {id}")))?;
    let micros = t0.elapsed().as_micros().to_string();
    Ok((
        [
            (header::CONTENT_TYPE, "application/pdf".to_string()),
            (
                header::CONTENT_DISPOSITION,
                format!("inline; filename=\"bsa63-{id}.pdf\""),
            ),
            (
                header::HeaderName::from_static("x-generation-micros"),
                micros,
            ),
            (
                header::HeaderName::from_static("x-merkle-root"),
                cert.root_hash.clone(),
            ),
        ],
        cert.pdf,
    )
        .into_response())
}

#[derive(Debug, Deserialize)]
pub struct LeavesQuery {
    pub incident_id: Option<Uuid>,
}

pub async fn leaves(
    State(state): State<AppState>,
    ApiQuery(q): ApiQuery<LeavesQuery>,
) -> Result<Json<Value>, AppError> {
    let ledger = mlock!(state.ledger)?;
    let leaves = match q.incident_id {
        Some(id) => ledger.leaves(&id),
        None => ledger.all_leaves(),
    };
    Ok(Json(json!({"count": leaves.len(), "leaves": leaves})))
}

pub async fn node_pubkey(State(state): State<AppState>) -> Json<Value> {
    Json(json!({
        "node_ed25519_pubkey_hex": state.node.pubkey_hex(),
        "algorithm": "Ed25519",
        "dev_default_seed": state.node.is_dev_default(),
    }))
}
