#![allow(clippy::unwrap_used, clippy::expect_used)]
//! Hospitals (API-07/08), blood (API-09), corridor (API-15) and Rakshak endpoints.

mod common;
use axum::http::StatusCode;
use common::{app, assert_problem, call};
use serde_json::json;
use uuid::Uuid;

#[tokio::test]
async fn hospitals_list_has_seed_state() {
    let (app, _) = app();
    let v = call(&app, "GET", "/internal/hospitals", None).await.json();
    let hs = v.as_array().unwrap();
    assert_eq!(hs.len(), 18);
    assert!(hs[0]["last_heartbeat_at"].is_string());
    assert!(hs[0]["blood_stock"]["o_neg_prbc_units"].is_u64());
}

#[tokio::test]
async fn tpl_heartbeat_updates_and_logs_diversion() {
    let (app, _) = app();
    let body = json!({"ct_functional": false, "neurosurgeon_on_call": true, "ortho_on_call": true,
                      "icu_ventilators_free": 6, "ot_available": true, "shift_nurse_or_cmo_code": "CMO-7"});
    let r = call(
        &app,
        "POST",
        "/api/v1/hospitals/IN0410000009/tpl-heartbeat",
        Some(body.clone()),
    )
    .await;
    assert_eq!(r.status, StatusCode::OK);
    let v = r.json();
    assert_eq!(v["ct_functional"], false);
    assert_eq!(v["diversion_logged"], true);
    assert_eq!(v["lost_capabilities"], json!(["CT_DOWN"]));
    assert!(v["diversion_merkle_root_hash"].is_string());
    let leaves = call(&app, "GET", "/internal/merkle/leaves", None)
        .await
        .json();
    assert!(
        leaves["leaves"]
            .as_array()
            .unwrap()
            .iter()
            .any(|l| l["event_type"] == "HOSPITAL_DIVERSION_LOGGED"),
        "HOSPITAL_DIVERSION_LOGGED must be committed to Merkle ledger"
    );
    for k in [
        "hfr_id",
        "name",
        "district",
        "pm_rahat_empanelled",
        "tpl_tier",
        "neurosurgeon_on_call",
        "ortho_on_call",
        "icu_ventilators_free",
        "ot_available",
        "last_heartbeat_at",
    ] {
        assert!(!v[k].is_null(), "{k}");
    }
    assert_problem(
        &call(
            &app,
            "POST",
            "/api/v1/hospitals/NOPE/tpl-heartbeat",
            Some(body),
        )
        .await,
        StatusCode::NOT_FOUND,
        "NOT_FOUND",
    );
    let neg = json!({"ct_functional": true, "neurosurgeon_on_call": true, "ortho_on_call": true, "icu_ventilators_free": -1, "ot_available": true});
    assert_problem(
        &call(
            &app,
            "POST",
            "/api/v1/hospitals/IN0410000009/tpl-heartbeat",
            Some(neg),
        )
        .await,
        StatusCode::UNPROCESSABLE_ENTITY,
        "INVALID_REQUEST_BODY",
    );
}

