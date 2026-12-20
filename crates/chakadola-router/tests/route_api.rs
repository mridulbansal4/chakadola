#![allow(clippy::unwrap_used, clippy::expect_used)]
//! `/internal/route` solver scenarios + timing.

mod common;
use axum::http::StatusCode;
use chakadola_router::eta::model_minutes;
use chakadola_router::seed::{self, LatLon};
use chakadola_router::solver::model::{HospitalView, Severity};
use chakadola_router::solver::{SolveInput, solve};
use common::{app, assert_problem, call};
use serde_json::{Value, json};
use std::time::Instant;

fn airway_tbi() -> Value {
    json!({"p_tbi": 0.8, "p_hemorrhage": 0.3, "p_spine": 0.1, "iss_hat": 29, "airway_compromised": true, "entrapped": false})
}

#[tokio::test]
async fn health_ok() {
    let (app, _) = app();
    let r = call(&app, "GET", "/health", None).await;
    let v = r.json();
    assert_eq!(v["service"], "chakadola-router");
    assert_eq!(v["node_ed25519_pubkey"].as_str().unwrap().len(), 64);
}

#[tokio::test]
async fn airway_tbi_south_of_tangi_inserts_pitstop_and_beats_legacy() {
    let (app, _) = app();
    let id = uuid::Uuid::new_v4();
    let r = call(
        &app,
        "POST",
        "/internal/route",
        Some(json!({"incident_id": id, "lat": 19.88, "lon": 85.36, "severity": airway_tbi()})),
    )
    .await;
    assert_eq!(r.status, StatusCode::OK);
    let d = r.json();
    println!("{}", serde_json::to_string_pretty(&d).unwrap());
    for k in [
        "decision_id",
        "euclidean_nearest_hfr",
        "selected_optimal_hfr",
        "survival_prob_euclidean",
        "survival_prob_chakadola",
        "bypass_reasons",
        "soft_lock_expires_at",
        "solve_micros",
        "euclidean_eta_min",
        "chakadola_eta_min",
        "legacy_total_min",
        "chakadola_total_min",
        "route_polyline",
    ] {
        assert!(!d[k].is_null(), "missing {k}");
    }
    assert_eq!(
        d["euclidean_nearest_hfr"], "IN0410000214",
        "Tangi CHC is nearest"
    );
    assert_eq!(d["stabilize_pitstop_hfr"], "IN0410000214");
    assert_eq!(d["pitstop_hold_cap_seconds"], 480);
    let sel = d["selected_optimal_hfr"].as_str().unwrap();
    assert!(
        [
            "IN0410000009",
            "IN0410000022",
            "IN0410000047",
            "IN0410000041"
        ]
        .contains(&sel),
        "{sel}"
    );
    assert!(
        d["survival_prob_chakadola"].as_f64().unwrap()
            > d["survival_prob_euclidean"].as_f64().unwrap()
    );
    let reasons: Vec<&str> = d["bypass_reasons"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v.as_str().unwrap())
        .collect();
    assert!(
        reasons.iter().any(|r| r.contains("IN0410000182_CT_DOWN")),
        "{reasons:?}"
    );
    assert!(
        reasons
            .iter()
            .any(|r| r.starts_with("INSERTED_8MIN_AIRWAY_PITSTOP_IN0410000214"))
    );
    assert!(d["route_polyline"].as_array().unwrap().len() >= 3);
    assert!(d["solve_micros"].as_f64().unwrap() < 4000.0);
}

#[tokio::test]
async fn minor_injury_in_city_goes_to_nearest_capable_without_pitstop() {
    let (app, _) = app();
    let sev = json!({"p_tbi": 0.1, "p_hemorrhage": 0.1, "p_spine": 0.1, "iss_hat": 9, "airway_compromised": false});
    let r = call(&app, "POST", "/internal/route",
        Some(json!({"incident_id": uuid::Uuid::new_v4(), "lat": 20.30, "lon": 85.83, "severity": sev}))).await;
    let d = r.json();
    assert!(d["stabilize_pitstop_hfr"].is_null());
    assert_eq!(d["selected_optimal_hfr"], d["euclidean_nearest_hfr"]);
}

#[tokio::test]
async fn hemorrhage_route_soft_locks_two_o_neg_units() {
    let (app, _) = app();
    let sev = json!({"p_tbi": 0.1, "p_hemorrhage": 0.7, "p_spine": 0.0, "iss_hat": 20});
    let d = call(&app, "POST", "/internal/route",
        Some(json!({"incident_id": uuid::Uuid::new_v4(), "lat": 20.30, "lon": 85.83, "ambulance_unit_id": "OD-108-ALS-001", "severity": sev}))).await.json();
    assert_eq!(d["o_neg_units_soft_locked"], 2);
    assert_eq!(d["ambulance_unit_id"], "OD-108-ALS-001");
    let hs = call(&app, "GET", "/internal/hospitals", None).await.json();
    let h = hs
        .as_array()
        .unwrap()
        .iter()
        .find(|h| h["hfr_id"] == d["selected_optimal_hfr"])
        .unwrap();
    let total = h["blood_stock"]["o_neg_prbc_units"].as_u64().unwrap();
    assert_eq!(
        h["o_neg_available_after_softlocks"].as_u64().unwrap(),
        total - 2
    );
}

#[tokio::test]
async fn invalid_route_inputs_are_problem_json() {
    let (app, _) = app();
    let bad = json!({"incident_id": uuid::Uuid::new_v4(), "lat": 20.0, "lon": 85.0, "severity": {"p_tbi": 3.0}});
    assert_problem(
        &call(&app, "POST", "/internal/route", Some(bad)).await,
        StatusCode::UNPROCESSABLE_ENTITY,
        "INVALID_SEVERITY",
    );
    let r = call(&app, "POST", "/internal/route", Some(json!({"lat": 1}))).await;
    assert_problem(&r, StatusCode::UNPROCESSABLE_ENTITY, "INVALID_REQUEST_BODY");
}

