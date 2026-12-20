#![allow(clippy::unwrap_used, clippy::expect_used)]
//! Rah-Veer PoA end-to-end and BSA 63 PDF generation timing.

use chakadola_crypto::bsa63::{self, DeviceInfo};
use chakadola_crypto::rah_veer::{self, ClaimRequest, HandshakeRequest, PoaError};
use chakadola_crypto::{Ledger, LedgerEventType, NodeKey, geohash};
use chrono::Utc;
use ed25519_dalek::{Signer, SigningKey};
use std::time::Instant;
use uuid::Uuid;

fn handshake(incident: Uuid, sk_b: &SigningKey, unit: &str) -> HandshakeRequest {
    let pk_b = hex::encode(sk_b.verifying_key().to_bytes());
    let gh = geohash::encode(20.048112, 85.471204, 7);
    let ts = "2026-12-18T14:58:12Z".to_string();
    let qr = rah_veer::qr_message(&incident, &pk_b, &gh, &ts);
    let pk_hash = rah_veer::pubkey_hash_hex(&pk_b).unwrap();
    let emt = rah_veer::demo_emt_key(unit);
    let emt_msg = rah_veer::emt_message(&incident, &pk_hash, unit, &gh, &ts);
    HandshakeRequest {
        incident_id: incident,
        bystander_ephemeral_pubkey_hex: pk_b,
        emt_unit_id: unit.into(),
        handover_geohash7: gh,
        handover_timestamp_utc: Some(ts),
        bystander_ed25519_sig: hex::encode(sk_b.sign(qr.as_bytes()).to_bytes()),
        emt_ed25519_sig: hex::encode(emt.sign(emt_msg.as_bytes()).to_bytes()),
        emt_ed25519_pubkey_hex: None,
        bystander_nonce: None,
    }
}

#[test]
fn poa_mint_and_claim_round_trip() {
    let node = NodeKey::from_seed([9; 32]);
    let sk_b = SigningKey::from_bytes(&[42; 32]);
    let incident = Uuid::new_v4();
    let req = handshake(incident, &sk_b, "OD-108-ALS-042");
    let mut token = rah_veer::mint(&req, &node, "2026-12-18T15:00:00Z").unwrap();
    assert_eq!(token.ephemeral_pubkey_hash.len(), 64);
    let json = serde_json::to_string(&token).unwrap();
    assert!(
        !json.contains(&req.bystander_ephemeral_pubkey_hex),
        "raw pk_B must not be stored"
    );

    let nonce = "pfms-nonce-123456";
    let msg = rah_veer::claim_message(&token.poa_token_id, nonce);
    let claim = ClaimRequest {
        poa_token_id: token.poa_token_id,
        bystander_ephemeral_pubkey_hex: req.bystander_ephemeral_pubkey_hex.clone(),
        pfms_challenge_nonce: nonce.into(),
        challenge_ed25519_sig: hex::encode(sk_b.sign(msg.as_bytes()).to_bytes()),
        cmo_trauma_verified: None,
    };
    let ok = rah_veer::verify_claim(&token, &claim);
    assert!(ok.verified && ok.eligible);
    token.claimed_via_pfms = true;
    let again = rah_veer::verify_claim(&token, &claim);
    assert!(again.verified && !again.eligible);

    // Impostor key cannot claim.
    let impostor = SigningKey::from_bytes(&[43; 32]);
    let mut bad = claim.clone();
    bad.bystander_ephemeral_pubkey_hex = hex::encode(impostor.verifying_key().to_bytes());
    bad.challenge_ed25519_sig = hex::encode(impostor.sign(msg.as_bytes()).to_bytes());
    assert_eq!(
        rah_veer::verify_claim(&token, &bad).reason,
        "PUBKEY_HASH_MISMATCH"
    );

    let jwt = rah_veer::settlement_jwt(&node, &token, 1_800_000_000);
    let parts: Vec<&str> = jwt.split('.').collect();
    assert_eq!(parts.len(), 3);
    use base64::Engine;
    let claims: serde_json::Value = serde_json::from_slice(
        &base64::engine::general_purpose::URL_SAFE_NO_PAD
            .decode(parts[1])
            .unwrap(),
    )
    .unwrap();
    assert_eq!(claims["iat"], 1_800_000_000);
    assert_eq!(claims["exp"], 1_800_000_900);
    assert_eq!(claims["aud"], "pfms-dbt-rah-veer");
    assert!(claims["jti"].as_str().unwrap().len() >= 32);
    let verified_claims =
        rah_veer::verify_settlement_jwt(&jwt, &node.pubkey_hex(), 1_800_000_120).unwrap();
    assert_eq!(verified_claims["poa_token_id"], claims["poa_token_id"]);
    assert!(rah_veer::verify_settlement_jwt(&jwt, &node.pubkey_hex(), 1_800_000_905).is_err());
}

