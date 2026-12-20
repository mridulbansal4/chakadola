//! API-12 / API-13 Zero-PII Rah-Veer endpoints (+ sandbox EMT signer).

use crate::error::{ApiJson, AppError};
use crate::mlock;
use crate::state::AppState;
use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use chakadola_crypto::LedgerEventType;
use chakadola_crypto::geohash;
use chakadola_crypto::node_key::verify_hex;
use chakadola_crypto::pii::find_pii;
use chakadola_crypto::rah_veer::{
    self, ClaimRequest, HandshakeRequest, PoaError, PoaToken, REWARD_INR,
};
use chrono::{SecondsFormat, Utc};
use ed25519_dalek::Signer;
use serde::Deserialize;
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
use uuid::Uuid;

const MAX_TOKENS: usize = 8_192;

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
    {
        let tokens = mlock!(state.tokens)?;
        if tokens
            .values()
            .any(|t| t.ephemeral_pubkey_hash == token.ephemeral_pubkey_hash)
        {
            return Err(AppError::conflict(
                "POA_ALREADY_MINTED",
                "PoA token already minted for this ephemeral bystander public key",
            ));
        }
    }
    let payload = json!({"poa_token_id": token.poa_token_id, "ephemeral_pubkey_hash": token.ephemeral_pubkey_hash,
        "emt_unit_id": token.emt_unit_id, "handover_geohash7": token.handover_geohash7});
    let leaf = mlock!(state.ledger)?.append(
        &state.node,
        token.incident_id,
        LedgerEventType::T2bPoaHandshakeMinted,
        &payload,
        now,
    );
    {
        let mut tokens = mlock!(state.tokens)?;
        if tokens
            .values()
            .any(|t| t.ephemeral_pubkey_hash == token.ephemeral_pubkey_hash)
        {
            return Err(AppError::conflict(
                "POA_ALREADY_MINTED",
                "PoA token already minted for this ephemeral bystander public key",
            ));
        }
        if tokens.len() >= MAX_TOKENS
            && let Some(evict_id) = tokens
                .iter()
                .find(|(_, t)| t.claimed_via_pfms)
                .or_else(|| tokens.iter().next())
                .map(|(k, _)| *k)
        {
            tokens.remove(&evict_id);
        }
        tokens.insert(token.poa_token_id, token.clone());
    }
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
    let cmo_certified =
        outcome.verified && (state.cfg.is_sandbox_local() || req.cmo_trauma_verified == Some(true));
    let eligible = outcome.eligible && cmo_certified;
    let reason = if outcome.eligible && !cmo_certified {
        "CMO_TRAUMA_CERTIFICATION_PENDING"
    } else {
        outcome.reason
    };
    let jwt = if eligible {
        token.claimed_via_pfms = true;
        rah_veer::settlement_jwt(&state.node, token, Utc::now().timestamp())
    } else {
        String::new()
    };
    Ok(Json(json!({
        "verified": outcome.verified,
        "poa_token_id": req.poa_token_id,
        "rah_veer_eligible": eligible,
        "reward_amount_inr": REWARD_INR,
        "cmo_major_trauma_certified": cmo_certified,
        "pfms_settlement_attestation_jwt": jwt,
        "reason": reason,
        "sandbox_note": "CMO major-trauma certification is simulated in sandbox_local mode; PFMS DBT not invoked.",
    })))
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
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
    if !geohash::is_valid(&req.handover_geohash7, 7) {
        return Err(AppError::unprocessable(
            "INVALID_GEOHASH",
            "handover_geohash7 must be a valid 7-char geohash",
        ));
    }
    if req.emt_unit_id.trim().is_empty()
        || req.emt_unit_id.len() > 64
        || req.emt_unit_id.contains('|')
        || req.emt_unit_id.chars().any(char::is_control)
    {
        return Err(AppError::unprocessable(
            "INVALID_EMT_UNIT_ID",
            "emt_unit_id must be 1..64 printable chars without '|'",
        ));
    }
    let ts = req.handover_timestamp_utc.clone().unwrap_or_default();
    if !ts.is_empty() && (ts.contains('|') || chrono::DateTime::parse_from_rfc3339(&ts).is_err()) {
        return Err(AppError::unprocessable(
            "INVALID_TIMESTAMP",
            "handover_timestamp_utc must be valid RFC 3339 without '|'",
        ));
    }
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