#[test]
fn solve_timing_under_4ms() {
    let s = seed::load("data/seed/odisha_nh16.json").unwrap();
    let views: Vec<HospitalView> = s
        .hospitals
        .iter()
        .map(|h| {
            let b = s
                .blood_stock
                .iter()
                .find(|b| b.facility_id == h.hfr_id)
                .unwrap();
            HospitalView {
                hfr_id: h.hfr_id.clone(),
                name: h.name.clone(),
                tier: h.tpl_tier.clone(),
                lat: h.lat,
                lon: h.lon,
                pm_rahat_empanelled: h.pm_rahat_empanelled,
                ct_functional: h.ct_functional,
                neurosurgeon_on_call: h.neurosurgeon_on_call,
                ortho_on_call: h.ortho_on_call,
                ot_available: h.ot_available,
                ventilators_free: h.icu_ventilators_free,
                o_neg_units: b.o_neg_prbc_units,
                airway_bay_ready: h.airway_bay_ready,
                heartbeat_stale: false,
            }
        })
        .collect();
    let scene = LatLon {
        lat: 19.88,
        lon: 85.36,
    };
    let eta: Vec<f64> = views
        .iter()
        .map(|h| {
            model_minutes(
                scene,
                LatLon {
                    lat: h.lat,
                    lon: h.lon,
                },
            )
        })
        .collect();
    let sev = Severity {
        p_tbi: 0.8,
        p_hemorrhage: 0.85,
        p_spine: 0.4,
        iss_hat: 33.0,
        airway_compromised: true,
        entrapped: true,
        hemorrhage_severe: true,
    };
    let inp = SolveInput {
        severity: sev,
        scene,
        hospitals: &views,
        eta_scene_min: &eta,
        t_amb_scene_min: 9.0,
    };
    let n = 2000u32;
    let mut worst = 0f64;
    let t0 = Instant::now();
    for _ in 0..n {
        let t = Instant::now();
        let out = solve(&inp).unwrap();
        worst = worst.max(t.elapsed().as_secs_f64() * 1e6);
        assert!(out.best.p_surv > 0.0);
    }
    let mean = t0.elapsed().as_secs_f64() * 1e6 / f64::from(n);
    println!(
        "solve(): mean {mean:.1} us, worst {worst:.1} us over {n} runs (18 hospitals, pit-stop armed)"
    );
    assert!(mean < 4000.0, "mean solve {mean} us");
}

#[tokio::test]
async fn release_endpoint_drops_incident_soft_locks() {
    let (app, _) = app();
    let incident = uuid::Uuid::new_v4();
    let body = serde_json::json!({
        "incident_id": incident, "lat": 20.048, "lon": 85.471,
        "severity": {"p_tbi": 0.9, "p_hemorrhage": 0.9, "p_spine": 0.3, "iss_hat": 30.0,
                     "airway_compromised": true, "entrapped": false}
    });
    let r = call(&app, "POST", "/internal/route", Some(body)).await;
    assert_eq!(r.status, axum::http::StatusCode::OK);
    let dispatched_unit = r.json()["ambulance_unit_id"].as_str().unwrap().to_string();
    let ambs_during = call(&app, "GET", "/internal/ambulances", None).await.json();
    let unit_during = ambs_during
        .as_array()
        .unwrap()
        .iter()
        .find(|a| a["unit_id"] == dispatched_unit)
        .unwrap();
    assert_eq!(unit_during["status"], "DISPATCHED");
    let uri = format!("/internal/incidents/{incident}/release");
    let r = call(&app, "POST", &uri, None).await;
    assert_eq!(r.status, axum::http::StatusCode::OK);
    let rel = r.json();
    assert!(rel["soft_locks_released"].as_u64().unwrap_or(0) >= 1);
    assert!(rel["ambulances_released"].as_u64().unwrap_or(0) >= 1);
    let ambs_after = call(&app, "GET", "/internal/ambulances", None).await.json();
    let unit_after = ambs_after
        .as_array()
        .unwrap()
        .iter()
        .find(|a| a["unit_id"] == dispatched_unit)
        .unwrap();
    assert_eq!(unit_after["status"], "AVAILABLE");
}

#[tokio::test]
async fn entrapped_severe_hemorrhage_co_dispatches_veera_and_locks_four_o_neg() {
    let (app, _) = app();
    let incident = uuid::Uuid::new_v4();
    let body = json!({
        "incident_id": incident,
        "lat": 19.88,
        "lon": 85.36,
        "fire_smoke_flag": true,
        "severity": {
            "p_tbi": 0.4,
            "p_hemorrhage": 0.9,
            "p_spine": 0.3,
            "iss_hat": 28.0,
            "airway_compromised": false,
            "entrapped": true
        }
    });
    let r = call(&app, "POST", "/internal/route", Some(body)).await;
    assert_eq!(r.status, StatusCode::OK);
    let d = r.json();
    // Primary patient transport must be ALS/BLS, never VEERA; VEERA is co-dispatched in parallel.
    let amb = d["ambulance_unit_id"].as_str().unwrap();
    assert!(
        amb.starts_with("OD-108-ALS-"),
        "expected ALS unit, got {amb}"
    );
    assert_eq!(d["veera_dispatched"], true);
    let veera = d["veera_unit_id"].as_str().unwrap();
    assert!(
        veera.starts_with("OD-VEERA-"),
        "expected VEERA unit, got {veera}"
    );
    assert_eq!(d["o_neg_units_soft_locked"], 4);
    assert_eq!(d["stabilize_pitstop_hfr"], "IN0410000214");
}
