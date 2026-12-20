#![allow(clippy::unwrap_used, clippy::expect_used)]
//! API-12/13/14 + internal Merkle endpoints.

mod common;
use axum::http::StatusCode;
use chakadola_crypto::geohash;
use chakadola_crypto::ledger::{InclusionProof, verify_hex_proof};
use chakadola_crypto::rah_veer;
use chrono::{SecondsFormat, Utc};
use common::{app, assert_problem, call};
use ed25519_dalek::{Signer, SigningKey};
use serde_json::{Value, json};
use uuid::Uuid;

async fn handshake_body(app: &axum::Router, inc: Uuid, sk_b: &SigningKey) -> Value {
    let pk = hex::encode(sk_b.verifying_key().to_bytes());
    let gh = geohash::encode(20.048112, 85.471204, 7);
    let nonce = "qr-nonce-001";
    let ts = Utc::now().to_rfc3339_opts(SecondsFormat::Secs, true);
    let by_sig = hex::encode(
        sk_b.sign(format!("CHAKADOLA-RAHVEER-POA|v1|{inc}|{nonce}").as_bytes())
            .to_bytes(),
    );
    let emt = call(
        app,
        "POST",
        "/internal/rah-veer/demo-emt-sign",
        Some(json!({
            "incident_id": inc,
            "bystander_ephemeral_pubkey_hex": pk,
            "emt_unit_id": "OD-108-ALS-042",
            "handover_geohash7": gh,
            "handover_timestamp_utc": ts
        })),
    )
    .await
    .json();
    json!({"incident_id": inc, "bystander_ephemeral_pubkey_hex": pk, "emt_unit_id": "OD-108-ALS-042",
           "handover_geohash7": gh, "handover_timestamp_utc": ts, "bystander_nonce": nonce,
           "bystander_ed25519_sig": by_sig, "emt_ed25519_sig": emt["emt_ed25519_sig"]})
}

