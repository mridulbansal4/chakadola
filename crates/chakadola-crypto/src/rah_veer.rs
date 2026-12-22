//! Zero-PII Rah-Veer Proof-of-Assistance (E-10, API-12/13).
//!
//! Signed messages (UTF-8, `|`-separated, no trailing newline):
//! * Bystander QR:  `CHK-RAHVEER-QR-v1|{incident_id}|{pk_B_hex}|{geohash7}|{ts}` signed by `sk_B`,
//!   OR (PWA convention, used when the request carries `bystander_nonce`)
//!   `CHAKADOLA-RAHVEER-POA|v1|{incident_id}|{bystander_nonce}` signed by `sk_B`
//! * EMT countersign: `CHK-RAHVEER-POA-v1|{incident_id}|{sha256(pk_B)_hex}|{emt_unit_id}|{geohash7}|{ts}`
//!   signed by `sk_EMT`
//! * PFMS claim:    `CHK-RAHVEER-CLAIM-v1|{poa_token_id}|{pfms_challenge_nonce}`, signed by `sk_B`
//!
//! `ts` is the exact `handover_timestamp_utc` string sent by the client (empty if omitted).
//! Only `SHA-256(pk_B)` is persisted - never the raw key, and never name/phone/address.

use crate::merkle::sha256;
use crate::node_key::{NodeKey, verify_hex};
use ed25519_dalek::SigningKey;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

pub const REWARD_INR: u32 = 25_000;

#[must_use]
pub fn qr_message(incident_id: &Uuid, pk_b_hex: &str, geohash7: &str, ts: &str) -> String {
    format!(
        "CHK-RAHVEER-QR-v1|{incident_id}|{}|{geohash7}|{ts}",
        pk_b_hex.to_lowercase()
    )
}

#[must_use]
pub fn emt_message(
    incident_id: &Uuid,
    pk_b_hash: &str,
    emt_unit_id: &str,
    geohash7: &str,
    ts: &str,
) -> String {
    format!("CHK-RAHVEER-POA-v1|{incident_id}|{pk_b_hash}|{emt_unit_id}|{geohash7}|{ts}")
}

/// PWA-convention bystander message: `CHAKADOLA-RAHVEER-POA|v1|{incident_id}|{nonce}`.
#[must_use]
pub fn pwa_bystander_message(incident_id: &Uuid, nonce: &str) -> String {
    format!("CHAKADOLA-RAHVEER-POA|v1|{incident_id}|{nonce}")
}

/// Domain-separated PFMS claim message: `CHK-RAHVEER-CLAIM-v1|{poa_token_id}|{nonce}`.
#[must_use]
pub fn claim_message(poa_token_id: &Uuid, nonce: &str) -> String {
    format!("CHK-RAHVEER-CLAIM-v1|{poa_token_id}|{nonce}")
}

/// `SHA-256(pk_B)` as lowercase hex (hash of the 32 raw key bytes).
pub fn pubkey_hash_hex(pk_b_hex: &str) -> Result<String, String> {
    let bytes = hex::decode(pk_b_hex).map_err(|e| format!("pubkey not hex: {e}"))?;
    if bytes.len() != 32 {
        return Err("pubkey must be 32 bytes".into());
    }
    Ok(hex::encode(sha256(&bytes)))
}

/// Deterministic sandbox EMT key registry: `seed = SHA-256("CHAKADOLA-DEMO-EMT-v1|" + unit_id)`.
/// Stands in for the 108 EMAS tablet key registry in `sandbox_local` mode.
#[must_use]
pub fn demo_emt_key(emt_unit_id: &str) -> SigningKey {
    SigningKey::from_bytes(&sha256(
        format!("CHAKADOLA-DEMO-EMT-v1|{emt_unit_id}").as_bytes(),
    ))
}

/// API-12 request (openapi `RahVeerHandshakeRequest` + optional explicit EMT pubkey).
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct HandshakeRequest {
    pub incident_id: Uuid,
    pub bystander_ephemeral_pubkey_hex: String,
    pub emt_unit_id: String,
    pub handover_geohash7: String,
    #[serde(default)]
    pub handover_timestamp_utc: Option<String>,
    pub bystander_ed25519_sig: String,
    pub emt_ed25519_sig: String,
    #[serde(default)]
    pub emt_ed25519_pubkey_hex: Option<String>,
    /// If present, the bystander signature is checked over the PWA message format.
    #[serde(default)]
    pub bystander_nonce: Option<String>,
}

