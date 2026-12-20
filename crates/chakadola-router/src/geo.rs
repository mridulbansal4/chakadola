//! Geodesy + local planar helpers (equirectangular around Odisha, fine for <100 km).

use crate::seed::LatLon;

const EARTH_RADIUS_M: f64 = 6_371_008.8;
const REF_LAT_DEG: f64 = 20.3;
const M_PER_DEG_LAT: f64 = 110_574.0;

#[must_use]
pub fn haversine_m(lat1: f64, lon1: f64, lat2: f64, lon2: f64) -> f64 {
    let (p1, p2) = (lat1.to_radians(), lat2.to_radians());
    let dp = (lat2 - lat1).to_radians();
    let dl = (lon2 - lon1).to_radians();
    let a =
        ((dp / 2.0).sin().powi(2) + p1.cos() * p2.cos() * (dl / 2.0).sin().powi(2)).clamp(0.0, 1.0);
    2.0 * EARTH_RADIUS_M * a.sqrt().asin()
}

#[must_use]
pub fn dist_m(a: LatLon, b: LatLon) -> f64 {
    haversine_m(a.lat, a.lon, b.lat, b.lon)
}

/// Planar metres `[x, y]` (used by the R*-tree and segment projection).
#[must_use]
pub fn to_xy(lat: f64, lon: f64) -> [f64; 2] {
    [
        lon * REF_LAT_DEG.to_radians().cos() * 111_320.0,
        lat * M_PER_DEG_LAT,
    ]
}

/// Project `p` onto a polyline: `(distance_to_line_m, along_track_m)`.
#[must_use]
pub fn project_on_polyline(p: LatLon, line: &[LatLon]) -> Option<(f64, f64)> {
    let pp = to_xy(p.lat, p.lon);
    let mut best: Option<(f64, f64)> = None;
    let mut along = 0.0;
    for w in line.windows(2) {
        let (a, b) = (to_xy(w[0].lat, w[0].lon), to_xy(w[1].lat, w[1].lon));
        let (dx, dy) = (b[0] - a[0], b[1] - a[1]);
        let len2 = dx * dx + dy * dy;
        let t = if len2 > 0.0 {
            (((pp[0] - a[0]) * dx + (pp[1] - a[1]) * dy) / len2).clamp(0.0, 1.0)
        } else {
            0.0
        };
        let (qx, qy) = (a[0] + t * dx, a[1] + t * dy);
        let d = ((pp[0] - qx).powi(2) + (pp[1] - qy).powi(2)).sqrt();
        if best.is_none_or(|(bd, _)| d < bd) {
            best = Some((d, along + t * len2.sqrt()));
        }
        along += len2.sqrt();
    }
    if line.len() == 1 {
        let a = to_xy(line[0].lat, line[0].lon);
        return Some((
            ((pp[0] - a[0]).powi(2) + (pp[1] - a[1]).powi(2)).sqrt(),
            0.0,
        ));
    }
    best
}

/// Index of the nearest polyline vertex and its distance in metres.
#[must_use]
pub fn nearest_vertex(p: LatLon, line: &[LatLon]) -> Option<(usize, f64)> {
    line.iter()
        .enumerate()
        .map(|(i, v)| (i, dist_m(p, *v)))
        .min_by(|a, b| a.1.total_cmp(&b.1))
}

/// Road-ish path between waypoints, threading NH-16 vertices (including entry/exit ramps
/// `nh16[ia..=ib]`) when both ends are within `SNAP_M` of the corridor.
#[must_use]
pub fn thread_route(waypoints: &[LatLon], nh16: &[LatLon]) -> Vec<[f64; 2]> {
    const SNAP_M: f64 = 6_000.0;
    const DEDUP_M: f64 = 5.0;
    let push_dedup = |acc: &mut Vec<[f64; 2]>, pt: [f64; 2]| {
        if acc
            .last()
            .is_none_or(|last| haversine_m(last[0], last[1], pt[0], pt[1]) > DEDUP_M)
        {
            acc.push(pt);
        }
    };
    let mut out: Vec<[f64; 2]> = Vec::new();
    for (i, wp) in waypoints.iter().enumerate() {
        if i > 0 {
            let prev = waypoints[i - 1];
            if let (Some((ia, da)), Some((ib, db))) =
                (nearest_vertex(prev, nh16), nearest_vertex(*wp, nh16))
                && da < SNAP_M
                && db < SNAP_M
                && ia != ib
            {
                let span: Vec<usize> = if ia < ib {
                    (ia..=ib).collect()
                } else {
                    (ib..=ia).rev().collect()
                };
                for k in span {
                    push_dedup(&mut out, [nh16[k].lat, nh16[k].lon]);
                }
            }
        }
        push_dedup(&mut out, [wp.lat, wp.lon]);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn projection_and_threading() {
        let line = [
            LatLon {
                lat: 20.0,
                lon: 85.0,
            },
            LatLon {
                lat: 20.1,
                lon: 85.0,
            },
            LatLon {
                lat: 20.2,
                lon: 85.0,
            },
        ];
        let (d, along) = project_on_polyline(
            LatLon {
                lat: 20.15,
                lon: 85.001,
            },
            &line,
        )
        .unwrap();
        assert!(d < 120.0 && (along - 16_586.0).abs() < 50.0, "{d} {along}");
        let r = thread_route(
            &[
                LatLon {
                    lat: 20.0,
                    lon: 85.0,
                },
                LatLon {
                    lat: 20.2,
                    lon: 85.0,
                },
            ],
            &line,
        );
        assert_eq!(r.len(), 3);
        // Off-corridor endpoints include both nh16[ia] and nh16[ib] ramp snap vertices.
        let off = thread_route(
            &[
                LatLon {
                    lat: 20.0,
                    lon: 85.01,
                },
                LatLon {
                    lat: 20.2,
                    lon: 85.01,
                },
            ],
            &line,
        );
        assert_eq!(off.len(), 5);
        assert!((haversine_m(20.0, 85.0, 20.1, 85.0) - 11_119.0).abs() < 20.0);
    }
}
