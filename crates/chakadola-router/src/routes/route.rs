//! `POST /internal/route` — M-08 survival solver + 30-min soft-lock.

use crate::error::{ApiJson, ApiPath, AppError};
use crate::eta::{ETA_SOURCE_MODEL, ETA_SOURCE_OSRM, model_minutes};
use crate::seed::LatLon;
use crate::solver::model::{HospitalView, Severity, gate_failures};
use crate::solver::{SolveInput, pitstop, solve};
use crate::state::AppState;
use crate::world::{World, new_lock};
use crate::{corridor, geo, mlock, rlock, wlock};
use axum::Json;
use axum::extract::State;
use chrono::{DateTime, Duration, SecondsFormat, Utc};
use serde::Deserialize;
use serde_json::{Value, json};
use std::time::Instant;
use uuid::Uuid;

const MAX_DECISIONS: usize = 4_096;

#[derive(Debug, Deserialize)]
pub struct RouteRequest {
    pub incident_id: Uuid,
    pub lat: f64,
    pub lon: f64,
    #[serde(default)]
    pub ambulance_unit_id: Option<String>,
    pub severity: Severity,
    #[serde(default)]
    pub fire_smoke_flag: bool,
}

fn r1(x: f64) -> f64 {
    (x * 10.0).round() / 10.0
}
fn r4(x: f64) -> f64 {
    (x * 10_000.0).round() / 10_000.0
}

