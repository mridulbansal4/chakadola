//! API-15 bounded ATCS green-extension lease + junction helpers (R-09).

use crate::corridor::{JUNCTIONS, LOOKAHEAD_M, Lease, TTL_MAX_S, TTL_MIN_S, junction, lookahead};
use crate::error::{ApiJson, AppError};
use crate::eta::model_minutes;
use crate::geo::dist_m;
use crate::seed::LatLon;
use crate::state::AppState;
use crate::{mlock, rlock, wlock};
use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use chrono::{Duration, Utc};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

#[derive(Debug, Deserialize)]
pub struct PreemptRequest {
    pub ambulance_id: String,
    pub incident_id: Uuid,
    pub junction_id: String,
    pub distance_to_junction_meters: f64,
    pub phase_requested: String,
    #[serde(default = "default_ttl")]
    pub ttl_seconds: u32,
    #[serde(default, alias = "entrapped")]
    pub trigger_veera_extrication: bool,
}

fn default_ttl() -> u32 {
    45
}

pub async fn preempt(
    State(state): State<AppState>,
    ApiJson(req): ApiJson<PreemptRequest>,
) -> Result<(StatusCode, Json<Lease>), AppError> {
    let j = junction(&req.junction_id).ok_or_else(|| {
        AppError::NotFound(format!("junction {} not in ATCS registry", req.junction_id))
    })?;
    if !(TTL_MIN_S..=TTL_MAX_S).contains(&req.ttl_seconds) {
        return Err(AppError::unprocessable(
            "TTL_OUT_OF_BOUNDS",
            "ttl_seconds must be within 10..90",
        ));
    }
    if !req.distance_to_junction_meters.is_finite()
        || !(0.0..=LOOKAHEAD_M).contains(&req.distance_to_junction_meters)
    {
        return Err(AppError::unprocessable(
            "OUTSIDE_300M_LOOKAHEAD",
            "green extension is only requested within 300 m of the junction",
        ));
    }
    let amb_id = req.ambulance_id.trim();
    let phase = req.phase_requested.trim();
    if phase.is_empty() || amb_id.is_empty() {
        return Err(AppError::unprocessable(
            "MISSING_FIELD",
            "phase_requested and ambulance_id are required",
        ));
    }
    if amb_id.len() > 64 || phase.len() > 24 {
        return Err(AppError::unprocessable(
            "INVALID_FIELD_LENGTH",
            "ambulance_id must be <= 64 chars and phase_requested <= 24 chars",
        ));
    }
    let (veera_unit_id, veera_eta_seconds) = if req.trigger_veera_extrication {
        let j_pos = LatLon {
            lat: j.lat,
            lon: j.lon,
        };
        let w = rlock!(state.world)?;
        match w
            .ambulances
            .iter()
            .filter(|a| w.is_unit_available_for(a, req.incident_id) && a.unit_class == "VEERA")
            .min_by(|a, b| {
                dist_m(
                    j_pos,
                    LatLon {
                        lat: a.lat,
                        lon: a.lon,
                    },
                )
                .total_cmp(&dist_m(
                    j_pos,
                    LatLon {
                        lat: b.lat,
                        lon: b.lon,
                    },
                ))
            }) {
            Some(v) => {
                let eta_s = (model_minutes(
                    LatLon {
                        lat: v.lat,
                        lon: v.lon,
                    },
                    j_pos,
                ) * 60.0)
                    .round() as u32;
                (Some(v.unit_id.clone()), Some(eta_s))
            }
            None => (None, None),
        }
    } else {
        (None, None)
    };
    let now = Utc::now();
    let lease = Lease {
        lease_id: Uuid::new_v4(),
        ambulance_id: amb_id.to_string(),
        incident_id: req.incident_id,
        junction_id: j.junction_id.to_string(),
        junction_name: j.name.to_string(),
        phase_requested: phase.to_string(),
        granted_at: now,
        expires_at: now + Duration::seconds(i64::from(req.ttl_seconds)),
        ttl_seconds: req.ttl_seconds,
        atcs_command: "GREEN_EXTENSION_REQUEST",
        conflict_monitor_interlock: "ATCS_PLC_HARDWARE_ENFORCED_YELLOW_ALL_RED",
        plc_conflict_interlock_verified: true,
        distance_to_junction_meters: req.distance_to_junction_meters,
        trigger_veera_extrication: req.trigger_veera_extrication,
        veera_unit_id,
        veera_eta_seconds,
    };
    {
        let mut leases = mlock!(state.leases)?;
        leases.retain(|l| l.expires_at > now);
        if leases
            .iter()
            .any(|l| l.junction_id == lease.junction_id && l.ambulance_id != lease.ambulance_id)
        {
            return Err(AppError::conflict(
                "JUNCTION_LEASE_HELD",
                "another ambulance holds an active lease on this junction",
            ));
        }
        leases.retain(|l| {
            !(l.junction_id == lease.junction_id && l.ambulance_id == lease.ambulance_id)
        });
        leases.push(lease.clone());
    }
    if let Some(ref vuid) = lease.veera_unit_id {
        let mut w = wlock!(state.world)?;
        w.assign_ambulance(vuid, req.incident_id);
    }
    state.emitter.emit(
        "corridor.preempted",
        Some(req.incident_id),
        serde_json::to_value(&lease).unwrap_or_default(),
    );
    Ok((StatusCode::CREATED, Json(lease)))
}

pub async fn junctions() -> Json<Value> {
    Json(json!({"junctions": JUNCTIONS, "synthetic": true, "lookahead_meters": LOOKAHEAD_M}))
}

#[derive(Debug, Deserialize)]
pub struct LookaheadRequest {
    pub lat: f64,
    pub lon: f64,
    #[serde(default)]
    pub route_polyline: Option<Vec<[f64; 2]>>,
}

pub async fn lookahead_route(
    ApiJson(req): ApiJson<LookaheadRequest>,
) -> Result<Json<Value>, AppError> {
    let valid_coord = |lat: f64, lon: f64| {
        lat.is_finite()
            && lon.is_finite()
            && (-90.0..=90.0).contains(&lat)
            && (-180.0..=180.0).contains(&lon)
    };
    if !valid_coord(req.lat, req.lon) {
        return Err(AppError::bad_request(
            "INVALID_COORDINATES",
            "lat must be finite within -90..=90 and lon within -180..=180",
        ));
    }
    if let Some(ref poly) = req.route_polyline
        && poly.iter().any(|p| !valid_coord(p[0], p[1]))
    {
        return Err(AppError::bad_request(
            "INVALID_COORDINATES",
            "route_polyline coordinates must be within -90..=90 and -180..=180",
        ));
    }
    let route: Option<Vec<LatLon>> = req.route_polyline.map(|r| {
        r.iter()
            .map(|p| LatLon {
                lat: p[0],
                lon: p[1],
            })
            .collect()
    });
    let hits: Vec<Value> = lookahead(LatLon { lat: req.lat, lon: req.lon }, route.as_deref())
        .into_iter()
        .map(|(j, d)| json!({"junction_id": j.junction_id, "name": j.name, "lat": j.lat, "lon": j.lon, "distance_meters": d.round()}))
        .collect();
    Ok(Json(
        json!({"lookahead_meters": LOOKAHEAD_M, "junctions": hits}),
    ))
}