#[tokio::test]
async fn pre_alert_soft_locks_and_appends_merkle_leaf() {
    let (app, _) = app();
    let inc = Uuid::new_v4();
    let req = json!({"incident_id": inc, "decision_id": Uuid::new_v4(), "ambulance_unit_id": "OD-108-ALS-001",
                     "role": "DEFINITIVE_TRAUMA_CENTRE", "reserve_o_neg_units": 2,
                     "mist": {"mechanism": "2W vs truck, 60 km/h", "injuries": "head", "signs": "GCS 7", "treatment": "c-collar"}});
    let r = call(
        &app,
        "POST",
        "/api/v1/hospitals/IN0410000009/pre-alert",
        Some(req),
    )
    .await;
    assert_eq!(r.status, StatusCode::CREATED);
    let v = r.json();
    assert_eq!(v["o_neg_units_reserved"], 2);
    assert_eq!(v["merkle_leaf_index"], 0);
    assert!(v["mist_er_brief"].as_str().unwrap().contains("GCS 7"));
    assert!(v["soft_lock_id"].as_str().unwrap().starts_with("SL-"));
    assert!(v["expires_at_utc"].is_string());
    let greedy = json!({"incident_id": Uuid::new_v4(), "decision_id": Uuid::new_v4(), "ambulance_unit_id": "X",
                        "role": "DEFINITIVE_TRAUMA_CENTRE", "reserve_o_neg_units": 999});
    assert_problem(
        &call(
            &app,
            "POST",
            "/api/v1/hospitals/IN0410000009/pre-alert",
            Some(greedy),
        )
        .await,
        StatusCode::CONFLICT,
        "O_NEG_INSUFFICIENT",
    );
    let chc_def = json!({"incident_id": Uuid::new_v4(), "decision_id": Uuid::new_v4(), "ambulance_unit_id": "X", "role": "DEFINITIVE_TRAUMA_CENTRE", "reserve_ventilator": false});
    assert_problem(
        &call(
            &app,
            "POST",
            "/api/v1/hospitals/IN0410000214/pre-alert",
            Some(chc_def),
        )
        .await,
        StatusCode::CONFLICT,
        "TIER_INSUFFICIENT_CHC",
    );
    // Explicit CMO override on pre-alert (e.g. 4 -> 1 O-neg, reserve_ventilator: false) is honored.
    let override_req = json!({
        "incident_id": inc,
        "decision_id": Uuid::new_v4(),
        "ambulance_unit_id": "OD-108-ALS-001",
        "role": "DEFINITIVE_TRAUMA_CENTRE",
        "reserve_o_neg_units": 1,
        "reserve_ventilator": false
    });
    let ov = call(
        &app,
        "POST",
        "/api/v1/hospitals/IN0410000009/pre-alert",
        Some(override_req),
    )
    .await
    .json();
    assert_eq!(ov["o_neg_units_reserved"], 1);
    assert_eq!(ov["ventilator_reserved"], false);

    // LEVEL_4_CHC heartbeat clamps CT/Neuro/OT/vents to false/0.
    let chc_hb = call(
        &app,
        "POST",
        "/api/v1/hospitals/IN0410000214/tpl-heartbeat",
        Some(json!({"ct_functional": true, "neurosurgeon_on_call": true, "ortho_on_call": true, "icu_ventilators_free": 4, "ot_available": true})),
    )
    .await
    .json();
    assert_eq!(chc_hb["ct_functional"], false);
    assert_eq!(chc_hb["neurosurgeon_on_call"], false);
    assert_eq!(chc_hb["ot_available"], false);
    assert_eq!(chc_hb["icu_ventilators_free"], 0);
    let pit = json!({"incident_id": Uuid::new_v4(), "decision_id": Uuid::new_v4(), "ambulance_unit_id": "X", "role": "PITSTOP_8MIN_AIRWAY"});
    assert_eq!(
        call(
            &app,
            "POST",
            "/api/v1/hospitals/IN0410000214/pre-alert",
            Some(pit)
        )
        .await
        .status,
        StatusCode::CREATED
    );
    let bad_role = json!({"incident_id": Uuid::new_v4(), "decision_id": Uuid::new_v4(), "ambulance_unit_id": "X", "role": "SPA"});
    assert_problem(
        &call(
            &app,
            "POST",
            "/api/v1/hospitals/IN0410000214/pre-alert",
            Some(bad_role),
        )
        .await,
        StatusCode::UNPROCESSABLE_ENTITY,
        "INVALID_ROLE",
    );
}