#[tokio::test]
async fn rah_veer_mint_claim_and_zero_pii() {
    let (app, _) = app();
    let inc = Uuid::new_v4();
    let sk_b = SigningKey::from_bytes(&[21; 32]);
    let body = handshake_body(&app, inc, &sk_b).await;
    let r = call(
        &app,
        "POST",
        "/api/v1/rah-veer/poa-handshake",
        Some(body.clone()),
    )
    .await;
    assert_eq!(
        r.status,
        StatusCode::CREATED,
        "{}",
        String::from_utf8_lossy(&r.bytes)
    );
    let tok = r.json();
    for k in [
        "poa_token_id",
        "incident_id",
        "ephemeral_pubkey_hash",
        "emt_unit_id",
        "handover_geohash7",
        "emt_ed25519_sig",
        "rah_veer_eligible",
        "claimed_via_pfms",
    ] {
        assert!(!tok[k].is_null(), "{k}");
    }
    assert_eq!(tok["merkle_leaf_index"], 0);
    assert!(!r.bytes.windows(64).any(|w| {
        w == body["bystander_ephemeral_pubkey_hex"]
            .as_str()
            .unwrap()
            .as_bytes()
    }));

    let mut pii = body.clone();
    pii["bystander_name"] = json!("Ramesh");
    assert_problem(
        &call(&app, "POST", "/api/v1/rah-veer/poa-handshake", Some(pii)).await,
        StatusCode::UNPROCESSABLE_ENTITY,
        "PII_FORBIDDEN",
    );
    let mut bad = body.clone();
    bad["bystander_nonce"] = json!("tampered");
    assert_problem(
        &call(&app, "POST", "/api/v1/rah-veer/poa-handshake", Some(bad)).await,
        StatusCode::UNAUTHORIZED,
        "BYSTANDER_SIGNATURE_INVALID",
    );

    // Duplicate handshake for the same ephemeral pubkey is rejected with 409 POA_ALREADY_MINTED.
    assert_problem(
        &call(
            &app,
            "POST",
            "/api/v1/rah-veer/poa-handshake",
            Some(body.clone()),
        )
        .await,
        StatusCode::CONFLICT,
        "POA_ALREADY_MINTED",
    );

    let nonce = "pfms-challenge-8842";
    let tok_uuid = Uuid::parse_str(tok["poa_token_id"].as_str().unwrap()).unwrap();
    let claim_msg = rah_veer::claim_message(&tok_uuid, nonce);
    let claim = json!({"poa_token_id": tok["poa_token_id"], "bystander_ephemeral_pubkey_hex": body["bystander_ephemeral_pubkey_hex"],
        "pfms_challenge_nonce": nonce, "challenge_ed25519_sig": hex::encode(sk_b.sign(claim_msg.as_bytes()).to_bytes())});
    let v = call(
        &app,
        "POST",
        "/api/v1/rah-veer/verify-claim",
        Some(claim.clone()),
    )
    .await
    .json();
    assert_eq!(v["verified"], true);
    assert_eq!(v["rah_veer_eligible"], true);
    assert_eq!(v["reward_amount_inr"], 25000);
    assert_eq!(
        v["pfms_settlement_attestation_jwt"]
            .as_str()
            .unwrap()
            .split('.')
            .count(),
        3
    );
    let again = call(
        &app,
        "POST",
        "/api/v1/rah-veer/verify-claim",
        Some(claim.clone()),
    )
    .await
    .json();
    assert_eq!(again["rah_veer_eligible"], false);
    let mut phone = claim.clone();
    phone["phone"] = json!("9999999999");
    assert_problem(
        &call(&app, "POST", "/api/v1/rah-veer/verify-claim", Some(phone)).await,
        StatusCode::UNPROCESSABLE_ENTITY,
        "PII_FORBIDDEN",
    );
    let missing_poa = {
        let mut m = claim.clone();
        m["poa_token_id"] = json!(Uuid::new_v4());
        m
    };
    assert_problem(
        &call(
            &app,
            "POST",
            "/api/v1/rah-veer/verify-claim",
            Some(missing_poa),
        )
        .await,
        StatusCode::NOT_FOUND,
        "NOT_FOUND",
    );

    // Rehydrate PoA token into a fresh router and verify claim works across restarts.
    let (fresh_app, _) = common::app();
    let mut unclaim = tok.clone();
    unclaim["claimed_via_pfms"] = json!(false);
    let reh_poa = call(
        &fresh_app,
        "POST",
        "/internal/rah-veer/rehydrate-poa",
        Some(json!({"tokens": [unclaim]})),
    )
    .await
    .json();
    assert_eq!(reh_poa["rehydrated_count"], 1);
    let v_after_restart = call(
        &fresh_app,
        "POST",
        "/api/v1/rah-veer/verify-claim",
        Some(claim),
    )
    .await
    .json();
    assert_eq!(v_after_restart["rah_veer_eligible"], true);
}

