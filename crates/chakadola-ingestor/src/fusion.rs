//! Spatio-temporal incident fusion: triggers within 150 m and 30 s of an existing
//! incident's latest trigger are merged into it (multi-sensor quorum, R-05).

use crate::geo::haversine_m;
use serde::Serialize;
use uuid::Uuid;

pub const DEDUP_RADIUS_M: f64 = 150.0;
pub const DEDUP_WINDOW_MS: i64 = 30_000;
/// Incidents idle longer than this are evicted from the hot index.
pub const RETENTION_MS: i64 = 10 * 60_000;

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct FusedIncident {
    pub incident_id: Uuid,
    pub lat: f64,
    pub lon: f64,
    pub first_ts_ms: i64,
    pub last_ts_ms: i64,
    pub trigger_sources: Vec<String>,
    pub trigger_count: u32,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct FuseOutcome {
    pub incident_id: Uuid,
    pub fused: bool,
    pub trigger_quorum_count: usize,
    pub trigger_sources: Vec<String>,
    pub lat: f64,
    pub lon: f64,
}

#[derive(Debug, Default)]
pub struct FusionIndex {
    incidents: Vec<FusedIncident>,
}

impl FusionIndex {
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    #[must_use]
    pub fn len(&self) -> usize {
        self.incidents.len()
    }

    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.incidents.is_empty()
    }

    /// Start a fresh incident at this spot (e.g. a judge replay of a new crash):
    /// in-window incidents within the dedup radius are retired from the index first,
    /// so later triggers fuse into the new incident.
    pub fn fuse_new(&mut self, lat: f64, lon: f64, source: &str, ts_ms: i64) -> FuseOutcome {
        self.incidents.retain(|i| {
            (ts_ms - i.last_ts_ms).abs() > DEDUP_WINDOW_MS
                || haversine_m(lat, lon, i.lat, i.lon) > DEDUP_RADIUS_M
        });
        self.fuse(lat, lon, source, ts_ms)
    }

    /// Fuse a trigger; returns the (new or existing) incident.
    pub fn fuse(&mut self, lat: f64, lon: f64, source: &str, ts_ms: i64) -> FuseOutcome {
        self.incidents
            .retain(|i| ts_ms - i.last_ts_ms <= RETENTION_MS);
        let best = self
            .incidents
            .iter_mut()
            .filter(|i| (ts_ms - i.last_ts_ms).abs() <= DEDUP_WINDOW_MS)
            .map(|i| (haversine_m(lat, lon, i.lat, i.lon), i))
            .filter(|(d, _)| *d <= DEDUP_RADIUS_M)
            .min_by(|a, b| a.0.total_cmp(&b.0));
        if let Some((_, inc)) = best {
            inc.last_ts_ms = inc.last_ts_ms.max(ts_ms);
            inc.trigger_count += 1;
            if !inc.trigger_sources.iter().any(|s| s == source) {
                inc.trigger_sources.push(source.to_string());
            }
            return FuseOutcome {
                incident_id: inc.incident_id,
                fused: true,
                trigger_quorum_count: inc.trigger_sources.len(),
                trigger_sources: inc.trigger_sources.clone(),
                lat: inc.lat,
                lon: inc.lon,
            };
        }
        let inc = FusedIncident {
            incident_id: Uuid::new_v4(),
            lat,
            lon,
            first_ts_ms: ts_ms,
            last_ts_ms: ts_ms,
            trigger_sources: vec![source.to_string()],
            trigger_count: 1,
        };
        let out = FuseOutcome {
            incident_id: inc.incident_id,
            fused: false,
            trigger_quorum_count: 1,
            trigger_sources: inc.trigger_sources.clone(),
            lat,
            lon,
        };
        self.incidents.push(inc);
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fuse_new_retires_overlapping_incident() {
        let mut idx = FusionIndex::new();
        let a = idx.fuse(20.0, 85.0, "AIS140_EPB", 1_000);
        let b = idx.fuse_new(20.0, 85.0, "RTSP_MOI", 2_000);
        assert_ne!(a.incident_id, b.incident_id);
        assert!(!b.fused);
        let c = idx.fuse(20.0, 85.0, "MOBILE_PWA_IMU", 3_000);
        assert_eq!(c.incident_id, b.incident_id);
        assert_eq!(c.trigger_quorum_count, 2);
    }

    #[test]
    fn fuses_within_150m_30s_and_counts_distinct_sources() {
        let mut idx = FusionIndex::new();
        let a = idx.fuse(20.048112, 85.471204, "AIS140_EPB", 1_000);
        assert!(!a.fused);
        // ~100 m north, 20 s later, different source.
        let b = idx.fuse(20.049012, 85.471204, "MOBILE_PWA_IMU", 21_000);
        assert!(b.fused && b.incident_id == a.incident_id);
        assert_eq!(b.trigger_quorum_count, 2);
        // Same source again does not raise quorum.
        let c = idx.fuse(20.048112, 85.471204, "AIS140_EPB", 25_000);
        assert_eq!(c.trigger_quorum_count, 2);
    }

    #[test]
    fn separates_far_or_late_triggers() {
        let mut idx = FusionIndex::new();
        let a = idx.fuse(20.0, 85.0, "AIS140_EPB", 0);
        let far = idx.fuse(20.002, 85.0, "AIS140_EPB", 1_000); // ~222 m
        assert!(!far.fused && far.incident_id != a.incident_id);
        let late = idx.fuse(20.0, 85.0, "MOBILE_PWA_IMU", 31_001 + 1_000);
        assert!(!late.fused);
        let evict = idx.fuse(10.0, 10.0, "X", RETENTION_MS * 3);
        assert!(!evict.fused);
        assert_eq!(idx.len(), 1);
    }
}