#[tokio::test]
async fn blood_search_sorted_filtered_and_signed() {
    let (app, _) = app();
    let q = json!({"lat": 20.2961, "lon": 85.8245, "radius_km": 45, "blood_groups": ["O_NEG"], "min_units": 3});
    let r = call(&app, "POST", "/api/v1/uhi/blood-stock/search", Some(q)).await;
    assert_eq!(r.status, StatusCode::OK);
    let v = r.json();
    assert_eq!(v["beckn_domain"], "nic2008:86906");
    assert!(v["beckn_transaction_id"].is_string());
    let f = v["facilities"].as_array().unwrap();
    assert!(!f.is_empty());
    let d: Vec<f64> = f
        .iter()
        .map(|x| x["distance_km"].as_f64().unwrap())
        .collect();
    assert!(d.windows(2).all(|w| w[0] <= w[1]));
    assert!(
        f.iter()
            .all(|x| x["o_neg_prbc_units"].as_u64().unwrap() >= 3)
    );
    for k in [
        "facility_id",
        "a_pos_prbc",
        "b_pos_prbc",
        "ffp_units",
        "synced_at",
    ] {
        assert!(!f[0][k].is_null(), "{k}");
    }
    let ffp_resp = call(
        &app,
        "POST",
        "/api/v1/uhi/blood-stock/search",
        Some(json!({"lat": 20.2961, "lon": 85.8245, "radius_km": 45, "blood_groups": ["O_NEG"], "component": "FFP", "min_units": 2})),
    )
    .await
    .json();
    let ffp_facs = ffp_resp["facilities"].as_array().unwrap();
    assert!(!ffp_facs.is_empty());
    assert!(ffp_facs[0]["matched_units"]["UNGROUPED_FFP"].is_u64());
    assert!(ffp_facs[0]["matched_units"].get("O_NEG").is_none());

    let bad = json!({"lat": 20.0, "lon": 85.0, "radius_km": 45, "blood_groups": ["Z_POS"]});
    assert_problem(
        &call(&app, "POST", "/api/v1/uhi/blood-stock/search", Some(bad)).await,
        StatusCode::UNPROCESSABLE_ENTITY,
        "INVALID_BLOOD_GROUP",
    );
    assert_problem(
        &call(
            &app,
            "POST",
            "/api/v1/uhi/blood-stock/search",
            Some(json!({"lat": 95.0, "lon": 85.0, "radius_km": 45, "blood_groups": ["O_NEG"]})),
        )
        .await,
        StatusCode::UNPROCESSABLE_ENTITY,
        "INVALID_COORDINATES",
    );
}

