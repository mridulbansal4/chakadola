//! `GET /internal/hospitals`, API-07 TPL heartbeat, API-08 pre-alert soft-lock.

use crate::error::{ApiJson, ApiPath, AppError};
use crate::state::AppState;
use crate::world::{HospitalState, World, new_lock};
use crate::{mlock, rlock, wlock};
use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use chakadola_crypto::LedgerEventType;
use chrono::{DateTime, SecondsFormat, Utc};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

fn ts(t: DateTime<Utc>) -> String {
    t.to_rfc3339_opts(SecondsFormat::Secs, true)
}

/// Openapi `HospitalFacilityTPL` + blood + virtual (post-soft-lock) capacity.
pub fn hospital_json(w: &World, hs: &HospitalState, now: DateTime<Utc>) -> Value {
    let (o_neg, vents) = w.available(hs, now, None);
    let h = &hs.h;
    json!({
        "hfr_id": h.hfr_id, "name": h.name, "district": h.district, "lat": h.lat, "lon": h.lon,
        "pm_rahat_empanelled": h.pm_rahat_empanelled, "tpl_tier": h.tpl_tier, "kind": h.kind,
        "ct_functional": h.ct_functional, "neurosurgeon_on_call": h.neurosurgeon_on_call,
        "ortho_on_call": h.ortho_on_call, "icu_ventilators_free": h.icu_ventilators_free,
        "ot_available": h.ot_available, "airway_bay_ready": h.airway_bay_ready,
        "last_heartbeat_at": ts(hs.last_heartbeat_at),
        "blood_stock": {
            "facility_id": hs.blood.facility_id, "o_neg_prbc_units": hs.blood.o_neg_prbc_units,
            "a_pos_prbc": hs.blood.a_pos_prbc, "b_pos_prbc": hs.blood.b_pos_prbc,
            "ffp_units": hs.blood.ffp_units, "synced_at": ts(hs.blood_synced_at),
        },
        "o_neg_available_after_softlocks": o_neg,
        "icu_ventilators_available_after_softlocks": vents,
        "active_soft_locks": w.soft_locks.iter().filter(|l| l.hfr_id == h.hfr_id && l.expires_at > now).count(),
    })
}

pub async fn list(State(state): State<AppState>) -> Result<Json<Vec<Value>>, AppError> {
    let now = Utc::now();
    let w = rlock!(state.world)?;
    Ok(Json(
        w.hospitals
            .iter()
            .map(|hs| hospital_json(&w, hs, now))
            .collect(),
    ))
}

#[derive(Debug, Deserialize)]
pub struct HeartbeatInput {
    pub ct_functional: bool,
    pub neurosurgeon_on_call: bool,
    pub ortho_on_call: bool,
    pub icu_ventilators_free: u32,
    pub ot_available: bool,
    #[serde(default)]
    pub shift_nurse_or_cmo_code: Option<String>,
    #[serde(default)]
    pub simulated_age_hours: Option<f64>,
}

fn diversion_stream_id(hfr_id: &str) -> Uuid {
    let digest = chakadola_crypto::merkle::sha256(
        format!("CHAKADOLA-DIVERSION-STREAM-v1|{hfr_id}").as_bytes(),
    );
    let mut bytes = [0u8; 16];
    bytes.copy_from_slice(&digest[..16]);
    bytes[6] = (bytes[6] & 0x0f) | 0x50;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    Uuid::from_bytes(bytes)
}

