//! Spatio-temporal incident fusion: triggers within 150 m and 90 s of an existing
//! incident's latest trigger are merged into it (multi-sensor quorum, R-05).

use crate::geo::haversine_m;
use serde::Serialize;
use uuid::Uuid;

pub const DEDUP_RADIUS_M: f64 = 150.0;
pub const DEDUP_WINDOW_MS: i64 = 90_000;
/// Incidents idle longer than this are evicted from the hot index.
pub const RETENTION_MS: i64 = 10 * 60_000;
/// Hard upper bound on in-memory hot incidents (`SEC-06`).
pub const MAX_INCIDENTS: usize = 4_096;
/// Maximum allowed clock skew ahead/behind active watermark before clamping (`±300s`).
const MAX_FUTURE_SKEW_MS: i64 = 300_000;
const MAX_PAST_SKEW_MS: i64 = 300_000;

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct FusedIncident {
    pub incident_id: Uuid,
    pub lat: f64,
    pub lon: f64,
    pub first_ts_ms: i64,
    pub last_ts_ms: i64,
    pub trigger_sources: Vec<String>,
    #[serde(skip)]
    pub quorum_keys: Vec<String>,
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
    watermark_ms: i64,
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

    fn normalise_ts(&mut self, ts_ms: i64) -> i64 {
        let wall_now = crate::bus::now_ms();
        let mut bounded = if ts_ms > wall_now.saturating_add(MAX_FUTURE_SKEW_MS) {
            wall_now
        } else {
            ts_ms
        };
        if bounded < 0
            || (!self.incidents.is_empty()
                && self.watermark_ms > RETENTION_MS
                && bounded < self.watermark_ms.saturating_sub(MAX_PAST_SKEW_MS))
        {
            bounded = self.watermark_ms.max(0);
        }
        if self.incidents.is_empty() {
            self.watermark_ms = bounded;
        } else {
            self.watermark_ms = self.watermark_ms.max(bounded);
        }
        bounded
    }

    /// Start a fresh incident at this spot (e.g. a judge replay of a new crash):
    /// in-window incidents within the dedup radius are retired from the index first,
    /// so later triggers fuse into the new incident.
    pub fn fuse_new(&mut self, lat: f64, lon: f64, source: &str, ts_ms: i64) -> FuseOutcome {
        self.fuse_new_keyed(lat, lon, source, source, ts_ms)
    }

    pub fn fuse_new_keyed(
        &mut self,
        lat: f64,
        lon: f64,
        source: &str,
        quorum_key: &str,
        ts_ms: i64,
    ) -> FuseOutcome {
        let ts_ms = self.normalise_ts(ts_ms);
        let window = DEDUP_WINDOW_MS.unsigned_abs();
        self.incidents.retain(|i| {
            ts_ms.abs_diff(i.last_ts_ms) > window
                || haversine_m(lat, lon, i.lat, i.lon) > DEDUP_RADIUS_M
        });
        self.fuse_keyed(lat, lon, source, quorum_key, ts_ms)
    }

    /// Fuse a trigger; returns the (new or existing) incident.
    pub fn fuse(&mut self, lat: f64, lon: f64, source: &str, ts_ms: i64) -> FuseOutcome {
        self.fuse_keyed(lat, lon, source, source, ts_ms)
    }

    /// Fuse a trigger with an explicit device/sensor quorum key (e.g. `AIS140_IMEI:{imei}`).
    pub fn fuse_keyed(
        &mut self,
        lat: f64,
        lon: f64,
        source: &str,
        quorum_key: &str,
        ts_ms: i64,
    ) -> FuseOutcome {
        let ts_ms = self.normalise_ts(ts_ms);
        let ref_ts = self.watermark_ms;
        let retention = RETENTION_MS.unsigned_abs();
        let window = DEDUP_WINDOW_MS.unsigned_abs();
        self.incidents.retain(|i| {
            ref_ts.saturating_sub(i.last_ts_ms).unsigned_abs() <= retention
                && i.last_ts_ms.saturating_sub(ref_ts) <= MAX_FUTURE_SKEW_MS
        });
        let best = self
            .incidents
            .iter_mut()
            .filter(|i| ts_ms.abs_diff(i.last_ts_ms) <= window)
            .map(|i| (haversine_m(lat, lon, i.lat, i.lon), i))
            .filter(|(d, _)| *d <= DEDUP_RADIUS_M)
            .min_by(|a, b| a.0.total_cmp(&b.0));
        if let Some((_, inc)) = best {
            inc.last_ts_ms = inc.last_ts_ms.max(ts_ms);
            inc.trigger_count += 1;
            if !inc.trigger_sources.iter().any(|s| s == source) {
                inc.trigger_sources.push(source.to_string());
            }
            if !inc.quorum_keys.iter().any(|k| k == quorum_key) {
                inc.quorum_keys.push(quorum_key.to_string());
            }
            return FuseOutcome {
                incident_id: inc.incident_id,
                fused: true,
                trigger_quorum_count: inc.quorum_keys.len(),
                trigger_sources: inc.trigger_sources.clone(),
                lat: inc.lat,
                lon: inc.lon,
            };
        }
        if self.incidents.len() >= MAX_INCIDENTS
            && let Some((oldest_idx, _)) = self
                .incidents
                .iter()
                .enumerate()
                .min_by_key(|(_, item)| item.last_ts_ms)
        {
            self.incidents.swap_remove(oldest_idx);
        }
        let inc = FusedIncident {
            incident_id: Uuid::new_v4(),
            lat,
            lon,
            first_ts_ms: ts_ms,
            last_ts_ms: ts_ms,
            trigger_sources: vec![source.to_string()],
            quorum_keys: vec![quorum_key.to_string()],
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

    /// Corroborate an already-active incident within 150 m / 90 s without opening a new one.
    pub fn fuse_existing(
        &mut self,
        lat: f64,
        lon: f64,
        source: &str,
        ts_ms: i64,
    ) -> Option<FuseOutcome> {
        self.fuse_existing_keyed(lat, lon, source, source, ts_ms)
    }

    pub fn fuse_existing_keyed(
        &mut self,
        lat: f64,
        lon: f64,
        source: &str,
        quorum_key: &str,
        ts_ms: i64,
    ) -> Option<FuseOutcome> {
        let ts_ms = self.normalise_ts(ts_ms);
        let window = DEDUP_WINDOW_MS.unsigned_abs();
        let (_, inc) = self
            .incidents
            .iter_mut()
            .filter(|i| ts_ms.abs_diff(i.last_ts_ms) <= window)
            .map(|i| (haversine_m(lat, lon, i.lat, i.lon), i))
            .filter(|(d, _)| *d <= DEDUP_RADIUS_M)
            .min_by(|a, b| a.0.total_cmp(&b.0))?;
        inc.last_ts_ms = inc.last_ts_ms.max(ts_ms);
        inc.trigger_count += 1;
        if !inc.trigger_sources.iter().any(|s| s == source) {
            inc.trigger_sources.push(source.to_string());
        }
        if !inc.quorum_keys.iter().any(|k| k == quorum_key) {
            inc.quorum_keys.push(quorum_key.to_string());
        }
        Some(FuseOutcome {
            incident_id: inc.incident_id,
            fused: true,
            trigger_quorum_count: inc.quorum_keys.len(),
            trigger_sources: inc.trigger_sources.clone(),
            lat: inc.lat,
            lon: inc.lon,
        })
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
        let late = idx.fuse(20.0, 85.0, "MOBILE_PWA_IMU", 91_001 + 1_000);
        assert!(!late.fused);
        let evict = idx.fuse(10.0, 10.0, "X", RETENTION_MS * 3);
        assert!(!evict.fused);
        assert_eq!(idx.len(), 1);
    }

    #[test]
    fn extreme_timestamps_do_not_overflow_or_wipe_active_crashes() {
        let mut idx = FusionIndex::new();
        let now = crate::bus::now_ms();
        let active = idx.fuse(20.0481, 85.4712, "AIS140_EPB", now);
        // Far-future spoofed timestamp is clamped to wall clock and cannot wipe active crashes.
        let _ = idx.fuse(19.0, 84.0, "SPOOF_FUTURE", i64::MAX);
        // Extreme negative timestamp does not overflow signed subtraction.
        let _ = idx.fuse(18.0, 83.0, "SPOOF_PAST", i64::MIN);
        let follow = idx.fuse(20.0482, 85.4712, "MOBILE_PWA_IMU", now + 5_000);
        assert!(follow.fused);
        assert_eq!(follow.incident_id, active.incident_id);
    }

    #[test]
    fn incidents_capped_at_max_capacity() {
        let mut idx = FusionIndex::new();
        let now = crate::bus::now_ms();
        for k in 0..(MAX_INCIDENTS + 16) {
            let lat = 10.0 + (k as f64) * 0.01;
            let _ = idx.fuse(lat, 80.0, "AIS140_EPB", now + (k as i64));
        }
        assert_eq!(idx.len(), MAX_INCIDENTS);
    }
}
