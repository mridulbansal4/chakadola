//! rstar R*-tree index of Rakshak responders (planar metres) for nearest-N lookups.

use crate::geo::{haversine_m, to_xy};
use crate::seed::Rakshak;
use rstar::RTree;
use rstar::primitives::GeomWithData;
use serde::Serialize;

type Point = GeomWithData<[f64; 2], usize>;

#[derive(Debug)]
pub struct RakshakIndex {
    tree: RTree<Point>,
    pub rakshaks: Vec<Rakshak>,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Responder {
    pub rakshak_id: String,
    pub district: String,
    pub lat: f64,
    pub lon: f64,
    pub languages: Vec<String>,
    pub active_status: String,
    pub completed_assists_count: u32,
    pub distance_meters: f64,
    /// Two-wheeler estimate at 25 km/h effective (lanes, crowd).
    pub eta_seconds: u32,
    pub matched_language: Option<String>,
}

impl RakshakIndex {
    #[must_use]
    pub fn new(rakshaks: Vec<Rakshak>) -> Self {
        let pts = rakshaks
            .iter()
            .enumerate()
            .map(|(i, r)| Point::new(to_xy(r.lat, r.lon), i))
            .collect();
        Self {
            tree: RTree::bulk_load(pts),
            rakshaks,
        }
    }

    /// ACTIVE responders within `radius_m`, preferred-language speakers first (in the order
    /// of `preferred`), then by distance; at most `max` results.
    #[must_use]
    pub fn nearest(
        &self,
        lat: f64,
        lon: f64,
        radius_m: f64,
        max: usize,
        preferred: &[String],
    ) -> Vec<Responder> {
        let q = to_xy(lat, lon);
        // Planar distance approximates haversine within ~1% here; pad the cut-off then filter exactly.
        let limit2 = (radius_m * 1.05).powi(2);
        let mut found: Vec<(usize, Responder)> = self
            .tree
            .nearest_neighbor_iter_with_distance_2(&q)
            .take_while(|(_, d2)| *d2 <= limit2)
            .filter_map(|(p, _)| {
                let r = self.rakshaks.get(p.data)?;
                if r.active_status != "ACTIVE" {
                    return None;
                }
                let d = haversine_m(lat, lon, r.lat, r.lon);
                if d > radius_m {
                    return None;
                }
                let rank = preferred
                    .iter()
                    .position(|l| r.languages.contains(l))
                    .unwrap_or(preferred.len());
                Some((
                    rank,
                    Responder {
                        rakshak_id: r.rakshak_id.clone(),
                        district: r.district.clone(),
                        lat: r.lat,
                        lon: r.lon,
                        languages: r.languages.clone(),
                        active_status: r.active_status.clone(),
                        completed_assists_count: r.completed_assists_count,
                        distance_meters: d.round(),
                        eta_seconds: (d / (25_000.0 / 3600.0)).round() as u32,
                        matched_language: preferred.get(rank).cloned(),
                    },
                ))
            })
            .collect();
        found.sort_by(|a, b| {
            a.0.cmp(&b.0)
                .then(a.1.distance_meters.total_cmp(&b.1.distance_meters))
        });
        found.into_iter().take(max).map(|(_, r)| r).collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rk(id: &str, lat: f64, langs: &[&str], status: &str) -> Rakshak {
        Rakshak {
            rakshak_id: id.into(),
            district: "Khordha".into(),
            lat,
            lon: 85.0,
            languages: langs.iter().map(|s| s.to_string()).collect(),
            active_status: status.into(),
            completed_assists_count: 1,
        }
    }

    #[test]
    fn filters_active_radius_and_orders_by_language() {
        let idx = RakshakIndex::new(vec![
            rk("near-en", 20.001, &["en"], "ACTIVE"),
            rk("mid-or", 20.005, &["or"], "ACTIVE"),
            rk("busy", 20.0005, &["or"], "BUSY"),
            rk("far", 20.05, &["or"], "ACTIVE"),
        ]);
        let got = idx.nearest(20.0, 85.0, 1500.0, 3, &["or".into(), "hi".into()]);
        let ids: Vec<&str> = got.iter().map(|r| r.rakshak_id.as_str()).collect();
        assert_eq!(ids, vec!["mid-or", "near-en"]);
        assert_eq!(got[0].matched_language.as_deref(), Some("or"));
        assert!(got[1].matched_language.is_none());
        assert_eq!(idx.nearest(20.0, 85.0, 1500.0, 1, &[]).len(), 1);
    }
}
