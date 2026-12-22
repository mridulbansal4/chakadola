//! M-08 clinical model: hard capability gates + logistic survival in time-to-care.
//!
//! **Illustrative, uncalibrated model for the hackathon demo - not clinically validated.**
//!
//! ```text
//! logit P = 0.11·(40 − ISS)                     baseline (ISS 29 → ~0.77 at t=0)
//!         − λ·t_def                             λ = 0.003·(1 + 1.5·p_tbi + 1.5·p_hem + 0.5·p_spine + 0.3·entrapped) /min
//!         − λ_crit·t_stab                       λ_crit = 0.008·airway + 0.012·[p_hem ≥ 0.8] /min until first stabilisation
//!         − 0.6·[secondary transfer]            capability mismatch → referral (+11 min ER assess +27 min referral lag)
//! P_final = σ(logit P) · (0.75 if TPL heartbeat stale > 8 h else 1.0)   (R-03)
//! ```

use serde::{Deserialize, Serialize};

pub const ER_ASSESS_MIN: f64 = 11.0;
pub const REFERRAL_LAG_MIN: f64 = 27.0;
pub const TRANSFER_LOGIT_PENALTY: f64 = 0.6;
pub const STALE_SURVIVAL_FACTOR: f64 = 0.75;
pub const SCENE_TIME_MIN: f64 = 8.0;
pub const EXTRICATION_EXTRA_MIN: f64 = 12.0;
/// If no capable facility exists in the corridor, assume a long out-of-corridor transfer.
pub const OUT_OF_CORRIDOR_MIN: f64 = 60.0;

/// Severity vector `s = (p_tbi, p_hemorrhage, p_spine, iss_hat)` + flags.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct Severity {
    #[serde(default)]
    pub p_tbi: f64,
    #[serde(default)]
    pub p_hemorrhage: f64,
    #[serde(default)]
    pub p_spine: f64,
    #[serde(default = "default_iss")]
    pub iss_hat: f64,
    #[serde(default)]
    pub airway_compromised: bool,
    #[serde(default)]
    pub entrapped: bool,
    #[serde(default)]
    pub hemorrhage_severe: bool,
}

fn default_iss() -> f64 {
    16.0
}

impl Severity {
    #[must_use]
    pub fn needs_tbi(&self) -> bool {
        self.p_tbi >= 0.5
    }
    #[must_use]
    pub fn needs_hemorrhage(&self) -> bool {
        self.hemorrhage_severe || self.p_hemorrhage >= 0.5
    }
    #[must_use]
    pub fn needs_ventilator(&self) -> bool {
        self.airway_compromised || self.iss_hat >= 25.0
    }
    #[must_use]
    pub fn needs_spine(&self) -> bool {
        self.p_spine >= 0.5
    }
    #[must_use]
    pub fn severe_hemorrhage(&self) -> bool {
        self.hemorrhage_severe || self.p_hemorrhage >= 0.8
    }
    #[must_use]
    pub fn pitstop_trigger(&self) -> bool {
        self.airway_compromised || self.severe_hemorrhage()
    }
    #[must_use]
    pub fn scene_minutes(&self) -> f64 {
        SCENE_TIME_MIN
            + if self.entrapped {
                EXTRICATION_EXTRA_MIN
            } else {
                0.0
            }
    }

    pub fn validate(&self) -> Result<(), String> {
        for (k, v) in [
            ("p_tbi", self.p_tbi),
            ("p_hemorrhage", self.p_hemorrhage),
            ("p_spine", self.p_spine),
        ] {
            if !v.is_finite() || !(0.0..=1.0).contains(&v) {
                return Err(format!("{k} must be within 0..1"));
            }
        }
        if !self.iss_hat.is_finite() || !(0.0..=75.0).contains(&self.iss_hat) {
            return Err("iss_hat must be within 0..75".into());
        }
        Ok(())
    }
}

/// Solver view of a facility (virtual capacity already net of soft-locks).
#[derive(Debug, Clone, PartialEq)]
pub struct HospitalView {
    pub hfr_id: String,
    pub name: String,
    pub tier: String,
    pub lat: f64,
    pub lon: f64,
    pub pm_rahat_empanelled: bool,
    pub ct_functional: bool,
    pub neurosurgeon_on_call: bool,
    pub ortho_on_call: bool,
    pub ot_available: bool,
    pub ventilators_free: u32,
    pub o_neg_units: u32,
    pub airway_bay_ready: bool,
    pub heartbeat_stale: bool,
}

impl HospitalView {
    #[must_use]
    pub fn is_chc(&self) -> bool {
        self.tier == "LEVEL_4_CHC"
    }
}

