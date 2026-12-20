//! ATCS green-corridor junctions (synthetic demo set) and bounded signal leases (API-15, R-09).
//!
//! The 8 junctions below are **synthetic demo coordinates** placed on the seed NH-16 polyline
//! between Khordha and Cuttack; names are indicative localities, not real ATCS controller IDs.

use crate::geo::{dist_m, project_on_polyline};
use crate::seed::LatLon;
use chrono::{DateTime, Utc};
use serde::Serialize;
use uuid::Uuid;

pub const LOOKAHEAD_M: f64 = 300.0;
pub const ON_ROUTE_M: f64 = 250.0;
pub const TTL_MIN_S: u32 = 10;
pub const TTL_MAX_S: u32 = 90;

#[derive(Debug, Clone, Copy, Serialize, PartialEq)]
pub struct Junction {
    pub junction_id: &'static str,
    pub name: &'static str,
    pub lat: f64,
    pub lon: f64,
}

pub const JUNCTIONS: [Junction; 8] = [
    Junction {
        junction_id: "KHD-ATCS-KHORDHA-BYPASS-J01",
        name: "Khordha Bypass",
        lat: 20.1900,
        lon: 85.6300,
    },
    Junction {
        junction_id: "KHD-ATCS-JATNI-LINK-J02",
        name: "Jatni Link Road",
        lat: 20.2157,
        lon: 85.6929,
    },
    Junction {
        junction_id: "BBSR-ATCS-BARAMUNDA-J03",
        name: "Baramunda",
        lat: 20.2469,
        lon: 85.7591,
    },
    Junction {
        junction_id: "BBSR-ATCS-KHANDAGIRI-J04",
        name: "Khandagiri",
        lat: 20.2585,
        lon: 85.7790,
    },
    Junction {
        junction_id: "BBSR-ATCS-JAYDEV-VIHAR-J05",
        name: "Jaydev Vihar",
        lat: 20.2785,
        lon: 85.8212,
    },
    Junction {
        junction_id: "BBSR-ATCS-RASULGARH-J06",
        name: "Rasulgarh",
        lat: 20.2980,
        lon: 85.8640,
    },
    Junction {
        junction_id: "BBSR-ATCS-PAHALA-J07",
        name: "Pahala",
        lat: 20.3339,
        lon: 85.8747,
    },
    Junction {
        junction_id: "CTC-ATCS-TRISULIA-J08",
        name: "Trisulia",
        lat: 20.4048,
        lon: 85.8826,
    },
];

#[must_use]
pub fn junction(id: &str) -> Option<&'static Junction> {
    JUNCTIONS.iter().find(|j| j.junction_id == id)
}

/// Junctions within `ON_ROUTE_M` of a route polyline, ordered along the route.
#[must_use]
pub fn junctions_on_route(route: &[LatLon]) -> Vec<&'static Junction> {
    let mut v: Vec<(f64, &Junction)> = JUNCTIONS
        .iter()
        .filter_map(|j| {
            let (d, along) = project_on_polyline(
                LatLon {
                    lat: j.lat,
                    lon: j.lon,
                },
                route,
            )?;
            (d <= ON_ROUTE_M).then_some((along, j))
        })
        .collect();
    v.sort_by(|a, b| a.0.total_cmp(&b.0));
    v.into_iter().map(|(_, j)| j).collect()
}

/// Junctions within the 300 m lookahead of `pos`; with a route, only those ahead on it.
#[must_use]
pub fn lookahead(pos: LatLon, route: Option<&[LatLon]>) -> Vec<(&'static Junction, f64)> {
    let here_along = route
        .and_then(|r| project_on_polyline(pos, r))
        .map(|(_, a)| a);
    let mut v: Vec<(&Junction, f64)> = JUNCTIONS
        .iter()
        .map(|j| {
            (
                j,
                dist_m(
                    pos,
                    LatLon {
                        lat: j.lat,
                        lon: j.lon,
                    },
                ),
            )
        })
        .filter(|(_, d)| *d <= LOOKAHEAD_M)
        .filter(|(j, _)| match (route, here_along) {
            (Some(r), Some(h)) => project_on_polyline(
                LatLon {
                    lat: j.lat,
                    lon: j.lon,
                },
                r,
            )
            .is_some_and(|(d, a)| d <= ON_ROUTE_M && a + 1.0 >= h),
            _ => true,
        })
        .collect();
    v.sort_by(|a, b| a.1.total_cmp(&b.1));
    v
}

/// Openapi `GreenCorridorSignalLease` + bounded-command & VEERA extrication metadata.
#[derive(Debug, Clone, Serialize)]
pub struct Lease {
    pub lease_id: Uuid,
    pub ambulance_id: String,
    pub incident_id: Uuid,
    pub junction_id: String,
    pub junction_name: String,
    pub phase_requested: String,
    pub granted_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
    pub ttl_seconds: u32,
    pub atcs_command: &'static str,
    pub conflict_monitor_interlock: &'static str,
    pub plc_conflict_interlock_verified: bool,
    pub distance_to_junction_meters: f64,
    pub trigger_veera_extrication: bool,
    pub veera_unit_id: Option<String>,
    pub veera_eta_seconds: Option<u32>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn all_junctions_lie_on_seed_polyline() {
        let poly = [
            LatLon {
                lat: 20.1868,
                lon: 85.6223,
            },
            LatLon {
                lat: 20.235,
                lon: 85.74,
            },
            LatLon {
                lat: 20.2588,
                lon: 85.7782,
            },
            LatLon {
                lat: 20.2982,
                lon: 85.8641,
            },
            LatLon {
                lat: 20.3695,
                lon: 85.8852,
            },
            LatLon {
                lat: 20.44,
                lon: 85.88,
            },
        ];
        let on = junctions_on_route(&poly);
        assert_eq!(on.len(), 8);
        assert_eq!(on[0].junction_id, "KHD-ATCS-KHORDHA-BYPASS-J01");
        let near = lookahead(
            LatLon {
                lat: 20.2575,
                lon: 85.7770,
            },
            Some(&poly),
        );
        assert_eq!(
            near.first().map(|(j, _)| j.junction_id),
            Some("BBSR-ATCS-KHANDAGIRI-J04")
        );
        assert!(junction("nope").is_none());
    }
}