pub async fn tpl_heartbeat(
    State(state): State<AppState>,
    ApiPath(hfr_id): ApiPath<String>,
    ApiJson(inp): ApiJson<HeartbeatInput>,
) -> Result<Json<Value>, AppError> {
    let now = Utc::now();
    let (mut body, lost, affected_incidents) = {
        let mut w = wlock!(state.world)?;
        let hs = w
            .hospital_mut(&hfr_id)
            .ok_or_else(|| AppError::NotFound(format!("hospital {hfr_id} not found")))?;
        let h = &mut hs.h;
        let mut lost: Vec<&str> = Vec::new();
        for (was, now_, code) in [
            (h.ct_functional, inp.ct_functional, "CT_DOWN"),
            (
                h.neurosurgeon_on_call,
                inp.neurosurgeon_on_call,
                "NEURO_OFF",
            ),
            (h.ortho_on_call, inp.ortho_on_call, "ORTHO_OFF"),
            (h.ot_available, inp.ot_available, "OT_UNAVAILABLE"),
            (
                h.icu_ventilators_free > 0,
                inp.icu_ventilators_free > 0,
                "VENT_FULL",
            ),
        ] {
            if was && !now_ {
                lost.push(code);
            }
        }
        h.ct_functional = inp.ct_functional;
        h.neurosurgeon_on_call = inp.neurosurgeon_on_call;
        h.ortho_on_call = inp.ortho_on_call;
        h.icu_ventilators_free = inp.icu_ventilators_free;
        h.ot_available = inp.ot_available;
        hs.last_heartbeat_at = match inp.simulated_age_hours {
            Some(hrs) if hrs.is_finite() && (0.0..=720.0).contains(&hrs) => {
                now - chrono::Duration::seconds((hrs * 3600.0).round() as i64)
            }
            _ => now,
        };
        let snapshot = hs.clone();
        let mut affected: Vec<Uuid> = w
            .soft_locks
            .iter()
            .filter(|l| l.hfr_id == hfr_id && l.expires_at > now)
            .map(|l| l.incident_id)
            .collect();
        affected.sort_unstable();
        affected.dedup();
        let lost_definitive = lost
            .iter()
            .any(|c| matches!(*c, "CT_DOWN" | "OT_UNAVAILABLE" | "VENT_FULL"));
        if lost_definitive {
            let vent_full = lost.contains(&"VENT_FULL");
            let ct_or_ot_down = lost.contains(&"CT_DOWN") || lost.contains(&"OT_UNAVAILABLE");
            w.soft_locks.retain(|l| {
                if l.hfr_id != hfr_id {
                    return true;
                }
                if ct_or_ot_down && l.role == "DEFINITIVE_TRAUMA_CENTRE" {
                    return false;
                }
                if vent_full && l.ventilator {
                    return false;
                }
                true
            });
        }
        let mut body = hospital_json(&w, &snapshot, now);
        body["diversion_logged"] = json!(!lost.is_empty());
        body["lost_capabilities"] = json!(lost);
        body["affected_incident_ids"] = json!(affected);
        body["shift_code_present"] = json!(inp.shift_nurse_or_cmo_code.is_some());
        (body, lost, affected)
    };
    if !lost.is_empty() {
        let diversion_payload = json!({
            "hfr_id": hfr_id,
            "lost_capabilities": lost,
            "shift_code_present": inp.shift_nurse_or_cmo_code.is_some(),
            "recorded_at_utc": ts(now),
        });
        let (audit_leaf, incident_leaves) = {
            let mut ledger = mlock!(state.ledger)?;
            let audit_id = diversion_stream_id(&hfr_id);
            let audit_leaf = ledger.append(
                &state.node,
                audit_id,
                LedgerEventType::HospitalDiversionLogged,
                &diversion_payload,
                now,
            );
            let mut inc_leaves = Vec::with_capacity(affected_incidents.len());
            for inc_id in &affected_incidents {
                let leaf = ledger.append(
                    &state.node,
                    *inc_id,
                    LedgerEventType::HospitalDiversionLogged,
                    &diversion_payload,
                    now,
                );
                inc_leaves.push((*inc_id, leaf));
            }
            (audit_leaf, inc_leaves)
        };
        body["diversion_merkle_leaf_index"] = json!(audit_leaf.leaf_index);
        body["diversion_merkle_root_hash"] = json!(audit_leaf.new_root_hash);
        state.emitter.emit(
            "merkle.appended",
            Some(audit_leaf.incident_id),
            serde_json::to_value(&audit_leaf).unwrap_or_default(),
        );
        for (inc_id, leaf) in incident_leaves {
            state.emitter.emit(
                "merkle.appended",
                Some(inc_id),
                serde_json::to_value(&leaf).unwrap_or_default(),
            );
        }
    }
    state.emitter.emit(
        "hospital.tpl_updated",
        None,
        json!({"hfr_id": hfr_id, "lost_capabilities": lost, "hospital": body}),
    );
    Ok(Json(body))
}

#[derive(Debug, Deserialize)]
pub struct PreAlertRequest {
    pub incident_id: Uuid,
    pub decision_id: Uuid,
    pub ambulance_unit_id: String,
    pub role: String,
    #[serde(default)]
    pub reserve_o_neg_units: u32,
    #[serde(default = "yes")]
    pub reserve_ventilator: bool,
    /// Optional MIST fields; otherwise derived from the stored routing decision.
    #[serde(default)]
    pub mist: Option<Value>,
}

fn yes() -> bool {
    true
}

