//! M-08 capacitated survival-probability maximiser + Euclidean (legacy 108) counterfactual.

pub mod model;
pub mod pitstop;

use crate::eta::model_minutes;
use crate::seed::LatLon;
use model::{
    ER_ASSESS_MIN, HospitalView, OUT_OF_CORRIDOR_MIN, REFERRAL_LAG_MIN, Severity, gate_failures,
    survival,
};
use serde::Serialize;

pub struct SolveInput<'a> {
    pub severity: Severity,
    pub scene: LatLon,
    pub hospitals: &'a [HospitalView],
    /// Scene → hospital drive minutes (OSRM or model), aligned with `hospitals`.
    pub eta_scene_min: &'a [f64],
    pub t_amb_scene_min: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Plan {
    pub dest: usize,
    pub pit: Option<usize>,
    /// Facility the patient is referred on to after a capability mismatch.
    pub transfer_to: Option<usize>,
    pub p_surv: f64,
    /// Minutes from dispatch to definitive care / to first stabilisation.
    pub t_def: f64,
    pub t_stab: f64,
    /// Minutes from scene to definitive care (including pit dwell / referral).
    pub scene_to_def: f64,
    pub scene_to_pit: Option<f64>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Bypass {
    pub hfr_id: String,
    pub name: String,
    pub eta_min: f64,
    pub reasons: Vec<&'static str>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct SolveOutput {
    pub euclid: Plan,
    pub best: Plan,
    pub bypassed: Vec<Bypass>,
    pub reasons: Vec<String>,
    pub no_capable_facility: bool,
    pub candidates_evaluated: usize,
}

fn mismatch_plan(inp: &SolveInput<'_>, e: usize, capable: &[usize], t_base: f64) -> Plan {
    let s = &inp.severity;
    let h = &inp.hospitals[e];
    let t_first = t_base + inp.eta_scene_min[e];
    let onward = capable
        .iter()
        .filter(|&&j| j != e)
        .map(|&j| {
            let to = &inp.hospitals[j];
            (
                j,
                model_minutes(
                    LatLon {
                        lat: h.lat,
                        lon: h.lon,
                    },
                    LatLon {
                        lat: to.lat,
                        lon: to.lon,
                    },
                ),
            )
        })
        .min_by(|a, b| a.1.total_cmp(&b.1));
    let leg = onward.map_or(OUT_OF_CORRIDOR_MIN, |(_, m)| m);
    let t_def = t_first + ER_ASSESS_MIN + REFERRAL_LAG_MIN + leg;
    let t_stab = if h.airway_bay_ready { t_first } else { t_def };
    Plan {
        dest: e,
        pit: None,
        transfer_to: onward.map(|(j, _)| j),
        p_surv: survival(s, t_def, t_stab, true, h.heartbeat_stale),
        t_def,
        t_stab,
        scene_to_def: t_def - t_base,
        scene_to_pit: None,
    }
}

fn direct_plan(inp: &SolveInput<'_>, h: usize, t_base: f64) -> Plan {
    let t = t_base + inp.eta_scene_min[h];
    Plan {
        dest: h,
        pit: None,
        transfer_to: None,
        p_surv: survival(&inp.severity, t, t, false, inp.hospitals[h].heartbeat_stale),
        t_def: t,
        t_stab: t,
        scene_to_def: inp.eta_scene_min[h],
        scene_to_pit: None,
    }
}

fn better(a: Option<Plan>, b: Plan) -> Option<Plan> {
    match a {
        Some(a) if a.p_surv >= b.p_surv => Some(a),
        _ => Some(b),
    }
}

/// Pure solve (no I/O). `None` only if there are no hospitals.
#[must_use]
pub fn solve(inp: &SolveInput<'_>) -> Option<SolveOutput> {
    let s = &inp.severity;
    let hs = inp.hospitals;
    if hs.is_empty() || inp.eta_scene_min.len() != hs.len() {
        return None;
    }
    let t_base = inp.t_amb_scene_min + s.scene_minutes();
    let fails: Vec<Vec<&'static str>> = hs.iter().map(|h| gate_failures(h, s)).collect();
    let capable: Vec<usize> = (0..hs.len()).filter(|&i| fails[i].is_empty()).collect();
    let mut evaluated = 0usize;

    // Legacy 108: Euclidean-nearest facility regardless of capability.
    let e = (0..hs.len()).min_by(|&a, &b| {
        let d =
            |i: usize| crate::geo::haversine_m(inp.scene.lat, inp.scene.lon, hs[i].lat, hs[i].lon);
        d(a).total_cmp(&d(b))
    })?;
    let euclid = if fails[e].is_empty() {
        direct_plan(inp, e, t_base)
    } else {
        mismatch_plan(inp, e, &capable, t_base)
    };

    let mut best: Option<Plan> = None;
    for &h in &capable {
        evaluated += 1;
        best = better(best, direct_plan(inp, h, t_base));
    }
    let best_capable_eta = capable
        .iter()
        .map(|&h| inp.eta_scene_min[h])
        .min_by(f64::total_cmp);
    let mut pit_inserted = false;
    if pitstop::armed(s, best_capable_eta) {
        for p in (0..hs.len()).filter(|&p| pitstop::eligible_pit(&hs[p], inp.eta_scene_min[p])) {
            let pit_ll = LatLon {
                lat: hs[p].lat,
                lon: hs[p].lon,
            };
            for &h in &capable {
                let dest_ll = LatLon {
                    lat: hs[h].lat,
                    lon: hs[h].lon,
                };
                let model_direct = model_minutes(inp.scene, dest_ll).max(0.1);
                let congestion_factor = (inp.eta_scene_min[h] / model_direct).clamp(1.0, 3.0);
                let leg = model_minutes(pit_ll, dest_ll) * congestion_factor;
                if !pitstop::on_the_way(inp.eta_scene_min[p], leg, inp.eta_scene_min[h]) {
                    continue;
                }
                evaluated += 1;
                let t_stab = t_base + inp.eta_scene_min[p];
                let t_def = t_stab + pitstop::DWELL_MIN + leg;
                let plan = Plan {
                    dest: h,
                    pit: Some(p),
                    transfer_to: None,
                    p_surv: survival(s, t_def, t_stab, false, hs[h].heartbeat_stale),
                    t_def,
                    t_stab,
                    scene_to_def: t_def - t_base,
                    scene_to_pit: Some(inp.eta_scene_min[p]),
                };
                if best.as_ref().is_none_or(|b| plan.p_surv > b.p_surv) {
                    best = Some(plan);
                    pit_inserted = true;
                }
            }
        }
    }
    let no_capable = capable.is_empty();
    let best = match best {
        Some(b) => b,
        None => (0..hs.len())
            .map(|h| {
                evaluated += 1;
                mismatch_plan(inp, h, &capable, t_base)
            })
            .max_by(|a, b| a.p_surv.total_cmp(&b.p_surv))?,
    };
    pit_inserted &= best.pit.is_some();

    let dest_eta = inp.eta_scene_min[best.dest];
    let mut bypassed: Vec<Bypass> = (0..hs.len())
        .filter(|&i| !fails[i].is_empty() && inp.eta_scene_min[i] < dest_eta && Some(i) != best.pit)
        .map(|i| Bypass {
            hfr_id: hs[i].hfr_id.clone(),
            name: hs[i].name.clone(),
            eta_min: (inp.eta_scene_min[i] * 10.0).round() / 10.0,
            reasons: fails[i].clone(),
        })
        .collect();
    bypassed.sort_by(|a, b| a.eta_min.total_cmp(&b.eta_min));
    bypassed.truncate(8);
    let mut reasons: Vec<String> = bypassed
        .iter()
        .flat_map(|b| {
            b.reasons
                .iter()
                .map(move |r| format!("BYPASSED_{}_{r}", b.hfr_id))
        })
        .collect();
    if let (true, Some(p)) = (pit_inserted, best.pit) {
        reasons.push(pitstop::reason_code(&hs[p].hfr_id, s));
    }
    if no_capable {
        reasons.push("NO_FULLY_CAPABLE_FACILITY_IN_CORRIDOR".into());
    }
    Some(SolveOutput {
        euclid,
        best,
        bypassed,
        reasons,
        no_capable_facility: no_capable,
        candidates_evaluated: evaluated,
    })
}