#[test]
fn poa_accepts_pwa_nonce_message_format() {
    let node = NodeKey::from_seed([9; 32]);
    let sk_b = SigningKey::from_bytes(&[77; 32]);
    let incident = Uuid::new_v4();
    let mut req = handshake(incident, &sk_b, "OD-108-ALS-003");
    let nonce = "b5f1c2d3";
    let msg = format!("CHAKADOLA-RAHVEER-POA|v1|{incident}|{nonce}");
    req.bystander_nonce = Some(nonce.into());
    req.bystander_ed25519_sig = hex::encode(sk_b.sign(msg.as_bytes()).to_bytes());
    assert!(rah_veer::mint(&req, &node, "t").is_ok());
    req.bystander_nonce = Some("other".into());
    assert_eq!(
        rah_veer::mint(&req, &node, "t"),
        Err(PoaError::BadBystanderSig)
    );
}

#[test]
fn claim_signature_is_domain_separated_and_blocks_qr_replay() {
    let node = NodeKey::from_seed([9; 32]);
    let sk_b = SigningKey::from_bytes(&[78; 32]);
    let req = handshake(Uuid::new_v4(), &sk_b, "OD-108-ALS-004");
    let token = rah_veer::mint(&req, &node, "t").unwrap();
    let nonce = "nonce-abcdef";
    let domain_msg = rah_veer::claim_message(&token.poa_token_id, nonce);
    assert!(domain_msg.starts_with("CHK-RAHVEER-CLAIM-v1|"));
    let claim = ClaimRequest {
        poa_token_id: token.poa_token_id,
        bystander_ephemeral_pubkey_hex: req.bystander_ephemeral_pubkey_hex.clone(),
        pfms_challenge_nonce: nonce.into(),
        challenge_ed25519_sig: hex::encode(sk_b.sign(domain_msg.as_bytes()).to_bytes()),
        cmo_trauma_verified: None,
    };
    assert!(rah_veer::verify_claim(&token, &claim).eligible);

    // Cross-protocol replay of QR payload + bystander_ed25519_sig from API-12 must fail!
    let qr_payload = rah_veer::qr_message(
        &req.incident_id,
        &req.bystander_ephemeral_pubkey_hex,
        &req.handover_geohash7,
        req.handover_timestamp_utc.as_deref().unwrap(),
    );
    let replay_claim = ClaimRequest {
        poa_token_id: token.poa_token_id,
        bystander_ephemeral_pubkey_hex: req.bystander_ephemeral_pubkey_hex.clone(),
        pfms_challenge_nonce: qr_payload,
        challenge_ed25519_sig: req.bystander_ed25519_sig.clone(),
        cmo_trauma_verified: None,
    };
    assert!(!rah_veer::verify_claim(&token, &replay_claim).verified);
}

