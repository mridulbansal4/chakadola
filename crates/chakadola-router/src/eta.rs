//! Travel-time model.
//!
//! **Fallback (default, no OSRM):** road distance = haversine × 1.35 circuity factor
//! (typical Indian NH/urban detour ratio; an assumption, not measured). The first 8 km of a
//! leg run at 50 km/h (urban egress / town stretches), the remainder at 65 km/h (NH-16
//! ambulance cruise). The piecewise form keeps ETA monotonic in distance.
//!
//! **OSRM (optional):** if `OSRM_ROUTING_URL` is set, scene→hospital durations come from one
//! `/table/v1/driving` call with a 300 ms timeout; any failure falls back silently.

use crate::geo::haversine_m;
use crate::seed::LatLon;
use std::time::Duration;

pub const CIRCUITY: f64 = 1.35;
pub const URBAN_KMH: f64 = 50.0;
pub const HIGHWAY_KMH: f64 = 65.0;
pub const URBAN_KM: f64 = 8.0;
pub const ETA_SOURCE_MODEL: &str = "HAVERSINE_X1.35_50_65KMH";
pub const ETA_SOURCE_OSRM: &str = "OSRM_TABLE";

/// Minutes for a road leg of `road_km`.
#[must_use]
pub fn minutes_for_road_km(road_km: f64) -> f64 {
    let urban = road_km.min(URBAN_KM);
    let hwy = (road_km - URBAN_KM).max(0.0);
    urban / URBAN_KMH * 60.0 + hwy / HIGHWAY_KMH * 60.0
}

/// Modelled drive minutes between two points.
#[must_use]
pub fn model_minutes(a: LatLon, b: LatLon) -> f64 {
    minutes_for_road_km(haversine_m(a.lat, a.lon, b.lat, b.lon) / 1000.0 * CIRCUITY)
}

/// Thin OSRM table client.
#[derive(Debug, Clone)]
pub struct OsrmClient {
    base: String,
    http: reqwest::Client,
}

impl OsrmClient {
    #[must_use]
    pub fn new(base: &str) -> Option<Self> {
        let http = reqwest::Client::builder()
            .timeout(Duration::from_millis(300))
            .build()
            .ok()?;
        Some(Self {
            base: base.trim_end_matches('/').to_string(),
            http,
        })
    }

    /// Durations (minutes) from `origin` to each destination; `None` on any failure.
    pub async fn table_minutes(&self, origin: LatLon, dests: &[LatLon]) -> Option<Vec<f64>> {
        let coords: Vec<String> = std::iter::once(origin)
            .chain(dests.iter().copied())
            .map(|p| format!("{:.6},{:.6}", p.lon, p.lat))
            .collect();
        let url = format!(
            "{}/table/v1/driving/{}?sources=0&annotations=duration",
            self.base,
            coords.join(";")
        );
        let v: serde_json::Value = self.http.get(&url).send().await.ok()?.json().await.ok()?;
        let row = v.get("durations")?.get(0)?.as_array()?;
        let mins: Option<Vec<f64>> = row
            .iter()
            .skip(1)
            .map(|d| d.as_f64().map(|s| s / 60.0))
            .collect();
        mins.filter(|m| m.len() == dests.len())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn piecewise_speed_is_monotonic() {
        assert!((minutes_for_road_km(8.0) - 9.6).abs() < 1e-9);
        assert!((minutes_for_road_km(73.0) - (9.6 + 60.0)).abs() < 1e-9);
        let mut prev = 0.0;
        for km in 1..200 {
            let m = minutes_for_road_km(f64::from(km));
            assert!(m > prev);
            prev = m;
        }
    }
}
