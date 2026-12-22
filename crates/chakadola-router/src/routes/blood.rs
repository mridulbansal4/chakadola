//! API-09 ABDM UHI (`nic2008:86906`) e-RaktKosh blood discovery - sandbox catalogue from seed.

use crate::error::{ApiJson, AppError};
use crate::geo::haversine_m;
use crate::rlock;
use crate::state::AppState;
use axum::Json;
use axum::extract::State;
use chrono::{SecondsFormat, Utc};
use serde::Deserialize;
use serde_json::{Map, Value, json};
use uuid::Uuid;

const GROUPS: [&str; 8] = [
    "O_NEG", "O_POS", "A_NEG", "A_POS", "B_NEG", "B_POS", "AB_NEG", "AB_POS",
];
const TRACKED: [&str; 3] = ["O_NEG", "A_POS", "B_POS"];

#[derive(Debug, Deserialize)]
pub struct BloodSearch {
    pub lat: f64,
    pub lon: f64,
    #[serde(default = "default_radius")]
    pub radius_km: f64,
    pub blood_groups: Vec<String>,
    #[serde(default = "default_component")]
    pub component: String,
    #[serde(default = "default_min")]
    pub min_units: u32,
}

fn default_radius() -> f64 {
    45.0
}
fn default_component() -> String {
    "PRBC".into()
}
fn default_min() -> u32 {
    2
}

pub async fn search(
    State(state): State<AppState>,
    ApiJson(q): ApiJson<BloodSearch>,
) -> Result<Json<Value>, AppError> {
    if !q.lat.is_finite()
        || !q.lon.is_finite()
        || !(-90.0..=90.0).contains(&q.lat)
        || !(-180.0..=180.0).contains(&q.lon)
    {
        return Err(AppError::unprocessable(
            "INVALID_COORDINATES",
            "lat must be finite within -90..=90 and lon within -180..=180",
        ));
    }
    if !q.radius_km.is_finite()
        || !(0.0..=500.0).contains(&q.radius_km)
        || q.blood_groups.is_empty()
    {
        return Err(AppError::unprocessable(
            "INVALID_SEARCH",
            "radius_km must be 0..500 and blood_groups non-empty",
        ));
    }
    if let Some(bad) = q
        .blood_groups
        .iter()
        .find(|g| !GROUPS.contains(&g.as_str()))
    {
        return Err(AppError::unprocessable(
            "INVALID_BLOOD_GROUP",
            format!("unknown blood group {bad}"),
        ));
    }
    let ffp = match q.component.as_str() {
        "PRBC" => false,
        "FFP" => true,
        _ => {
            return Err(AppError::unprocessable(
                "INVALID_COMPONENT",
                "component must be PRBC or FFP",
            ));
        }
    };
    let now = Utc::now();
    let w = rlock!(state.world)?;
    let mut rows: Vec<(f64, Value)> = w
        .hospitals
        .iter()
        .filter_map(|hs| {
            let d_km = haversine_m(q.lat, q.lon, hs.h.lat, hs.h.lon) / 1000.0;
            if d_km > q.radius_km {
                return None;
            }
            let (o_neg_avail, _) = w.available(hs, now, None);
            let matched: Map<String, Value> = if ffp {
                let mut m = Map::new();
                if hs.blood.ffp_units >= q.min_units {
                    m.insert("UNGROUPED_FFP".into(), json!(hs.blood.ffp_units));
                }
                m
            } else {
                let units = |g: &str| -> u32 {
                    match g {
                        "O_NEG" => o_neg_avail,
                        "A_POS" => hs.blood.a_pos_prbc,
                        "B_POS" => hs.blood.b_pos_prbc,
                        _ => 0,
                    }
                };
                q.blood_groups
                    .iter()
                    .filter(|g| units(g) >= q.min_units)
                    .map(|g| (g.clone(), json!(units(g))))
                    .collect()
            };
            if matched.is_empty() {
                return None;
            }
            Some((
                d_km,
                json!({
                    "facility_id": hs.blood.facility_id, "name": hs.h.name,
                    "o_neg_prbc_units": o_neg_avail, "a_pos_prbc": hs.blood.a_pos_prbc,
                    "b_pos_prbc": hs.blood.b_pos_prbc, "ffp_units": hs.blood.ffp_units,
                    "synced_at": hs.blood_synced_at.to_rfc3339_opts(SecondsFormat::Secs, true),
                    "distance_km": (d_km * 100.0).round() / 100.0, "lat": hs.h.lat, "lon": hs.h.lon,
                    "matched_units": matched,
                }),
            ))
        })
        .collect();
    rows.sort_by(|a, b| a.0.total_cmp(&b.0));
    let facilities: Vec<Value> = rows.into_iter().map(|(_, v)| v).collect();
    let tx_id = Uuid::new_v4().to_string();
    let ts_str = now.to_rfc3339_opts(SecondsFormat::Millis, true);
    let catalog_hash = hex::encode(chakadola_crypto::merkle::sha256(
        Value::Array(facilities.clone()).to_string().as_bytes(),
    ));
    let signed_envelope =
        format!("CHAKADOLA-UHI-BLOOD-v1|nic2008:86906|{tx_id}|{ts_str}|{catalog_hash}");
    let catalog_sig = state.node.sign_hex(signed_envelope.as_bytes());
    let untracked: Vec<&String> = if ffp {
        Vec::new()
    } else {
        q.blood_groups
            .iter()
            .filter(|g| !TRACKED.contains(&g.as_str()))
            .collect()
    };
    Ok(Json(json!({
        "beckn_domain": "nic2008:86906",
        "beckn_transaction_id": tx_id,
        "beckn_context": {"action": "on_search", "bpp_id": "chakadola-sandbox-eraktkosh", "core_version": "1.1.0",
                          "timestamp": ts_str},
        "catalog_source": "SANDBOX_SEED (e-RaktKosh not live; seed blood stock net of soft-locks)",
        "untracked_groups_reported_as_zero": untracked,
        "facilities": facilities,
        "catalog_sha256": catalog_hash,
        "catalog_signed_message": signed_envelope,
        "catalog_ed25519_sig": catalog_sig,
        "node_ed25519_pubkey": state.node.pubkey_hex(),
    })))
}