struct Snapshot {
    views: Vec<HospitalView>,
    nh16: Vec<LatLon>,
    amb: Option<(String, LatLon, &'static str)>,
}

fn build_views(w: &World, now: DateTime<Utc>, incident_id: Uuid) -> Vec<HospitalView> {
    w.hospitals
        .iter()
        .map(|hs| {
            let (o_neg, vents) = w.available(hs, now, Some(incident_id));
            HospitalView {
                hfr_id: hs.h.hfr_id.clone(),
                name: hs.h.name.clone(),
                tier: hs.h.tpl_tier.clone(),
                lat: hs.h.lat,
                lon: hs.h.lon,
                pm_rahat_empanelled: hs.h.pm_rahat_empanelled,
                ct_functional: hs.h.ct_functional,
                neurosurgeon_on_call: hs.h.neurosurgeon_on_call,
                ortho_on_call: hs.h.ortho_on_call,
                ot_available: hs.h.ot_available,
                ventilators_free: vents,
                o_neg_units: o_neg,
                airway_bay_ready: hs.h.airway_bay_ready,
                heartbeat_stale: now - hs.last_heartbeat_at > Duration::hours(8),
            }
        })
        .collect()
}

type AmbPick = Option<(String, LatLon, &'static str)>;
type VeeraPick = Option<(String, f64)>;

fn pick_units(w: &World, req: &RouteRequest, scene: LatLon) -> (AmbPick, VeeraPick) {
    let pos = |a: &crate::seed::Ambulance| LatLon {
        lat: a.lat,
        lon: a.lon,
    };
    let prefer_als = req.severity.airway_compromised
        || req.severity.needs_ventilator()
        || req.severity.needs_hemorrhage()
        || req.severity.iss_hat >= 16.0;
    let requested = req.ambulance_unit_id.as_deref().and_then(|id| {
        w.ambulances.iter().find(|a| {
            a.unit_id == id
                && a.unit_class != "VEERA"
                && w.is_unit_available_for(a, req.incident_id)
        })
    });
    let amb = match requested {
        Some(a) => Some((a.unit_id.clone(), pos(a), "REQUESTED_UNIT")),
        None => {
            let als_pick = if prefer_als {
                w.ambulances
                    .iter()
                    .filter(|a| {
                        w.is_unit_available_for(a, req.incident_id) && a.unit_class == "ALS"
                    })
                    .min_by(|a, b| {
                        geo::dist_m(scene, pos(a)).total_cmp(&geo::dist_m(scene, pos(b)))
                    })
                    .map(|a| (a.unit_id.clone(), pos(a), "NEAREST_AVAILABLE_ALS"))
            } else {
                None
            };
            als_pick.or_else(|| {
                w.ambulances
                    .iter()
                    .filter(|a| {
                        w.is_unit_available_for(a, req.incident_id)
                            && matches!(a.unit_class.as_str(), "ALS" | "BLS")
                    })
                    .min_by(|a, b| {
                        geo::dist_m(scene, pos(a)).total_cmp(&geo::dist_m(scene, pos(b)))
                    })
                    .map(|a| (a.unit_id.clone(), pos(a), "NEAREST_AVAILABLE"))
            })
        }
    };
    let veera = if req.severity.entrapped || req.fire_smoke_flag {
        w.ambulances
            .iter()
            .filter(|a| w.is_unit_available_for(a, req.incident_id) && a.unit_class == "VEERA")
            .min_by(|a, b| geo::dist_m(scene, pos(a)).total_cmp(&geo::dist_m(scene, pos(b))))
            .map(|a| (a.unit_id.clone(), r1(model_minutes(pos(a), scene))))
    } else {
        None
    };
    (amb, veera)
}

fn snapshot(state: &AppState, req: &RouteRequest, scene: LatLon) -> Result<Snapshot, AppError> {
    let now = Utc::now();
    let w = rlock!(state.world)?;
    let views = build_views(&w, now, req.incident_id);
    let (amb, _) = pick_units(&w, req, scene);
    Ok(Snapshot {
        views,
        nh16: w.nh16.clone(),
        amb,
    })
}

pub async fn route(
    State(state): State<AppState>,
    ApiJson(req): ApiJson<RouteRequest>,
) -> Result<Json<Value>, AppError> {
    if !req.lat.is_finite()
        || !req.lon.is_finite()
        || !(-90.0..=90.0).contains(&req.lat)
        || !(-180.0..=180.0).contains(&req.lon)
    {
        return Err(AppError::unprocessable(
            "INVALID_COORDINATES",
            "lat/lon out of range",
        ));
    }
    req.severity
        .validate()
        .map_err(|e| AppError::unprocessable("INVALID_SEVERITY", e))?;
    let t_total = Instant::now();
    let scene = LatLon {
        lat: req.lat,
        lon: req.lon,
    };
    let snap = snapshot(&state, &req, scene)?;
    let dests: Vec<LatLon> = snap
        .views
        .iter()
        .map(|h| LatLon {
            lat: h.lat,
            lon: h.lon,
        })
        .collect();
    let osrm = match &state.osrm {
        Some(c) => c.table_minutes(scene, &dests).await,
        None => None,
    };
    let eta_source = if osrm.is_some() {
        ETA_SOURCE_OSRM
    } else {
        ETA_SOURCE_MODEL
    };
    let eta: Vec<f64> =
        osrm.unwrap_or_else(|| dests.iter().map(|d| model_minutes(scene, *d)).collect());
    let mut t_amb = snap
        .amb
        .as_ref()
        .map_or(0.0, |(_, p, _)| model_minutes(*p, scene));

    let t_solve = Instant::now();
    let mut out = solve(&SolveInput {
        severity: req.severity,
        scene,
        hospitals: &snap.views,
        eta_scene_min: &eta,
        t_amb_scene_min: t_amb,
    })
    .ok_or_else(|| AppError::Internal("no hospitals loaded".into()))?;
    let mut solve_micros = t_solve.elapsed().as_secs_f64() * 1e6;

    let now = Utc::now();
    let (views_final, amb_final, veera_final, lock) = {
        let mut w = wlock!(state.world)?;
        w.prune_expired(now);
        w.release_incident(req.incident_id);
        let fresh_views = build_views(&w, now, req.incident_id);
        let (fresh_amb, fresh_veera) = pick_units(&w, &req, scene);
        let fresh_t_amb = fresh_amb
            .as_ref()
            .map_or(0.0, |(_, p, _)| model_minutes(*p, scene));
        let dest_contended = !out.no_capable_facility
            && !gate_failures(&fresh_views[out.best.dest], &req.severity).is_empty();
        let pit_contended = out
            .best
            .pit
            .is_some_and(|p| !pitstop::eligible_pit(&fresh_views[p], eta[p]));
        let amb_changed = fresh_amb.as_ref().map(|a| &a.0) != snap.amb.as_ref().map(|a| &a.0);
        if dest_contended || pit_contended || amb_changed {
            let t_re = Instant::now();
            t_amb = fresh_t_amb;
            out = solve(&SolveInput {
                severity: req.severity,
                scene,
                hospitals: &fresh_views,
                eta_scene_min: &eta,
                t_amb_scene_min: t_amb,
            })
            .ok_or_else(|| AppError::Internal("no hospitals loaded".into()))?;
            solve_micros += t_re.elapsed().as_secs_f64() * 1e6;
        }
        let dest = &fresh_views[out.best.dest];
        let pit = out.best.pit.map(|p| &fresh_views[p]);
        let o_neg_lock = if req.severity.severe_hemorrhage() {
            4.min(dest.o_neg_units)
        } else if req.severity.needs_hemorrhage() {
            2.min(dest.o_neg_units)
        } else {
            0
        };
        let vent_lock = req.severity.needs_ventilator() && dest.ventilators_free > 0;
        if let Some(p) = pit {
            w.upsert_lock(new_lock(
                &p.hfr_id,
                req.incident_id,
                "PITSTOP_8MIN_AIRWAY",
                0,
                false,
                now,
            ));
        }
        let lock = w.upsert_lock(new_lock(
            &dest.hfr_id,
            req.incident_id,
            "DEFINITIVE_TRAUMA_CENTRE",
            o_neg_lock,
            vent_lock,
            now,
        ));
        if let Some((ref uid, _, _)) = fresh_amb {
            w.assign_ambulance(uid, req.incident_id);
        }
        if let Some((ref vuid, _)) = fresh_veera {
            w.assign_ambulance(vuid, req.incident_id);
        }
        (fresh_views, fresh_amb, fresh_veera, lock)
    };
    let (best, euc, hs) = (&out.best, &out.euclid, &views_final);
    let dest = &hs[best.dest];
    let pit = best.pit.map(|p| &hs[p]);
    let mut waypoints = vec![scene];
    waypoints.extend(pit.map(|p| LatLon {
        lat: p.lat,
        lon: p.lon,
    }));
    waypoints.push(LatLon {
        lat: dest.lat,
        lon: dest.lon,
    });
    let polyline = geo::thread_route(&waypoints, &snap.nh16);
    let poly_ll: Vec<LatLon> = polyline
        .iter()
        .map(|p| LatLon {
            lat: p[0],
            lon: p[1],
        })
        .collect();
    let junctions: Vec<&str> = corridor::junctions_on_route(&poly_ll)
        .iter()
        .map(|j| j.junction_id)
        .collect();
    let decision = json!({
        "decision_id": Uuid::new_v4(),
        "incident_id": req.incident_id,
        "solver_latency_ms": solve_micros.round() / 1000.0,
        "solve_micros": solve_micros.round(),
        "total_compute_micros": (t_total.elapsed().as_secs_f64() * 1e6).round(),
        "candidates_evaluated": out.candidates_evaluated,
        "euclidean_nearest_hfr": hs[euc.dest].hfr_id,
        "euclidean_nearest_name": hs[euc.dest].name,
        "survival_prob_euclidean": r4(euc.p_surv),
        "euclidean_eta_min": r1(eta[euc.dest]),
        "legacy_total_min": r1(euc.t_def),
        "legacy_secondary_transfer_hfr": euc.transfer_to.map(|j| hs[j].hfr_id.clone()),
        "selected_optimal_hfr": dest.hfr_id,
        "selected_optimal_name": dest.name,
        "survival_prob_chakadola": r4(best.p_surv),
        "survival_gain_abs": r4(best.p_surv - euc.p_surv),
        "chakadola_eta_min": r1(best.scene_to_def),
        "chakadola_total_min": r1(best.t_def),
        "stabilize_pitstop_hfr": pit.map(|p| p.hfr_id.clone()),
        "stabilize_pitstop_name": pit.map(|p| p.name.clone()),
        "pitstop_hold_cap_seconds": pit.map(|_| pitstop::DWELL_CAP_SECONDS),
        "eta_pitstop_seconds": best.scene_to_pit.map(|m| (m * 60.0).round()),
        "eta_definitive_seconds": (best.scene_to_def * 60.0).round(),
        "bypass_reasons": out.reasons,
        "bypassed": out.bypassed,
        "no_fully_capable_facility": out.no_capable_facility,
        "soft_lock_id": lock.soft_lock_id,
        "soft_lock_expires_at": lock.expires_at.to_rfc3339_opts(SecondsFormat::Secs, true),
        "o_neg_units_soft_locked": lock.o_neg_units,
        "ventilator_soft_locked": lock.ventilator,
        "route_polyline": polyline,
        "corridor_junctions": junctions,
        "ambulance_unit_id": amb_final.as_ref().map(|a| a.0.clone()),
        "ambulance_assignment": amb_final.as_ref().map(|a| a.2),
        "ambulance_eta_to_scene_min": r1(t_amb),
        "veera_dispatched": veera_final.is_some(),
        "veera_unit_id": veera_final.as_ref().map(|v| v.0.clone()),
        "veera_eta_to_scene_min": veera_final.as_ref().map(|v| v.1),
        "eta_source": eta_source,
        "model_note": "Illustrative logistic survival model (uncalibrated, not clinically validated); ETA = haversine x1.35 at 50/65 km/h unless OSRM.",
    });
    {
        let mut decs = mlock!(state.decisions)?;
        if decs.len() >= MAX_DECISIONS
            && !decs.contains_key(&req.incident_id)
            && let Some(evict_id) = decs.keys().next().copied()
        {
            decs.remove(&evict_id);
        }
        decs.insert(req.incident_id, decision.clone());
    }
    state
        .emitter
        .emit("route.decided", Some(req.incident_id), decision.clone());
    Ok(Json(decision))
}

/// `POST /internal/incidents/{incident_id}/release` — drop every soft-lock held for an
/// incident (scenario finished, patient handed over, or replay complete).
pub async fn release(
    State(state): State<AppState>,
    ApiPath(incident_id): ApiPath<Uuid>,
) -> Result<Json<Value>, AppError> {
    let (released, ambulances_released) = {
        let mut w = wlock!(state.world)?;
        let before = w.soft_locks.len();
        let amb_released = w.release_incident(incident_id);
        (before - w.soft_locks.len(), amb_released)
    };
    mlock!(state.decisions)?.remove(&incident_id);
    Ok(Json(json!({
        "incident_id": incident_id,
        "soft_locks_released": released,
        "ambulances_released": ambulances_released,
    })))
}

pub async fn list_ambulances(State(state): State<AppState>) -> Result<Json<Vec<Value>>, AppError> {
    let now = Utc::now();
    let mut w = wlock!(state.world)?;
    w.prune_expired(now);
    Ok(Json(
        w.ambulances
            .iter()
            .map(|a| {
                json!({
                    "unit_id": a.unit_id,
                    "unit_class": a.unit_class,
                    "lat": a.lat,
                    "lon": a.lon,
                    "status": a.status,
                    "assigned_incident_id": w.ambulance_assignments.get(&a.unit_id),
                })
            })
            .collect(),
    ))
}