/// Openapi `GoodSamaritanPoAToken` + node countersignature.
#[derive(Debug, Clone, Deserialize, Serialize, PartialEq)]
pub struct PoaToken {
    pub poa_token_id: Uuid,
    pub incident_id: Uuid,
    pub ephemeral_pubkey_hash: String,
    pub emt_unit_id: String,
    pub emt_ed25519_pubkey_hex: String,
    pub handover_geohash7: String,
    pub handover_timestamp_utc: Option<String>,
    pub emt_ed25519_sig: String,
    pub node_ed25519_sig: String,
    pub rah_veer_eligible: bool,
    pub claimed_via_pfms: bool,
    pub minted_at_utc: String,
}

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum PoaError {
    #[error("invalid input: {0}")]
    Invalid(String),
    #[error("bystander signature over QR payload failed verification")]
    BadBystanderSig,
    #[error("EMT countersignature failed verification")]
    BadEmtSig,
}

/// Verify both signatures and mint a token against the deterministic sandbox EMT key registry (API-12).
pub fn mint(
    req: &HandshakeRequest,
    node: &NodeKey,
    now_rfc3339: &str,
) -> Result<PoaToken, PoaError> {
    let expected_emt_pk = hex::encode(demo_emt_key(&req.emt_unit_id).verifying_key().to_bytes());
    mint_with_emt_pubkey(req, &expected_emt_pk, node, now_rfc3339)
}

/// Verify both signatures against a server-verified EMT public key hex and mint a token.
pub fn mint_with_emt_pubkey(
    req: &HandshakeRequest,
    expected_emt_pk_hex: &str,
    node: &NodeKey,
    now_rfc3339: &str,
) -> Result<PoaToken, PoaError> {
    let pk_hash =
        pubkey_hash_hex(&req.bystander_ephemeral_pubkey_hex).map_err(PoaError::Invalid)?;
    if !crate::geohash::is_valid(&req.handover_geohash7, 7) {
        return Err(PoaError::Invalid(
            "handover_geohash7 must be a 7-char geohash".into(),
        ));
    }
    if req.emt_unit_id.trim().is_empty()
        || req.emt_unit_id.len() > 64
        || req.emt_unit_id.contains('|')
        || req.emt_unit_id.chars().any(char::is_control)
    {
        return Err(PoaError::Invalid(
            "emt_unit_id must be 1..64 printable chars without '|'".into(),
        ));
    }
    let ts = req.handover_timestamp_utc.clone().unwrap_or_default();
    if !ts.is_empty() {
        if ts.contains('|') {
            return Err(PoaError::Invalid(
                "handover_timestamp_utc must not contain '|'".into(),
            ));
        }
        let parsed_ts = chrono::DateTime::parse_from_rfc3339(&ts).map_err(|_| {
            PoaError::Invalid("handover_timestamp_utc must be valid RFC 3339".into())
        })?;
        if let Ok(now_dt) = chrono::DateTime::parse_from_rfc3339(now_rfc3339) {
            let skew_s = (now_dt.timestamp() - parsed_ts.timestamp()).abs();
            if skew_s > 120 {
                return Err(PoaError::Invalid(format!(
                    "handover_timestamp_utc clock skew {skew_s}s exceeds 120s window"
                )));
            }
        }
    }
    let pk_b = req.bystander_ephemeral_pubkey_hex.to_lowercase();
    let qr = match req.bystander_nonce.as_deref() {
        Some(n) => {
            if n.trim().is_empty()
                || n.len() > 256
                || n.contains('|')
                || n.chars().any(char::is_control)
            {
                return Err(PoaError::Invalid(
                    "bystander_nonce must be 1..256 printable chars without '|'".into(),
                ));
            }
            pwa_bystander_message(&req.incident_id, n)
        }
        None => qr_message(&req.incident_id, &pk_b, &req.handover_geohash7, &ts),
    };
    if !verify_hex(&pk_b, qr.as_bytes(), &req.bystander_ed25519_sig) {
        return Err(PoaError::BadBystanderSig);
    }
    let emt_pk = expected_emt_pk_hex.trim().to_lowercase();
    if let Some(ref supplied) = req.emt_ed25519_pubkey_hex
        && supplied.trim().to_lowercase() != emt_pk
    {
        return Err(PoaError::BadEmtSig);
    }
    let emt_msg = emt_message(
        &req.incident_id,
        &pk_hash,
        &req.emt_unit_id,
        &req.handover_geohash7,
        &ts,
    );
    if !verify_hex(&emt_pk, emt_msg.as_bytes(), &req.emt_ed25519_sig) {
        return Err(PoaError::BadEmtSig);
    }
    let poa_token_id = Uuid::new_v4();
    let node_msg = format!("CHK-RAHVEER-NODE-v1|{poa_token_id}|{emt_msg}");
    Ok(PoaToken {
        poa_token_id,
        incident_id: req.incident_id,
        ephemeral_pubkey_hash: pk_hash,
        emt_unit_id: req.emt_unit_id.clone(),
        emt_ed25519_pubkey_hex: emt_pk,
        handover_geohash7: req.handover_geohash7.clone(),
        handover_timestamp_utc: req.handover_timestamp_utc.clone(),
        emt_ed25519_sig: req.emt_ed25519_sig.to_lowercase(),
        node_ed25519_sig: node.sign_hex(node_msg.as_bytes()),
        rah_veer_eligible: true,
        claimed_via_pfms: false,
        minted_at_utc: now_rfc3339.to_string(),
    })
}