#[test]
fn poa_rejects_bad_signatures() {
    let node = NodeKey::from_seed([9; 32]);
    let sk_b = SigningKey::from_bytes(&[5; 32]);
    let mut req = handshake(Uuid::new_v4(), &sk_b, "OD-108-ALS-001");
    req.emt_unit_id = "OD-108-ALS-999".into();
    assert_eq!(rah_veer::mint(&req, &node, "t"), Err(PoaError::BadEmtSig));
    let mut req2 = handshake(Uuid::new_v4(), &sk_b, "OD-108-ALS-001");
    req2.handover_geohash7 = "tf5zzzz".into();
    assert_eq!(
        rah_veer::mint(&req2, &node, "t"),
        Err(PoaError::BadBystanderSig)
    );

    // Caller-supplied arbitrary EMT pubkey cannot override demo_emt_key registry (SEC-02).
    let rogue_emt = SigningKey::from_bytes(&[99; 32]);
    let mut req3 = handshake(Uuid::new_v4(), &sk_b, "OD-108-ALS-001");
    let pk_hash = rah_veer::pubkey_hash_hex(&req3.bystander_ephemeral_pubkey_hex).unwrap();
    let emt_msg = rah_veer::emt_message(
        &req3.incident_id,
        &pk_hash,
        &req3.emt_unit_id,
        &req3.handover_geohash7,
        req3.handover_timestamp_utc.as_deref().unwrap(),
    );
    req3.emt_ed25519_pubkey_hex = Some(hex::encode(rogue_emt.verifying_key().to_bytes()));
    req3.emt_ed25519_sig = hex::encode(rogue_emt.sign(emt_msg.as_bytes()).to_bytes());
    assert_eq!(rah_veer::mint(&req3, &node, "t"), Err(PoaError::BadEmtSig));

    // Malformed non-RFC3339 handover_timestamp_utc is rejected (SEC-02/SEC-08).
    let mut req4 = handshake(Uuid::new_v4(), &sk_b, "OD-108-ALS-001");
    req4.handover_timestamp_utc = Some("not-a-valid-rfc3339-timestamp".into());
    assert!(matches!(
        rah_veer::mint(&req4, &node, "t"),
        Err(PoaError::Invalid(_))
    ));

    // Delimiter '|' injection in emt_unit_id or bystander_nonce is rejected.
    let mut req5 = handshake(Uuid::new_v4(), &sk_b, "OD-108-ALS-001");
    req5.emt_unit_id = "OD-108|INJECT".into();
    assert!(matches!(
        rah_veer::mint(&req5, &node, "t"),
        Err(PoaError::Invalid(_))
    ));

    // Stale handover_timestamp_utc (>120s skew) is rejected when now_rfc3339 is RFC 3339.
    let req6 = handshake(Uuid::new_v4(), &sk_b, "OD-108-ALS-001");
    assert!(matches!(
        rah_veer::mint(&req6, &node, "2026-12-18T15:10:00Z"),
        Err(PoaError::Invalid(_))
    ));
}

#[test]
fn bsa63_pdf_is_valid_and_fast() {
    let node = NodeKey::from_seed([3; 32]);
    let mut ledger = Ledger::new();
    let id = Uuid::new_v4();
    for (i, e) in LedgerEventType::ALL.iter().enumerate() {
        ledger.append(&node, id, *e, &serde_json::json!({"step": i}), Utc::now());
    }
    let device = DeviceInfo {
        device_id: "CHAKADOLA-NH16-KHORDHA-NODE-01".into(),
        software: "chakadola-router test".into(),
        ntp_sync_status: "UNVERIFIED (test)".into(),
    };
    let t0 = Instant::now();
    let cert = bsa63::build(&ledger, &node, &id, &device, "2026-12-18T15:00:00Z").unwrap();
    let elapsed = t0.elapsed();
    println!("BSA63 PDF: {} bytes in {:?}", cert.pdf.len(), elapsed);
    assert!(elapsed.as_millis() < 45, "PDF generation took {elapsed:?}");
    assert!(cert.pdf.starts_with(b"%PDF-1.4"));
    assert!(cert.pdf.ends_with(b"%%EOF\n"));
    let text = String::from_utf8_lossy(&cert.pdf);
    assert!(text.contains("samay1.nic.in"));
    assert!(text.contains("PART B"));
    assert!(text.contains(&cert.root_hash));
    assert!(!text.contains("<root>"));
    assert!(text.contains("/BaseFont /Courier"));
    assert!(text.contains("Page 1 of "));
    assert!(text.contains("Part A Deponent / Custodian Signature Block"));
    assert!(text.contains("Part B Expert / Certifying Verifier Block"));
    assert!(text.contains("/F3 6.8 Tf"));
    assert!(bsa63::build(&ledger, &node, &Uuid::new_v4(), &device, "x").is_none());
}