fn mist_brief(
    req: &PreAlertRequest,
    name: &str,
    decision: Option<&Value>,
    o_neg: u32,
    vent: bool,
) -> String {
    let field = |k: &str| {
        req.mist
            .as_ref()
            .and_then(|m| m.get(k))
            .and_then(Value::as_str)
            .unwrap_or("not reported")
            .to_string()
    };
    let eta = decision
        .and_then(|d| {
            d.get(if req.role == "PITSTOP_8MIN_AIRWAY" {
                "eta_pitstop_seconds"
            } else {
                "eta_definitive_seconds"
            })
        })
        .and_then(Value::as_f64)
        .map_or("unknown".to_string(), |s| format!("{:.0} min", s / 60.0));
    format!(
        "CHAKADOLA PRE-ALERT [{}] to {name} | Incident {} | Unit {} | ETA {eta} | Reserved: O-neg PRBC x{o_neg}, ventilator {} | M: {} | I: {} | S: {} | T: {}",
        req.role,
        req.incident_id,
        req.ambulance_unit_id,
        if vent { "YES" } else { "NO" },
        field("mechanism"),
        field("injuries"),
        field("signs"),
        field("treatment"),
    )
}

pub async fn pre_alert(
    State(state): State<AppState>,
    ApiPath(hfr_id): ApiPath<String>,
    ApiJson(req): ApiJson<PreAlertRequest>,
) -> Result<(StatusCode, Json<Value>), AppError> {
    let definitive = match req.role.as_str() {
        "DEFINITIVE_TRAUMA_CENTRE" => true,
        "PITSTOP_8MIN_AIRWAY" => false,
        _ => {
            return Err(AppError::unprocessable(
                "INVALID_ROLE",
                "role must be PITSTOP_8MIN_AIRWAY or DEFINITIVE_TRAUMA_CENTRE",
            ));
        }
    };
    let decision = mlock!(state.decisions)?.get(&req.incident_id).cloned();
    let now = Utc::now();
    let (lock, name) = {
        let mut w = wlock!(state.world)?;
        w.prune_expired(now);
        let hs = w
            .hospital(&hfr_id)
            .ok_or_else(|| AppError::NotFound(format!("hospital {hfr_id} not found")))?;
        let (o_avail, v_avail) = w.available(hs, now, Some(req.incident_id));
        if !definitive && !hs.h.airway_bay_ready {
            return Err(AppError::conflict(
                "AIRWAY_BAY_NOT_READY",
                "facility cannot host an 8-min airway pit-stop",
            ));
        }
        if req.reserve_o_neg_units > o_avail {
            return Err(AppError::conflict(
                "O_NEG_INSUFFICIENT",
                format!(
                    "requested {} O-neg units, {o_avail} available",
                    req.reserve_o_neg_units
                ),
            ));
        }
        let vent = definitive && req.reserve_ventilator;
        if vent && v_avail == 0 {
            return Err(AppError::conflict(
                "VENT_FULL",
                "no ICU ventilator available after soft-locks",
            ));
        }
        let name = hs.h.name.clone();
        // Keep any reservation already placed by the routing decision for this incident.
        let (prev_o, prev_v) = w
            .soft_locks
            .iter()
            .find(|l| l.incident_id == req.incident_id && l.hfr_id == hfr_id)
            .map_or((0, false), |l| (l.o_neg_units, l.ventilator));
        let o_neg = req.reserve_o_neg_units.max(prev_o).min(o_avail);
        let vent = (vent || prev_v) && v_avail > 0;
        (
            w.upsert_lock(new_lock(
                &hfr_id,
                req.incident_id,
                &req.role,
                o_neg,
                vent,
                now,
            )),
            name,
        )
    };
    let brief = mist_brief(
        &req,
        &name,
        decision.as_ref(),
        lock.o_neg_units,
        lock.ventilator,
    );
    let payload = json!({"hfr_id": hfr_id, "role": req.role, "soft_lock_id": lock.soft_lock_id,
        "decision_id": req.decision_id, "o_neg_units_reserved": lock.o_neg_units, "ventilator_reserved": lock.ventilator,
        "expires_at_utc": ts(lock.expires_at)});
    let leaf = mlock!(state.ledger)?.append(
        &state.node,
        req.incident_id,
        LedgerEventType::T3ErSoftlockAdmitted,
        &payload,
        now,
    );
    let body = json!({
        "soft_lock_id": lock.soft_lock_id, "hfr_id": hfr_id, "expires_at_utc": ts(lock.expires_at),
        "o_neg_units_reserved": lock.o_neg_units, "ventilator_reserved": lock.ventilator,
        "mist_er_brief": brief, "merkle_leaf_index": leaf.leaf_index, "merkle_root_hash": leaf.new_root_hash,
    });
    state
        .emitter
        .emit("hospital.prealert", Some(req.incident_id), body.clone());
    state.emitter.emit(
        "merkle.appended",
        Some(req.incident_id),
        serde_json::to_value(&leaf).unwrap_or_default(),
    );
    Ok((StatusCode::CREATED, Json(body)))
}
