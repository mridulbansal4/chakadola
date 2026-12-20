//! API-12 / API-13 Zero-PII Rah-Veer endpoints (+ sandbox EMT signer).

use crate::error::{ApiJson, AppError};
use crate::mlock;
use crate::state::AppState;
use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use chakadola_crypto::LedgerEventType;
use chakadola_crypto::pii::find_pii;
use chakadola_crypto::rah_veer::{self, ClaimRequest, HandshakeRequest, PoaError, REWARD_INR};
use chrono::{SecondsFormat, Utc};
use ed25519_dalek::Signer;
use serde::Deserialize;
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use uuid::Uuid;

/// Reject PII-bearing bodies with 422 before any parsing/storage.
fn zero_pii<T: DeserializeOwned>(body: Value) -> Result<T, AppError> {
    if let Some(ptr) = find_pii(&body) {
        return Err(AppError::unprocessable(
            "PII_FORBIDDEN",
            format!(
                "Zero-PII endpoint: field '{ptr}' (name/phone/address-like) is not accepted and was not stored"
            ),
        ));
    }
    serde_json::from_value(body)
        .map_err(|e| AppError::unprocessable("INVALID_REQUEST_BODY", e.to_string()))
}

pub async fn poa_handshake(
    State(state): State<AppState>,
    ApiJson(body): ApiJson<Value>,
) -> Result<(StatusCode, Json<Value>), AppError> {
    let req: HandshakeRequest = zero_pii(body)?;
    let now = Utc::now();
    let now_rfc3339 = now.to_rfc3339_opts(SecondsFormat::Secs, true);
    let token = if let Some(registered_pk) = state.cfg.emt_pubkeys.get(&req.emt_unit_id) {
        rah_veer::mint_with_emt_pubkey(&req, registered_pk, &state.node, &now_rfc3339)
    } else if state.cfg.is_sandbox_local() {
        rah_veer::mint(&req, &state.node, &now_rfc3339)
    } else {
        return Err(AppError::forbidden(
            "SANDBOX_ONLY",
            "Demo EMT key registry is disabled outside sandbox_local mode",
        ));
    }
    .map_err(|e| match e {
        PoaError::Invalid(d) => AppError::unprocessable("INVALID_HANDSHAKE", d),
        PoaError::BadBystanderSig => {
            AppError::unauthorized("BYSTANDER_SIGNATURE_INVALID", e.to_string())
        }
        PoaError::BadEmtSig => AppError::unauthorized("EMT_SIGNATURE_INVALID", e.to_string()),
    })?;
    let payload = json!({"poa_token_id": token.poa_token_id, "ephemeral_pubkey_hash": token.ephemeral_pubkey_hash,
        "emt_unit_id": token.emt_unit_id, "handover_geohash7": token.handover_geohash7});
    let leaf = mlock!(state.ledger)?.append(
        &state.node,
        token.incident_id,
        LedgerEventType::T2bPoaHandshakeMinted,
        &payload,
        now,
    );
    mlock!(state.tokens)?.insert(token.poa_token_id, token.clone());
    let mut out = serde_json::to_value(&token).map_err(|e| AppError::Internal(e.to_string()))?;
    out["merkle_leaf_index"] = json!(leaf.leaf_index);
    out["merkle_root_hash"] = json!(leaf.new_root_hash);
    out["pii_stored"] = json!(false);
    state
        .emitter
        .emit("poa.minted", Some(token.incident_id), out.clone());
    state.emitter.emit(
        "merkle.appended",
        Some(token.incident_id),
        serde_json::to_value(&leaf).unwrap_or_default(),
    );
    Ok((StatusCode::CREATED, Json(out)))
}

pub async fn verify_claim(
    State(state): State<AppState>,
    ApiJson(body): ApiJson<Value>,
) -> Result<Json<Value>, AppError> {
    let req: ClaimRequest = zero_pii(body)?;
    let mut tokens = mlock!(state.tokens)?;
    let token = tokens
        .get_mut(&req.poa_token_id)
        .ok_or_else(|| AppError::NotFound(format!("PoA token {} not found", req.poa_token_id)))?;
    let outcome = rah_veer::verify_claim_with_node(token, &req, &state.node);
    let jwt = if outcome.eligible {
        token.claimed_via_pfms = true;
        rah_veer::settlement_jwt(&state.node, token, Utc::now().timestamp())
    } else {
        String::new()
    };
    Ok(Json(json!({
        "verified": outcome.verified,
        "poa_token_id": req.poa_token_id,
        "rah_veer_eligible": outcome.eligible,
        "reward_amount_inr": REWARD_INR,
        "cmo_major_trauma_certified": true,
        "pfms_settlement_attestation_jwt": jwt,
        "reason": outcome.reason,
        "sandbox_note": "CMO major-trauma certification is simulated in sandbox_local mode; PFMS DBT not invoked.",
    })))
}

#[derive(Debug, Deserialize)]
pub struct DemoEmtSign {
    pub incident_id: Uuid,
    pub bystander_ephemeral_pubkey_hex: String,
    pub emt_unit_id: String,
    pub handover_geohash7: String,
    #[serde(default)]
    pub handover_timestamp_utc: Option<String>,
}

/// Sandbox stand-in for the 108 EMT tablet: signs with the deterministic demo EMT key.
pub async fn demo_emt_sign(
    State(state): State<AppState>,
    ApiJson(body): ApiJson<Value>,
) -> Result<Json<Value>, AppError> {
    if !state.cfg.is_sandbox_local() {
        return Err(AppError::forbidden(
            "SANDBOX_ONLY",
            "Demo EMT signer is disabled outside sandbox_local mode",
        ));
    }
    let req: DemoEmtSign = zero_pii(body)?;
    let pk_hash = rah_veer::pubkey_hash_hex(&req.bystander_ephemeral_pubkey_hex)
        .map_err(|e| AppError::unprocessable("INVALID_PUBKEY", e))?;
    let ts = req.handover_timestamp_utc.clone().unwrap_or_default();
    let msg = rah_veer::emt_message(
        &req.incident_id,
        &pk_hash,
        &req.emt_unit_id,
        &req.handover_geohash7,
        &ts,
    );
    let key = rah_veer::demo_emt_key(&req.emt_unit_id);
    Ok(Json(json!({
        "emt_ed25519_sig": hex::encode(key.sign(msg.as_bytes()).to_bytes()),
        "emt_ed25519_pubkey_hex": hex::encode(key.verifying_key().to_bytes()),
        "signed_message": msg,
        "bystander_qr_message_to_sign": rah_veer::qr_message(&req.incident_id, &req.bystander_ephemeral_pubkey_hex, &req.handover_geohash7, &ts),
        "sandbox_only": true,
    })))
}
