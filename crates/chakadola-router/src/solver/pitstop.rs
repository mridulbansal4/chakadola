//! Two-Tier "8-Minute Airway Stabilize-and-Roll" pit-stop rule (R-02).
//!
//! Evaluated only when the patient has a compromised airway or severe hemorrhage AND the
//! best capable definitive facility is > 20 min from scene. A pit-stop CHC must be
//! `LEVEL_4_CHC` with `airway_bay_ready`, reachable within 12 min, and the detour
//! (scene→CHC→definitive minus scene→definitive) must be ≤ 9 min. The ALS ambulance
//! holds at the bay door for a hard-capped 8 min. The pit-stop is inserted only when it
//! raises modelled survival.

use super::model::{HospitalView, Severity};

pub const DWELL_MIN: f64 = 8.0;
pub const DWELL_CAP_SECONDS: u32 = 480;
pub const TRIGGER_DEF_ETA_MIN: f64 = 20.0;
pub const MAX_PIT_ETA_MIN: f64 = 12.0;
pub const MAX_DETOUR_MIN: f64 = 9.0;

/// Whether the rule is armed for this severity and best definitive ETA.
#[must_use]
pub fn armed(s: &Severity, best_capable_eta_min: Option<f64>) -> bool {
    s.pitstop_trigger() && best_capable_eta_min.is_some_and(|t| t > TRIGGER_DEF_ETA_MIN)
}

/// Facility can serve as a PM-RAHAT stabilisation pit-stop (`R-02`) and is close enough.
#[must_use]
pub fn eligible_pit(h: &HospitalView, eta_scene_min: f64) -> bool {
    h.pm_rahat_empanelled
        && !h.heartbeat_stale
        && h.airway_bay_ready
        && (h.is_chc() || !h.ct_functional)
        && eta_scene_min <= MAX_PIT_ETA_MIN
}

/// Detour test: roughly on the way.
#[must_use]
pub fn on_the_way(eta_scene_pit: f64, eta_pit_def: f64, eta_scene_def: f64) -> bool {
    eta_scene_pit + eta_pit_def - eta_scene_def <= MAX_DETOUR_MIN
}

#[must_use]
pub fn reason_code(pit_hfr: &str, s: &Severity) -> String {
    let why = if s.airway_compromised {
        "COMPROMISED_AIRWAY"
    } else {
        "SEVERE_HEMORRHAGE"
    };
    format!("INSERTED_8MIN_AIRWAY_PITSTOP_{pit_hfr}_{why}_DEF_GT_20M")
}