#[tokio::test]
async fn merkle_append_proof_pdf_and_leaves() {
    let (app, _) = app();
    let inc = Uuid::new_v4();
    for (i, et) in [
        "T0_CRASH_DETECTED",
        "T1_RAKSHAK_ARRIVED",
        "T2_108_DISPATCHED",
    ]
    .iter()
    .enumerate()
    {
        let r = call(
            &app,
            "POST",
            "/internal/merkle/append",
            Some(json!({"incident_id": inc, "event_type": et, "payload": {"i": i}})),
        )
        .await;
        assert_eq!(r.status, StatusCode::OK);
        let v = r.json();
        assert_eq!(v["leaf_index"], i);
        for k in [
            "payload_sha256",
            "prev_root_hash",
            "new_root_hash",
            "ed25519_node_sig",
        ] {
            assert!(v[k].is_string(), "{k}");
        }
    }
    assert_problem(
        &call(
            &app,
            "POST",
            "/internal/merkle/append",
            Some(json!({"incident_id": inc, "event_type": "T9", "payload": {}})),
        )
        .await,
        StatusCode::UNPROCESSABLE_ENTITY,
        "INVALID_EVENT_TYPE",
    );

    let p = call(
        &app,
        "GET",
        &format!("/api/v1/incidents/{inc}/merkle-proof"),
        None,
    )
    .await
    .json();
    assert_eq!(p["tree_size"], 3);
    assert_eq!(p["all_inclusion_proofs_verified"], true);
    assert!(
        p["bsa_sec63_pdf_url"]
            .as_str()
            .unwrap()
            .ends_with(&format!("/internal/merkle/{inc}/bsa63.pdf"))
    );
    let leaf = &p["leaves"][1];
    let proof = InclusionProof {
        leaf_index: 1,
        tree_size: 3,
        leaf_hash: leaf["leaf_hash"].as_str().unwrap().into(),
        audit_path: leaf["inclusion_proof"]["audit_path"]
            .as_array()
            .unwrap()
            .iter()
            .map(|h| h.as_str().unwrap().to_string())
            .collect(),
        root_hash: p["current_root_hash"].as_str().unwrap().into(),
        verified: false,
    };
    assert!(verify_hex_proof(&proof));
    assert_problem(
        &call(
            &app,
            "GET",
            &format!("/api/v1/incidents/{}/merkle-proof", Uuid::new_v4()),
            None,
        )
        .await,
        StatusCode::NOT_FOUND,
        "NOT_FOUND",
    );

    let pdf = call(
        &app,
        "GET",
        &format!("/internal/merkle/{inc}/bsa63.pdf"),
        None,
    )
    .await;
    assert_eq!(pdf.status, StatusCode::OK);
    assert_eq!(pdf.content_type, "application/pdf");
    assert!(pdf.bytes.starts_with(b"%PDF-1.4"));

    let l = call(
        &app,
        "GET",
        &format!("/internal/merkle/leaves?incident_id={inc}"),
        None,
    )
    .await
    .json();
    assert_eq!(l["count"], 3);
    let all = call(&app, "GET", "/internal/merkle/leaves", None)
        .await
        .json();
    assert_eq!(all["count"], 3);
    let k = call(&app, "GET", "/internal/node-pubkey", None)
        .await
        .json();
    assert_eq!(k["node_ed25519_pubkey_hex"], p["node_ed25519_pubkey"]);
    assert_eq!(k["dev_default_seed"], false);
    assert_eq!(p["consistency_from_t0"]["verified"], true);

    // Restart rehydration into a fresh router preserves exact root hash & BSA Sec 63 validity.
    let (fresh_app, _) = common::app();
    let stored_leaves = l["leaves"].clone();
    let reh = call(
        &fresh_app,
        "POST",
        "/internal/merkle/rehydrate",
        Some(json!({"incident_id": inc, "leaves": stored_leaves})),
    )
    .await;
    assert_eq!(reh.status, StatusCode::OK);
    let reh_json = reh.json();
    assert_eq!(reh_json["rehydrated_count"], 3);
    assert_eq!(reh_json["current_root_hash"], p["current_root_hash"]);
    // Idempotent second call appends nothing.
    let reh2 = call(
        &fresh_app,
        "POST",
        "/internal/merkle/rehydrate",
        Some(json!({"incident_id": inc, "leaves": l["leaves"]})),
    )
    .await
    .json();
    assert_eq!(reh2["rehydrated_count"], 0);
    assert_eq!(reh2["current_root_hash"], p["current_root_hash"]);
}

#[tokio::test]
async fn demo_emt_sign_and_unregistered_handshake_blocked_outside_sandbox() {
    let mut cfg = chakadola_router::Config::for_tests();
    cfg.dpi_adapter_mode = "production_nic".into();
    let seed = chakadola_router::seed::load(&cfg.seed_path).unwrap();
    let state =
        chakadola_router::AppState::new(cfg, &seed, chakadola_crypto::NodeKey::from_seed([12; 32]));
    let prod_app = chakadola_router::build_router(state);

    let sign_req = json!({
        "incident_id": Uuid::new_v4(),
        "bystander_ephemeral_pubkey_hex": "11".repeat(32),
        "emt_unit_id": "OD-108-ALS-042",
        "handover_geohash7": geohash::encode(20.048112, 85.471204, 7),
        "handover_timestamp_utc": "2026-12-18T14:58:12Z"
    });
    assert_problem(
        &call(
            &prod_app,
            "POST",
            "/internal/rah-veer/demo-emt-sign",
            Some(sign_req),
        )
        .await,
        StatusCode::FORBIDDEN,
        "SANDBOX_ONLY",
    );

    let (sandbox_app, _) = app();
    let sk_b = SigningKey::from_bytes(&[22; 32]);
    let hs_body = handshake_body(&sandbox_app, Uuid::new_v4(), &sk_b).await;
    assert_problem(
        &call(
            &prod_app,
            "POST",
            "/api/v1/rah-veer/poa-handshake",
            Some(hs_body),
        )
        .await,
        StatusCode::FORBIDDEN,
        "SANDBOX_ONLY",
    );
}