/// API-13 claim request.
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ClaimRequest {
    pub poa_token_id: Uuid,
    pub bystander_ephemeral_pubkey_hex: String,
    pub pfms_challenge_nonce: String,
    pub challenge_ed25519_sig: String,
    #[serde(default)]
    pub cmo_trauma_verified: Option<bool>,
}

/// Outcome of claim verification (no state mutation here).
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct ClaimOutcome {
    pub verified: bool,
    pub eligible: bool,
    pub reason: &'static str,
}

/// Verify possession of `sk_B` for the token's `SHA-256(pk_B)` and re-check the EMT signature.
#[must_use]
pub fn verify_claim(token: &PoaToken, req: &ClaimRequest) -> ClaimOutcome {
    let fail = |reason| ClaimOutcome {
        verified: false,
        eligible: false,
        reason,
    };
    if req.pfms_challenge_nonce.len() < 8 || req.pfms_challenge_nonce.len() > 256 {
        return fail("NONCE_LENGTH_OUT_OF_RANGE_8_256");
    }
    if req.pfms_challenge_nonce.contains('|')
        || req.pfms_challenge_nonce.chars().any(char::is_control)
    {
        return fail("NONCE_CONTAINS_FORBIDDEN_CHAR");
    }
    match pubkey_hash_hex(&req.bystander_ephemeral_pubkey_hex) {
        Ok(h) if h == token.ephemeral_pubkey_hash => {}
        _ => return fail("PUBKEY_HASH_MISMATCH"),
    }
    let ts = token.handover_timestamp_utc.clone().unwrap_or_default();
    let emt_msg = emt_message(
        &token.incident_id,
        &token.ephemeral_pubkey_hash,
        &token.emt_unit_id,
        &token.handover_geohash7,
        &ts,
    );
    if !verify_hex(
        &token.emt_ed25519_pubkey_hex,
        emt_msg.as_bytes(),
        &token.emt_ed25519_sig,
    ) {
        return fail("EMT_SIGNATURE_INVALID");
    }
    let msg = claim_message(&token.poa_token_id, &req.pfms_challenge_nonce);
    if !verify_hex(
        &req.bystander_ephemeral_pubkey_hex.to_lowercase(),
        msg.as_bytes(),
        &req.challenge_ed25519_sig,
    ) {
        return fail("CHALLENGE_SIGNATURE_INVALID");
    }
    if token.claimed_via_pfms {
        return ClaimOutcome {
            verified: true,
            eligible: false,
            reason: "ALREADY_CLAIMED",
        };
    }
    if !token.rah_veer_eligible {
        return ClaimOutcome {
            verified: true,
            eligible: false,
            reason: "TOKEN_NOT_ELIGIBLE",
        };
    }
    ClaimOutcome {
        verified: true,
        eligible: true,
        reason: "ELIGIBLE",
    }
}

