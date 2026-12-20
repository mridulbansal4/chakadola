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
use chakadola_crypto::ledger::payload_sha256;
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

#[derive(Debug, Clone, Deserialize)]
pub struct RehydrateLeafItem {
    #[serde(default)]
    pub leaf_index: Option<u64>,
    pub event_type: String,
    #[serde(default)]
    pub payload_sha256: Option<String>,
    #[serde(default)]
    pub payload: Option<Value>,
    #[serde(default)]
    pub created_at_utc: Option<String>,
    #[serde(default)]
    pub ed25519_node_sig: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct RehydrateRequest {
    pub incident_id: Uuid,
    #[serde(default)]
    pub leaves: Option<Vec<RehydrateLeafItem>>,
    #[serde(default)]
    pub leaf_index: Option<u64>,
    #[serde(default)]
    pub event_type: Option<String>,
    #[serde(default)]
    pub payload_sha256: Option<String>,
    #[serde(default)]
    pub payload: Option<Value>,
    #[serde(default)]
    pub created_at_utc: Option<String>,
    #[serde(default)]
    pub ed25519_node_sig: Option<String>,
}

fn parse_event_type(raw: &str) -> Result<LedgerEventType, AppError> {
    raw.parse().map_err(|e: String| {
        let allowed: Vec<&str> = LedgerEventType::ALL.iter().map(|e| e.as_str()).collect();
        AppError::unprocessable(
            "INVALID_EVENT_TYPE",
            format!("{e}; allowed: {}", allowed.join(", ")),
        )
    })
}

/// `POST /internal/merkle/rehydrate` — idempotently replay pre-hashed E-12 leaves from PostGIS
/// into the in-memory RFC 6962 ledger after a router container restart, preserving exact roots.
pub async fn rehydrate(
    State(state): State<AppState>,
    ApiJson(req): ApiJson<RehydrateRequest>,
) -> Result<Json<Value>, AppError> {
    let mut items: Vec<RehydrateLeafItem> = if let Some(batch) = req.leaves {
        batch
    } else if let Some(et) = req.event_type {
        vec![RehydrateLeafItem {
            leaf_index: req.leaf_index,
            event_type: et,
            payload_sha256: req.payload_sha256,
            payload: req.payload,
            created_at_utc: req.created_at_utc,
            ed25519_node_sig: req.ed25519_node_sig,
        }]
    } else {
        return Err(AppError::unprocessable(
            "MISSING_REHYDRATE_LEAVES",
            "provide either `leaves` array or single-leaf `event_type` + `payload_sha256`",
        ));
    };
    if items.iter().all(|it| it.leaf_index.is_some()) {
        items.sort_by_key(|it| it.leaf_index.unwrap_or(0));
    }

    let mut rehydrated_count = 0usize;
    let mut ledger = mlock!(state.ledger)?;
    for item in items {
        let et = parse_event_type(&item.event_type)?;
        let cur_len = ledger.tree_size(&req.incident_id) as u64;
        if let Some(target_idx) = item.leaf_index
            && target_idx < cur_len
        {
            continue;
        }
        let p_hash = match item
            .payload_sha256
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            Some(h) => h.to_string(),
            None => payload_sha256(&item.payload.unwrap_or_else(|| json!({}))),
        };
        let created = item
            .created_at_utc
            .unwrap_or_else(|| Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true));
        ledger
            .append_prehashed(
                &state.node,
                req.incident_id,
                et,
                &p_hash,
                created,
                item.ed25519_node_sig.as_deref(),
            )
            .map_err(|e| AppError::unprocessable("INVALID_PAYLOAD_SHA256", e))?;
        rehydrated_count += 1;
    }

    let all_leaves = ledger.leaves(&req.incident_id);
    let size = ledger.tree_size(&req.incident_id);
    let root = ledger.root_hex(&req.incident_id).unwrap_or_default();
    let last = all_leaves.last().cloned();
    Ok(Json(json!({
        "incident_id": req.incident_id,
        "rehydrated_count": rehydrated_count,
        "tree_size": size,
        "current_root_hash": root,
        "new_root_hash": last.as_ref().map(|l| l.new_root_hash.clone()).unwrap_or(root),
        "prev_root_hash": last.as_ref().map(|l| l.prev_root_hash.clone()),
        "leaf_index": last.as_ref().map(|l| l.leaf_index),
        "leaf_hash": last.as_ref().map(|l| l.leaf_hash.clone()),
        "ed25519_node_sig": last.as_ref().map(|l| l.ed25519_node_sig.clone()),
        "leaves": all_leaves,
    })))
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
    let size = ledger.tree_size(&id);
    let consistency = ledger.consistency_proof(&id, 1, size);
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
        "tree_size": size,
        "current_root_hash": ledger.root_hex(&id),
        "node_ed25519_pubkey": state.node.pubkey_hex(),
        "bsa_sec63_pdf_url": url,
        "all_inclusion_proofs_verified": all_ok,
        "consistency_from_t0": consistency,
        "hash_scheme": "RFC6962_SHA256 (leaf 0x00 / node 0x01)",
        "leaves": leaves,
    })))
}

pub async fn bsa63_pdf(
    State(state): State<AppState>,
    ApiPath(id): ApiPath<Uuid>,
) -> Result<Response, AppError> {
    let ntp_sync_status = state.cfg.ntp_sync_status.clone().unwrap_or_else(|| {
        if state.cfg.is_sandbox_local() {
            "SANDBOX_HOST_CLOCK (OSDC production: chrony Stratum-1 sync to samay1.nic.in / samay2.nic.in)".into()
        } else {
            "CHRONY_DISCIPLINED (samay1.nic.in / samay2.nic.in NIC Stratum-1 NTP)".into()
        }
    });
    let device = DeviceInfo {
        device_id: state.cfg.device_id.clone(),
        software: format!(
            "chakadola-router {} (chakadola-crypto)",
            env!("CARGO_PKG_VERSION")
        ),
        ntp_sync_status,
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