#[derive(Debug, Clone, Deserialize)]
pub struct RehydratePoaItem {
    pub poa_token_id: Uuid,
    pub incident_id: Uuid,
    pub ephemeral_pubkey_hash: String,
    pub emt_unit_id: String,
    #[serde(default)]
    pub emt_ed25519_pubkey_hex: Option<String>,
    pub handover_geohash7: String,
    #[serde(default)]
    pub handover_timestamp_utc: Option<String>,
    pub emt_ed25519_sig: String,
    #[serde(default)]
    pub node_ed25519_sig: Option<String>,
    #[serde(default = "default_true")]
    pub rah_veer_eligible: bool,
    #[serde(default)]
    pub claimed_via_pfms: bool,
    #[serde(default)]
    pub minted_at_utc: Option<String>,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Deserialize)]
pub struct RehydratePoaRequest {
    #[serde(default)]
    pub tokens: Option<Vec<RehydratePoaItem>>,
    #[serde(flatten)]
    pub single: Option<RehydratePoaItem>,
}

/// `POST /internal/rah-veer/rehydrate-poa` — restore persisted E-10 PoA tokens after router restart.
pub async fn rehydrate_poa(
    State(state): State<AppState>,
    ApiJson(req): ApiJson<RehydratePoaRequest>,
) -> Result<Json<Value>, AppError> {
    let items: Vec<RehydratePoaItem> = if let Some(batch) = req.tokens {
        batch
    } else if let Some(one) = req.single {
        vec![one]
    } else {
        return Err(AppError::unprocessable(
            "MISSING_REHYDRATE_TOKENS",
            "provide `tokens` array or a single PoA token record",
        ));
    };
    let mut restored = 0usize;
    let mut store = mlock!(state.tokens)?;
    for item in items {
        if store.contains_key(&item.poa_token_id) {
            continue;
        }
        let emt_pk = item
            .emt_ed25519_pubkey_hex
            .filter(|s| !s.trim().is_empty())
            .or_else(|| state.cfg.emt_pubkeys.get(&item.emt_unit_id).cloned())
            .unwrap_or_else(|| {
                hex::encode(
                    rah_veer::demo_emt_key(&item.emt_unit_id)
                        .verifying_key()
                        .to_bytes(),
                )
            });
        let ts = item.handover_timestamp_utc.clone().unwrap_or_default();
        let emt_msg = rah_veer::emt_message(
            &item.incident_id,
            &item.ephemeral_pubkey_hash,
            &item.emt_unit_id,
            &item.handover_geohash7,
            &ts,
        );
        let node_msg = format!("CHK-RAHVEER-NODE-v1|{}|{emt_msg}", item.poa_token_id);
        let node_sig = match item
            .node_ed25519_sig
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            Some(sig) => {
                if !verify_hex(&state.node.pubkey_hex(), node_msg.as_bytes(), sig) {
                    return Err(AppError::unprocessable(
                        "INVALID_NODE_SIGNATURE",
                        format!(
                            "rehydrated token {} failed node Ed25519 signature verification",
                            item.poa_token_id
                        ),
                    ));
                }
                sig.to_lowercase()
            }
            None if state.cfg.is_sandbox_local() => state.node.sign_hex(node_msg.as_bytes()),
            None => {
                return Err(AppError::unprocessable(
                    "MISSING_NODE_SIGNATURE",
                    "node_ed25519_sig is required outside sandbox_local mode",
                ));
            }
        };
        let minted = item
            .minted_at_utc
            .unwrap_or_else(|| Utc::now().to_rfc3339_opts(SecondsFormat::Secs, true));
        store.insert(
            item.poa_token_id,
            PoaToken {
                poa_token_id: item.poa_token_id,
                incident_id: item.incident_id,
                ephemeral_pubkey_hash: item.ephemeral_pubkey_hash.to_lowercase(),
                emt_unit_id: item.emt_unit_id,
                emt_ed25519_pubkey_hex: emt_pk.to_lowercase(),
                handover_geohash7: item.handover_geohash7,
                handover_timestamp_utc: item.handover_timestamp_utc,
                emt_ed25519_sig: item.emt_ed25519_sig.to_lowercase(),
                node_ed25519_sig: node_sig,
                rah_veer_eligible: item.rah_veer_eligible,
                claimed_via_pfms: item.claimed_via_pfms,
                minted_at_utc: minted,
            },
        );
        restored += 1;
    }
    Ok(Json(json!({
        "rehydrated_count": restored,
        "total_tokens": store.len(),
    })))
}