/// Like [`verify_claim`], additionally verifying the node countersignature on `token`.
#[must_use]
pub fn verify_claim_with_node(
    token: &PoaToken,
    req: &ClaimRequest,
    node: &NodeKey,
) -> ClaimOutcome {
    let ts = token.handover_timestamp_utc.clone().unwrap_or_default();
    let emt_msg = emt_message(
        &token.incident_id,
        &token.ephemeral_pubkey_hash,
        &token.emt_unit_id,
        &token.handover_geohash7,
        &ts,
    );
    let node_msg = format!("CHK-RAHVEER-NODE-v1|{}|{emt_msg}", token.poa_token_id);
    if !verify_hex(
        &node.pubkey_hex(),
        node_msg.as_bytes(),
        &token.node_ed25519_sig,
    ) {
        return ClaimOutcome {
            verified: false,
            eligible: false,
            reason: "NODE_SIGNATURE_INVALID",
        };
    }
    verify_claim(token, req)
}

/// Compact EdDSA JWT (RFC 8037) attesting a PFMS settlement, signed by the node key.
#[must_use]
pub fn settlement_jwt(node: &NodeKey, token: &PoaToken, iat: i64) -> String {
    use base64::Engine;
    let b64 = base64::engine::general_purpose::URL_SAFE_NO_PAD;
    let pk = node.pubkey_hex();
    let kid = &pk[..16.min(pk.len())];
    let header_json = serde_json::json!({
        "alg": "EdDSA",
        "typ": "JWT",
        "kid": kid,
    });
    let header = b64.encode(header_json.to_string().as_bytes());
    let claims = serde_json::json!({
        "iss": "chakadola-node",
        "aud": "pfms-dbt-rah-veer",
        "sub": token.ephemeral_pubkey_hash,
        "poa_token_id": token.poa_token_id,
        "incident_id": token.incident_id,
        "reward_amount_inr": REWARD_INR,
        "scheme": "MoRTH Rah-Veer (Good Samaritan)",
        "iat": iat,
        "nbf": iat,
        "exp": iat.saturating_add(900),
        "jti": Uuid::new_v4(),
    });
    let body = b64.encode(claims.to_string().as_bytes());
    let signing_input = format!("{header}.{body}");
    let sig = b64.encode(node.sign(signing_input.as_bytes()).to_bytes());
    format!("{signing_input}.{sig}")
}

/// Verify an EdDSA `settlement_jwt` against `node_pubkey_hex` and time window `now_ts`.
pub fn verify_settlement_jwt(
    jwt: &str,
    node_pubkey_hex: &str,
    now_ts: i64,
) -> Result<serde_json::Value, String> {
    use base64::Engine;
    let b64 = base64::engine::general_purpose::URL_SAFE_NO_PAD;
    let parts: Vec<&str> = jwt.split('.').collect();
    if parts.len() != 3 {
        return Err("compact JWT must have 3 dot-separated segments".into());
    }
    let signing_input = format!("{}.{}", parts[0], parts[1]);
    let sig_bytes = b64
        .decode(parts[2])
        .map_err(|e| format!("invalid JWT signature base64url: {e}"))?;
    if !verify_hex(
        node_pubkey_hex,
        signing_input.as_bytes(),
        &hex::encode(sig_bytes),
    ) {
        return Err("EdDSA signature verification failed".into());
    }
    let hdr_bytes = b64
        .decode(parts[0])
        .map_err(|e| format!("invalid JWT header base64url: {e}"))?;
    let hdr: serde_json::Value =
        serde_json::from_slice(&hdr_bytes).map_err(|e| format!("invalid JWT header JSON: {e}"))?;
    if hdr.get("alg").and_then(serde_json::Value::as_str) != Some("EdDSA") {
        return Err("JWT alg must be EdDSA".into());
    }
    let body_bytes = b64
        .decode(parts[1])
        .map_err(|e| format!("invalid JWT claims base64url: {e}"))?;
    let claims: serde_json::Value =
        serde_json::from_slice(&body_bytes).map_err(|e| format!("invalid JWT claims JSON: {e}"))?;
    if claims.get("aud").and_then(serde_json::Value::as_str) != Some("pfms-dbt-rah-veer") {
        return Err("JWT aud mismatch".into());
    }
    let exp = claims
        .get("exp")
        .and_then(serde_json::Value::as_i64)
        .ok_or_else(|| "missing exp claim".to_string())?;
    let nbf = claims
        .get("nbf")
        .and_then(serde_json::Value::as_i64)
        .unwrap_or(0);
    if now_ts > exp || now_ts < nbf {
        return Err("JWT outside validity window".into());
    }
    Ok(claims)
}