#[tokio::test]
async fn corridor_preempt_bounded_lease() {
    let (app, _) = app();
    let inc = Uuid::new_v4();
    let req = |amb: &str, d: f64, ttl: u32| {
        json!({"ambulance_id": amb, "incident_id": inc, "junction_id": "BBSR-ATCS-KHANDAGIRI-J04",
        "distance_to_junction_meters": d, "phase_requested": "NB_THROUGH_GREEN_EXT", "ttl_seconds": ttl})
    };
    let r = call(
        &app,
        "POST",
        "/api/v1/corridor/preempt",
        Some(req("OD-108-ALS-042", 285.0, 45)),
    )
    .await;
    assert_eq!(r.status, StatusCode::CREATED);
    let v = r.json();
    for k in [
        "lease_id",
        "ambulance_id",
        "junction_id",
        "phase_requested",
        "granted_at",
        "ttl_seconds",
    ] {
        assert!(!v[k].is_null(), "{k}");
    }
    assert_eq!(v["atcs_command"], "GREEN_EXTENSION_REQUEST");
    assert_eq!(v["plc_conflict_interlock_verified"], true);
    let veera_lease = call(
        &app,
        "POST",
        "/api/v1/corridor/preempt",
        Some(json!({
            "ambulance_id": "OD-108-ALS-042",
            "incident_id": inc,
            "junction_id": "BBSR-ATCS-JAYDEV-VIHAR-J05",
            "distance_to_junction_meters": 210.0,
            "phase_requested": "NB_THROUGH_GREEN_EXT",
            "ttl_seconds": 45,
            "entrapped": true
        })),
    )
    .await
    .json();
    assert!(
        veera_lease["veera_unit_id"]
            .as_str()
            .unwrap()
            .starts_with("OD-VEERA-")
    );
    assert_problem(
        &call(
            &app,
            "POST",
            "/api/v1/corridor/preempt",
            Some(req(&"A".repeat(65), 100.0, 45)),
        )
        .await,
        StatusCode::UNPROCESSABLE_ENTITY,
        "INVALID_FIELD_LENGTH",
    );
    assert_problem(
        &call(
            &app,
            "POST",
            "/api/v1/corridor/preempt",
            Some(req("OD-108-ALS-007", 100.0, 45)),
        )
        .await,
        StatusCode::CONFLICT,
        "JUNCTION_LEASE_HELD",
    );
    assert_problem(
        &call(
            &app,
            "POST",
            "/api/v1/corridor/preempt",
            Some(req("A", 450.0, 45)),
        )
        .await,
        StatusCode::UNPROCESSABLE_ENTITY,
        "OUTSIDE_300M_LOOKAHEAD",
    );
    assert_problem(
        &call(
            &app,
            "POST",
            "/api/v1/corridor/preempt",
            Some(req("A", 100.0, 91)),
        )
        .await,
        StatusCode::UNPROCESSABLE_ENTITY,
        "TTL_OUT_OF_BOUNDS",
    );
    let mut unknown = req("A", 10.0, 30);
    unknown["junction_id"] = json!("MARS-J99");
    assert_problem(
        &call(&app, "POST", "/api/v1/corridor/preempt", Some(unknown)).await,
        StatusCode::NOT_FOUND,
        "NOT_FOUND",
    );
    let j = call(&app, "GET", "/internal/corridor/junctions", None)
        .await
        .json();
    assert_eq!(j["junctions"].as_array().unwrap().len(), 8);
    let la = call(
        &app,
        "POST",
        "/internal/corridor/lookahead",
        Some(json!({"lat": 20.2575, "lon": 85.7770})),
    )
    .await
    .json();
    assert_eq!(
        la["junctions"][0]["junction_id"],
        "BBSR-ATCS-KHANDAGIRI-J04"
    );
    assert_problem(
        &call(
            &app,
            "POST",
            "/internal/corridor/lookahead",
            Some(json!({"lat": -91.0, "lon": 85.7770})),
        )
        .await,
        StatusCode::BAD_REQUEST,
        "INVALID_COORDINATES",
    );
}

#[tokio::test]
async fn rakshak_nearest_active_with_pwa_link() {
    let (app, state) = app();
    let target = state
        .rakshaks
        .rakshaks
        .iter()
        .find(|r| r.active_status == "ACTIVE")
        .unwrap()
        .clone();
    let inc = Uuid::new_v4();
    let r = call(&app, "POST", "/internal/rakshaks/nearest", Some(json!({"lat": target.lat, "lon": target.lon,
        "incident_id": inc, "radius_meters": 1500, "max_responders": 3, "preferred_languages": ["or", "hi"]}))).await;
    assert_eq!(r.status, StatusCode::OK);
    let v = r.json();
    assert!(v["mobilized_count"].as_u64().unwrap() >= 1);
    let resp = v["responders"].as_array().unwrap();
    assert!(resp.len() <= 3 && resp.iter().all(|x| x["active_status"] == "ACTIVE"));
    assert!(
        resp.iter()
            .any(|x| x["rakshak_id"] == target.rakshak_id.as_str())
    );
    let url = v["zero_login_pwa_url"].as_str().unwrap();
    assert!(url.starts_with("http://localhost:3001/r/") && url.contains(&inc.to_string()));
    assert_problem(
        &call(
            &app,
            "POST",
            "/internal/rakshaks/nearest",
            Some(json!({"lat": 20.0, "lon": 85.0, "radius_meters": 10})),
        )
        .await,
        StatusCode::UNPROCESSABLE_ENTITY,
        "INVALID_RADIUS",
    );
    assert_problem(
        &call(
            &app,
            "POST",
            "/internal/rakshaks/nearest",
            Some(json!({"lat": 20.0, "lon": 181.0, "radius_meters": 1500})),
        )
        .await,
        StatusCode::BAD_REQUEST,
        "INVALID_COORDINATES",
    );
}