/// Hard capability gates; empty = capable. Codes are stable API strings.
#[must_use]
pub fn gate_failures(h: &HospitalView, s: &Severity) -> Vec<&'static str> {
    let mut out = Vec::new();
    if s.needs_tbi() {
        if !h.ct_functional {
            out.push("CT_DOWN");
        }
        if !h.neurosurgeon_on_call {
            out.push("NEURO_OFF");
        }
    }
    if s.needs_hemorrhage() {
        if h.o_neg_units < 2 {
            out.push("O_NEG_LT_2");
        } else if s.severe_hemorrhage() && h.o_neg_units < 4 {
            out.push("O_NEG_LT_4");
        }
        if !h.ot_available {
            out.push("OT_UNAVAILABLE");
        }
    }
    if s.needs_ventilator() && h.ventilators_free == 0 {
        out.push("VENT_FULL");
    }
    if s.needs_spine() && !h.ortho_on_call && !h.neurosurgeon_on_call {
        out.push("SPINE_NO_ORTHO_NEURO");
    }
    if h.is_chc() {
        out.push("TIER_INSUFFICIENT_CHC");
    }
    out
}

fn sigmoid(x: f64) -> f64 {
    1.0 / (1.0 + (-x).exp())
}

/// Definitive-care hazard per minute.
#[must_use]
pub fn lambda_def(s: &Severity) -> f64 {
    0.003
        * (1.0
            + 1.5 * s.p_tbi
            + 1.5 * s.p_hemorrhage
            + 0.5 * s.p_spine
            + if s.entrapped { 0.3 } else { 0.0 })
}

/// Critical (unstabilised airway / exsanguination) hazard per minute.
#[must_use]
pub fn lambda_crit(s: &Severity) -> f64 {
    (if s.airway_compromised { 0.008 } else { 0.0 })
        + if s.severe_hemorrhage() { 0.012 } else { 0.0 }
}

/// Survival probability given minutes-from-dispatch to definitive care and to stabilisation.
/// Applies exact `0.75x` multiplier when TPL shift heartbeat is >8 h stale (`R-03`).
#[must_use]
pub fn survival(
    s: &Severity,
    t_def: f64,
    t_stab: f64,
    secondary_transfer: bool,
    stale: bool,
) -> f64 {
    let logit = 0.11 * (40.0 - s.iss_hat)
        - lambda_def(s) * t_def
        - lambda_crit(s) * t_stab
        - if secondary_transfer {
            TRANSFER_LOGIT_PENALTY
        } else {
            0.0
        };
    let p = sigmoid(logit);
    if stale { p * STALE_SURVIVAL_FACTOR } else { p }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sev() -> Severity {
        Severity {
            p_tbi: 0.8,
            p_hemorrhage: 0.3,
            p_spine: 0.1,
            iss_hat: 29.0,
            airway_compromised: true,
            entrapped: false,
            hemorrhage_severe: false,
        }
    }

    #[test]
    fn survival_monotone_in_delay_and_penalises_transfer() {
        let s = sev();
        assert!(survival(&s, 30.0, 30.0, false, false) > survival(&s, 60.0, 30.0, false, false));
        assert!(survival(&s, 30.0, 20.0, false, false) > survival(&s, 30.0, 30.0, false, false));
        assert!(survival(&s, 30.0, 30.0, false, false) > survival(&s, 30.0, 30.0, true, false));
        let p = survival(&s, 0.0, 0.0, false, false);
        assert!((0.7..0.85).contains(&p));
        let p_stale = survival(&s, 20.0, 20.0, false, true);
        let p_fresh = survival(&s, 20.0, 20.0, false, false);
        assert!((p_stale - 0.75 * p_fresh).abs() < 1e-12);
    }

    #[test]
    fn gates_emit_expected_codes() {
        let h = HospitalView {
            hfr_id: "X".into(),
            name: "X".into(),
            tier: "LEVEL_3".into(),
            lat: 0.0,
            lon: 0.0,
            pm_rahat_empanelled: true,
            ct_functional: false,
            neurosurgeon_on_call: false,
            ortho_on_call: false,
            ot_available: false,
            ventilators_free: 0,
            o_neg_units: 1,
            airway_bay_ready: true,
            heartbeat_stale: false,
        };
        let s = Severity {
            p_tbi: 0.9,
            p_hemorrhage: 0.9,
            p_spine: 0.9,
            iss_hat: 30.0,
            airway_compromised: false,
            entrapped: false,
            hemorrhage_severe: true,
        };
        assert_eq!(
            gate_failures(&h, &s),
            vec![
                "CT_DOWN",
                "NEURO_OFF",
                "O_NEG_LT_2",
                "OT_UNAVAILABLE",
                "VENT_FULL",
                "SPINE_NO_ORTHO_NEURO"
            ]
        );
        let mut h3 = h.clone();
        h3.o_neg_units = 3;
        assert!(gate_failures(&h3, &s).contains(&"O_NEG_LT_4"));
        let mut chc = h;
        chc.tier = "LEVEL_4_CHC".into();
        let low_iss_airway = Severity {
            p_tbi: 0.1,
            p_hemorrhage: 0.1,
            p_spine: 0.0,
            iss_hat: 12.0,
            airway_compromised: true,
            entrapped: false,
            hemorrhage_severe: false,
        };
        let chc_fails = gate_failures(&chc, &low_iss_airway);
        assert!(chc_fails.contains(&"VENT_FULL"));
        assert!(chc_fails.contains(&"TIER_INSUFFICIENT_CHC"));
        assert!(sev().validate().is_ok());
        assert!(
            Severity {
                p_tbi: 1.5,
                ..sev()
            }
            .validate()
            .is_err()
        );
    }
}
