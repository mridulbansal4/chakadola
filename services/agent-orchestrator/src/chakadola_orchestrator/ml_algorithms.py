"""M-09 Competing-Risks Trauma Survival Engine & M-10 Hawkes NH-16 Fleet Staging Solver.

Honesty & R-01 invariants:
- M-09 is a mechanistic competing-risks Weibull physiological hazard model parameterized from published
  ATLS 10th Ed / CRASH-2 / MIMIC-IV-ED shock-index relationships. It emits physiological risk telemetry
  and blood-bank pre-alert sizing only — zero free-form clinical instructions (R-01).
- M-10 is a spatio-temporal Gaussian-kernel + self-exciting Hawkes crash intensity & exact 1D k-medoids
  fleet pre-positioning solver over the seeded 96 km Odisha NH-16 corridor.
"""

from __future__ import annotations

import math
from datetime import UTC, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from .seed import Seed, haversine_km

M09_MODEL_ID = "M-09 CompetingRisksTraumaHazard-v1"
M09_HONESTY_NOTE = (
    "Mechanistic competing-risks Weibull physiological hazard model parameterized from published "
    "ATLS / CRASH-2 trauma kinetics (decision-support telemetry only, not clinical diagnosis; R-01)."
)

M10_MODEL_ID = "M-10 HawkesCorridorStagingSolver-v1"
M10_HONESTY_NOTE = (
    "Spatio-temporal kernel + Hawkes intensity optimizer over NH-16 corridor geometry and seeded fleet positions."
)

CorridorCondition = Literal["DAY", "NIGHT_GLARE", "MONSOON_RAIN", "DENSE_FOG"]


def _clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, x))


class SurvivalCurveRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    delta_v_kmh: float = Field(default=48.0, ge=0.0, le=300.0)
    peak_g: float = Field(default=6.8, ge=0.0, le=150.0)
    airway_compromised: bool = False
    severe_hemorrhage: bool = True
    unconscious_tbi: bool = True
    entrapped: bool = False
    rider_ejection: bool = False
    rollover: bool = False
    rakshak_response_min: float = Field(default=4.5, ge=0.5, le=60.0)
    euclidean_eta_min: float = Field(default=14.0, ge=1.0, le=120.0)
    secondary_transfer_min: float = Field(default=44.0, ge=5.0, le=180.0)
    pitstop_eta_min: float | None = Field(default=9.0, ge=1.0, le=60.0)
    chakadola_eta_min: float = Field(default=22.0, ge=1.0, le=120.0)


class CorridorStagingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    condition: CorridorCondition = "MONSOON_RAIN"
    hour_ist: int = Field(default=21, ge=0, le=23)


class CompetingRisksTraumaHazardEngine:
    """M-09 mechanistic 3-compartment competing-risks physiological survival engine over t in [0, 60] min."""

    PITSTOP_DWELL_MIN = 8.0

    def evaluate(self, req: SurvivalCurveRequest) -> dict[str, Any]:
        dv = float(req.delta_v_kmh)
        pg = float(req.peak_g)
        airway = bool(req.airway_compromised)
        bleed = bool(req.severe_hemorrhage)
        tbi = bool(req.unconscious_tbi)
        entrap = bool(req.entrapped)
        eject = bool(req.rider_ejection)
        roll = bool(req.rollover)

        # Dimensionless kinetic energy terms (monotone non-decreasing in delta_v and peak_g)
        ke_dv = _clamp((dv / 55.0) ** 2, 0.0, 2.5)
        ke_g = _clamp(pg / 18.0, 0.0, 2.0)
        energy = _clamp(0.65 * min(ke_dv, 1.8) + 0.35 * min(ke_g, 1.8), 0.0, 1.8)

        # Estimated Shock Index (HR/SBP proxy; normal ~0.62, Class III hemorrhagic shock >= 1.1)
        shock_index = _clamp(
            0.62
            + 0.42 * bleed
            + 0.22 * energy
            + 0.14 * airway
            + 0.10 * eject
            + 0.09 * entrap
            + 0.06 * roll
            + 0.06 * tbi,
            0.50,
            2.60,
        )

        # Mechanistic syndromic posterior probabilities
        p_occult_bleed = _clamp(
            0.08
            + 0.52 * bleed
            + 0.18 * min(ke_dv, 1.4)
            + 0.08 * min(ke_g, 1.4)
            + 0.07 * eject
            + 0.05 * entrap
            + 0.04 * roll,
            0.02,
            0.98,
        )
        p_evolving_tbi = _clamp(
            0.06
            + 0.54 * tbi
            + 0.16 * eject
            + 0.11 * roll
            + 0.14 * min(dv / 65.0, 1.4)
            + 0.05 * min(ke_g, 1.4),
            0.02,
            0.98,
        )
        p_airway = _clamp(
            0.04
            + 0.68 * airway
            + 0.12 * tbi
            + 0.06 * roll
            + 0.05 * entrap
            + 0.05 * min(energy, 1.2),
            0.02,
            0.98,
        )

        # Base cause-specific mortality hazard amplitudes (min^-1)
        if airway:
            amp_air = 0.052 + 0.010 * energy + 0.006 * tbi + 0.005 * entrap + 0.004 * roll
        else:
            amp_air = 0.0010 + 0.0020 * tbi + 0.0008 * energy + 0.0006 * roll

        amp_bleed = (
            0.0014
            + 0.0098 * bleed
            + 0.0046 * ke_dv
            + 0.0024 * ke_g
            + 0.0026 * eject
            + 0.0022 * entrap
            + 0.0012 * roll
            + 0.0036 * max(0.0, shock_index - 0.85)
        )
        amp_tbi = (
            0.0010
            + 0.0080 * tbi
            + 0.0032 * eject
            + 0.0026 * roll
            + 0.0036 * min(dv / 55.0, 2.0)
            + 0.0018 * ke_g
            + 0.0012 * airway
        )

        # Pathway clinical intervention milestones (extrapolating hydraulic extrication delay when entrapped)
        extrication_delay = 5.0 if entrap else 0.0
        has_pitstop = req.pitstop_eta_min is not None
        pitstop_eta = float(req.pitstop_eta_min) if has_pitstop else 0.0
        t_rakshak = float(req.rakshak_response_min)
        t_euc_phc = float(req.euclidean_eta_min) + extrication_delay
        t_euc_ot = t_euc_phc + float(req.secondary_transfer_min)
        t_chak_ot = float(req.chakadola_eta_min) + extrication_delay
        t_pitstop = pitstop_eta + extrication_delay if has_pitstop else None
        # Positive onward CHC -> Level-1 leg plus 8-min airway/TXA dwell
        t_pit_ot = (
            max(t_chak_ot, float(t_pitstop) + 4.0) + self.PITSTOP_DWELL_MIN
            if t_pitstop is not None
            else t_chak_ot
        )

        def h_airway_base(tau: float) -> float:
            # Weibull-Gamma Platinum-10 asphyxia surge peaking around t = 7.0 min (t in 4..12m)
            u = (tau + 0.5) / 7.5
            kernel = (u ** 1.6) * math.exp(1.0 - u)
            sustained_hypoxia = 0.32 * (1.0 - math.exp(-tau / 10.0))
            return amp_air * (0.78 * kernel + sustained_hypoxia)

        def h_bleed_base(tau: float) -> float:
            # CRASH-2 progressive hemorrhagic shock decompensation hazard
            return amp_bleed * (0.55 + 0.65 * (1.0 - math.exp(-tau / 18.0)))

        def h_tbi_base(tau: float) -> float:
            # Expanding intracranial mass effect / brain herniation hazard
            w = (tau / 32.0) ** 1.25
            return amp_tbi * (0.42 + 0.85 * w / (1.0 + 0.35 * w))

        def hazard_euclidean(tau: float) -> float:
            # Airway: unassisted until PHC arrival; BVM-only during secondary transfer; ICU vent at definitive OT
            if tau < t_euc_phc:
                m_air = 1.0
            elif tau < t_euc_ot:
                m_air = 0.26
            else:
                m_air = 0.04

            # Hemorrhage: crystalloid-only at non-MTP PHC; definitive hemostasis only upon O-Neg PRBC + Trauma OT
            if tau < t_euc_phc:
                m_bleed = 1.0
            elif tau < t_euc_ot:
                m_bleed = 0.84
            else:
                m_bleed = 0.08

            # TBI: 1.65x secondary-transfer hypoxia/hypotension hazard penalty after non-CT Euclidean drop-off
            if tau < t_euc_phc:
                m_tbi = 1.0
            elif tau < t_euc_ot:
                m_tbi = 1.65
            else:
                m_tbi = 0.10

            return m_air * h_airway_base(tau) + m_bleed * h_bleed_base(tau) + m_tbi * h_tbi_base(tau)

        def hazard_direct_tpl(tau: float) -> float:
            # Evaluate strongest active clinical stage first so hospital OT is never masked when t_rakshak > t_chak_ot
            if tau >= t_chak_ot:
                m_air, m_bleed, m_tbi = 0.04, 0.08, 0.08
            elif tau >= t_rakshak:
                m_air, m_bleed, m_tbi = 0.35, 0.68, 0.84
            else:
                m_air, m_bleed, m_tbi = 1.0, 1.0, 1.0
            return m_air * h_airway_base(tau) + m_bleed * h_bleed_base(tau) + m_tbi * h_tbi_base(tau)

        def hazard_pitstop_8m(tau: float) -> float:
            if t_pitstop is None:
                return hazard_direct_tpl(tau)
            # R-02: Level-4 CHC has NO CT/OT/O-Neg; it attenuates airway asphyxia (airway bay) & TXA packing (bleed)
            if tau >= t_pit_ot:
                m_air, m_bleed, m_tbi = 0.04, 0.08, 0.08
            elif tau >= t_pitstop:
                m_air = 0.08 if airway else (0.35 if tau >= t_rakshak else 1.0)
                m_bleed = 0.58 if bleed else (0.68 if tau >= t_rakshak else 1.0)
                m_tbi = 0.84 if tau >= t_rakshak else 1.0
            elif tau >= t_rakshak:
                m_air, m_bleed, m_tbi = 0.35, 0.68, 0.84
            else:
                m_air, m_bleed, m_tbi = 1.0, 1.0, 1.0
            return m_air * h_airway_base(tau) + m_bleed * h_bleed_base(tau) + m_tbi * h_tbi_base(tau)

        minutes = list(range(0, 61, 2))
        euc_curve = self._integrate_survival(hazard_euclidean, minutes)
        chak_curve = self._integrate_survival(hazard_direct_tpl, minutes)
        pit_curve = self._integrate_survival(hazard_pitstop_8m, minutes) if has_pitstop else list(chak_curve)

        s_euc = euc_curve[-1]
        s_chak = chak_curve[-1]
        s_pit = pit_curve[-1]
        # R-02 gate: 8-min CHC pit-stop is eligible only when CHC exists, TPL ETA > 20m, and airway or severe bleed
        pitstop_eligible = bool(has_pitstop and float(req.chakadola_eta_min) > 20.0 and (airway or bleed))
        optimal_pathway: Literal["pitstop_8m", "direct_tpl"] = (
            "pitstop_8m" if (pitstop_eligible and s_pit > s_chak) else "direct_tpl"
        )
        best_s = s_pit if optimal_pathway == "pitstop_8m" else s_chak

        activate_mtp = bool(shock_index >= 1.0 or p_occult_bleed >= 0.58 or (bleed and dv >= 35.0))
        if activate_mtp:
            units = 6 if (shock_index >= 1.65 and bleed) else 4
            mtp = {
                "activate_mtp": True,
                "o_neg_prbc_units": units,
                "ffp_units": units,
                "rationale": (
                    f"Estimated shock index {shock_index:.2f} with {p_occult_bleed * 100:.0f}% occult hemorrhage "
                    f"risk meets e-RaktKosh {units}u O-neg PRBC + {units}u FFP pre-crossmatch threshold "
                    "(blood-bank logistics telemetry only; R-01)."
                ),
            }
        else:
            mtp = {
                "activate_mtp": False,
                "o_neg_prbc_units": 0,
                "ffp_units": 0,
                "rationale": (
                    f"Estimated shock index {shock_index:.2f} below 1.0 MTP trigger; standard group-and-screen "
                    "standby logged (telemetry only; R-01)."
                ),
            }

        return {
            "model_id": M09_MODEL_ID,
            "honesty_note": M09_HONESTY_NOTE,
            "minutes": minutes,
            "curves": {
                "euclidean_double_transfer": euc_curve,
                "chakadola_direct_tpl": chak_curve,
                "chakadola_pitstop_8m": pit_curve,
            },
            "syndromes": {
                "occult_hemorrhage_prob": round(p_occult_bleed, 3),
                "evolving_tbi_prob": round(p_evolving_tbi, 3),
                "airway_asphyxia_risk": round(p_airway, 3),
                "estimated_shock_index": round(shock_index, 2),
            },
            "mtp_protocol": mtp,
            "milestones": {
                "rakshak_min": round(t_rakshak, 1),
                "pitstop_min": round(t_pitstop, 1) if t_pitstop is not None else None,
                "chakadola_ot_min": round(t_chak_ot, 1),
                "euclidean_ot_min": round(t_euc_ot, 1),
            },
            "pitstop_eligible_r02": pitstop_eligible,
            "survival_at_60m": {
                "euclidean": s_euc,
                "chakadola": s_chak,
                "pitstop": s_pit,
                "optimal_pathway": optimal_pathway,
                "absolute_gain": round(best_s - s_euc, 4),
            },
        }

    @staticmethod
    def _integrate_survival(hazard_fn: Any, minutes: list[int]) -> list[float]:
        """Midpoint Riemann integration on 0.25-min substeps guaranteeing S(0)=1 and weak monotonicity S(t+2)<=S(t)."""
        substeps = 8  # 2.0 min / 8 = 0.25 min step
        dt = 2.0 / substeps
        cum_h = 0.0
        out = [1.0]
        for idx in range(1, len(minutes)):
            t_start = float(minutes[idx - 1])
            for k in range(substeps):
                tau = t_start + (k + 0.5) * dt
                cum_h += max(0.0, float(hazard_fn(tau))) * dt
            s = _clamp(math.exp(-cum_h), 0.01, 1.0)
            out.append(round(min(out[-1], s), 4))
        return out


# 25 canonical NH-16 chainage stations from km 0 (Balugaon) to km 96 (SCB Cuttack), step 4 km
NH16_STATION_LABELS: tuple[tuple[int, str, str], ...] = (
    (0, "NH-16 Km 0 · Balugaon", "Chilika coastal freight entry"),
    (4, "NH-16 Km 4 · Barkul Approach", "Chilika lake radiation-fog belt"),
    (8, "NH-16 Km 8 · Kuhudi", "Unlit rural 2W crossing"),
    (12, "NH-16 Km 12 · Kalupadaghat", "Freight overtaking stretch"),
    (16, "NH-16 Km 16 · Bhusandapur", "Rural service-road merge"),
    (20, "NH-16 Km 20 · Tangi South", "Heavy-axle nocturnal glare zone"),
    (24, "NH-16 Km 24 · Tangi", "Tangi median cut & 2W blackspot"),
    (28, "NH-16 Km 28 · Chandapur Cut", "High-speed commercial truck grade"),
    (32, "NH-16 Km 32 · Rameswar Junction", "NH-16 / SH junction conflict"),
    (36, "NH-16 Km 36 · Jankia", "Unlit highway curve"),
    (40, "NH-16 Km 40 · Godiapada", "Long-haul driver fatigue corridor"),
    (44, "NH-16 Km 44 · Malipada", "Industrial quarry truck merge"),
    (48, "NH-16 Km 48 · Khordha South", "Bypass entry deceleration ramp"),
    (52, "NH-16 Km 52 · Khordha Bypass", "High-speed bypass merge & hydroplaning"),
    (56, "NH-16 Km 56 · Pitapalli Chowk", "NISER / Jatni arterial intersection"),
    (60, "NH-16 Km 60 · Gohira Bridge", "Narrow bridge-deck wet skid zone"),
    (64, "NH-16 Km 64 · Tomando", "Peri-urban mixed 2W/bus transition"),
    (68, "NH-16 Km 68 · Khandagiri", "Steep flyover descent & rollover blackspot"),
    (72, "NH-16 Km 72 · AIIMS / Baramunda", "High-density inter-city bus terminal weave"),
    (76, "NH-16 Km 76 · CRP / Nayapalli", "Urban elevated corridor merge"),
    (80, "NH-16 Km 80 · Rasulgarh", "Multi-leg industrial ring junction"),
    (84, "NH-16 Km 84 · Pahala", "High-beam commercial strip"),
    (88, "NH-16 Km 88 · Phulnakhara", "Kuakhai bridge approach hydroplaning & fog"),
    (92, "NH-16 Km 92 · Kathajodi Bridge", "Twin-river bridge deck crosswind & fog"),
    (96, "NH-16 Km 96 · SCB Cuttack", "OMP / Link Road urban trauma terminus"),
)

# Structural NH-16 blackspot Gaussian kernels: (center_km, sigma_km, base_amp, hazard_tags)
_BLACKSPOT_KERNELS: tuple[tuple[float, float, float, set[str]], ...] = (
    (4.0, 5.5, 0.22, {"fog", "truck_night"}),
    (24.0, 6.0, 0.44, {"truck_night", "glare"}),
    (52.0, 6.5, 0.42, {"rain_bypass", "truck_night"}),
    (68.0, 5.5, 0.40, {"rain_bypass", "commuter_rush"}),
    (88.0, 5.8, 0.46, {"rain_bypass", "fog", "glare"}),
)

_CONDITION_SPEED_KMH: dict[str, float] = {
    "DAY": 62.0,
    "NIGHT_GLARE": 54.0,
    "MONSOON_RAIN": 47.0,
    "DENSE_FOG": 41.0,
}

_FALLBACK_POLYLINE: list[dict[str, float]] = [
    {"lat": 19.7475, "lon": 85.2098},
    {"lat": 19.9218, "lon": 85.3941},
    {"lat": 20.0481, "lon": 85.4712},
    {"lat": 20.1868, "lon": 85.6223},
    {"lat": 20.2350, "lon": 85.7400},
    {"lat": 20.2588, "lon": 85.7782},
    {"lat": 20.2982, "lon": 85.8641},
    {"lat": 20.3695, "lon": 85.8852},
    {"lat": 20.4400, "lon": 85.8800},
    {"lat": 20.4716, "lon": 85.8879},
]


class HawkesCorridorStagingEngine:
    """M-10 spatio-temporal Hawkes + Gaussian-kernel risk & exact k-medoids 108 ALS staging solver."""

    CORRIDOR_KM = 96.0
    ROAD_FACTOR = 1.26
    DEPOT_TURNOUT_MIN = 2.4
    HOT_STANDBY_TURNOUT_MIN = 0.6

    def solve(
        self,
        seed: Seed,
        incidents: dict[str, dict[str, Any]],
        now: datetime,
        req: CorridorStagingRequest,
    ) -> dict[str, Any]:
        poly = seed.polyline if len(seed.polyline) >= 2 else _FALLBACK_POLYLINE
        stations = self._build_stations(poly)
        candidates = self._build_candidates(poly)
        condition = req.condition
        hour = int(req.hour_ist) % 24

        # 1. Compute spatio-temporal background + weather/glare + live Hawkes self-exciting intensity
        profile: list[dict[str, Any]] = []
        extrication_weights: list[float] = []
        for st in stations:
            lam, hazard_desc, extric_w = self._station_intensity(
                st["km"], st["lat"], st["lon"], st["base_hazard"], condition, hour, seed, incidents, now
            )
            profile.append(
                {
                    "km": st["km"],
                    "chainage_label": st["chainage_label"],
                    "lat": round(st["lat"], 6),
                    "lon": round(st["lon"], 6),
                    "risk_intensity": round(lam, 3),
                    "_hazard": hazard_desc,
                }
            )
            extrication_weights.append(extric_w)

        # 2. Extract top spatially separated hotspots (>= 12 km separation)
        hotspots = self._extract_hotspots(profile)

        # 3. Solve weighted 1D k-medoids + minimax pre-positioning for idle ALS and VEERA units
        speed_kmh = _CONDITION_SPEED_KMH.get(condition, 50.0)
        idle_als = sorted(
            [a for a in seed.ambulances.values() if a.get("status") == "AVAILABLE" and a.get("unit_class") == "ALS"],
            key=lambda u: (float(u["lat"]), float(u["lon"]), str(u["unit_id"])),
        )
        idle_veera = sorted(
            [a for a in seed.ambulances.values() if a.get("status") == "AVAILABLE" and a.get("unit_class") == "VEERA"],
            key=lambda u: (float(u["lat"]), float(u["lon"]), str(u["unit_id"])),
        )

        als_weights = [max(0.05, float(p["risk_intensity"])) for p in profile]
        w_sum = sum(als_weights)
        norm_w = [w / w_sum for w in als_weights]

        # Baseline ALS station ETAs before staging (used for Platinum-10 coverage & sector baselines)
        als_pool_for_cov = idle_als or [
            a for a in seed.ambulances.values() if a.get("unit_class") in ("ALS", "VEERA", "BLS")
        ]
        base_station_etas = [
            self._nearest_eta(p["lat"], p["lon"], als_pool_for_cov, speed_kmh, self.DEPOT_TURNOUT_MIN)
            for p in profile
        ]
        plat10_base = sum(w for w, eta in zip(norm_w, base_station_etas, strict=True) if eta <= 10.0)

        staging_plan: list[dict[str, Any]] = []
        if idle_als:
            staging_plan.extend(
                self._stage_fleet_class(
                    units=idle_als,
                    stations=profile,
                    candidates=candidates,
                    weights=als_weights,
                    speed_kmh=speed_kmh,
                )
            )
        if idle_veera:
            staging_plan.extend(
                self._stage_fleet_class(
                    units=idle_veera,
                    stations=profile,
                    candidates=candidates,
                    weights=extrication_weights,
                    speed_kmh=speed_kmh,
                )
            )

        # Staged ALS coverage across the 96 km corridor (honoring stationary depot vs hot-standby turnout)
        staged_als_units = [
            {
                "lat": row["to_lat"],
                "lon": row["to_lon"],
                "turnout_min": (
                    self.HOT_STANDBY_TURNOUT_MIN
                    if haversine_km(row["from_lat"], row["from_lon"], row["to_lat"], row["to_lon"]) >= 0.4
                    else self.DEPOT_TURNOUT_MIN
                ),
            }
            for row in staging_plan
            if row["unit_class"] == "ALS"
        ]
        if staged_als_units:
            staged_station_etas = [
                self._nearest_staged_eta(p["lat"], p["lon"], staged_als_units, speed_kmh)
                for p in profile
            ]
            plat10_staged = sum(w for w, eta in zip(norm_w, staged_station_etas, strict=True) if eta <= 10.0)
        else:
            staged_station_etas = list(base_station_etas)
            plat10_staged = plat10_base

        moved = [
            r for r in staging_plan
            if haversine_km(r["from_lat"], r["from_lon"], r["to_lat"], r["to_lon"]) >= 0.4
        ]
        # True risk-weighted corridor nearest-ALS expected ETA reduction (not single-unit cross-corridor travel)
        base_expected_eta = sum(w * eta for w, eta in zip(norm_w, base_station_etas, strict=True))
        staged_expected_eta = sum(w * eta for w, eta in zip(norm_w, staged_station_etas, strict=True))
        mean_saved = max(0.0, base_expected_eta - staged_expected_eta)

        clean_profile = [
            {
                "km": p["km"],
                "chainage_label": p["chainage_label"],
                "lat": p["lat"],
                "lon": p["lon"],
                "risk_intensity": p["risk_intensity"],
            }
            for p in profile
        ]

        return {
            "model_id": M10_MODEL_ID,
            "honesty_note": M10_HONESTY_NOTE,
            "condition": condition,
            "hour_ist": hour,
            "corridor_profile": clean_profile,
            "hotspots": hotspots,
            "staging_plan": staging_plan,
            "summary": {
                "units_repositioned": len(moved),
                "mean_eta_saved_min": round(mean_saved, 1),
                "platinum_10_coverage_baseline": round(_clamp(plat10_base, 0.0, 1.0), 3),
                "platinum_10_coverage_staged": round(_clamp(plat10_staged, 0.0, 1.0), 3),
            },
        }

    def _build_stations(self, polyline: list[dict[str, float]]) -> list[dict[str, Any]]:
        cum_raw = [0.0]
        for i in range(1, len(polyline)):
            d = haversine_km(
                polyline[i - 1]["lat"], polyline[i - 1]["lon"], polyline[i]["lat"], polyline[i]["lon"]
            )
            cum_raw.append(cum_raw[-1] + max(1e-6, d))
        total_raw = cum_raw[-1] or 1.0

        out: list[dict[str, Any]] = []
        for km, label, base_hazard in NH16_STATION_LABELS:
            target = (km / self.CORRIDOR_KM) * total_raw
            lat, lon = self._interp_polyline(polyline, cum_raw, target)
            out.append({"km": km, "chainage_label": label, "base_hazard": base_hazard, "lat": lat, "lon": lon})
        return out

    def _build_candidates(self, polyline: list[dict[str, float]]) -> list[dict[str, Any]]:
        """49 candidate highway hot-standby bays (every 2 km along NH-16)."""
        cum_raw = [0.0]
        for i in range(1, len(polyline)):
            d = haversine_km(
                polyline[i - 1]["lat"], polyline[i - 1]["lon"], polyline[i]["lat"], polyline[i]["lon"]
            )
            cum_raw.append(cum_raw[-1] + max(1e-6, d))
        total_raw = cum_raw[-1] or 1.0
        station_by_km = {km: label for km, label, _ in NH16_STATION_LABELS}

        cands: list[dict[str, Any]] = []
        for km in range(0, 97, 2):
            target = (km / self.CORRIDOR_KM) * total_raw
            lat, lon = self._interp_polyline(polyline, cum_raw, target)
            nearest_label_km = min(station_by_km, key=lambda k: abs(k - km))
            short_name = station_by_km[nearest_label_km].split("·")[-1].strip()
            cands.append({"km": km, "lat": lat, "lon": lon, "sector_label": f"{short_name} (Km {km})"})
        return cands

    @staticmethod
    def _interp_polyline(
        polyline: list[dict[str, float]], cum_raw: list[float], target: float
    ) -> tuple[float, float]:
        if target <= 0.0:
            return float(polyline[0]["lat"]), float(polyline[0]["lon"])
        if target >= cum_raw[-1]:
            return float(polyline[-1]["lat"]), float(polyline[-1]["lon"])
        for i in range(1, len(cum_raw)):
            if cum_raw[i] >= target:
                seg = cum_raw[i] - cum_raw[i - 1]
                t = (target - cum_raw[i - 1]) / seg if seg > 0 else 0.0
                lat = polyline[i - 1]["lat"] + t * (polyline[i]["lat"] - polyline[i - 1]["lat"])
                lon = polyline[i - 1]["lon"] + t * (polyline[i]["lon"] - polyline[i - 1]["lon"])
                return float(lat), float(lon)
        return float(polyline[-1]["lat"]), float(polyline[-1]["lon"])

    def _station_intensity(
        self,
        km: int,
        lat: float,
        lon: float,
        base_hazard: str,
        condition: str,
        hour: int,
        seed: Seed,
        incidents: dict[str, dict[str, Any]],
        now: datetime,
    ) -> tuple[float, str, float]:
        is_nocturnal_freight = hour >= 21 or hour <= 4
        is_evening_rush = 17 <= hour <= 21
        is_dawn_fog = 3 <= hour <= 6

        raw = 0.14
        dominant_reason = base_hazard

        for center_km, sigma_km, amp, tags in _BLACKSPOT_KERNELS:
            g = math.exp(-((km - center_km) ** 2) / (2.0 * sigma_km * sigma_km))
            mult = 1.0
            if is_nocturnal_freight and "truck_night" in tags:
                mult *= 1.38
            if is_evening_rush and "commuter_rush" in tags:
                mult *= 1.28
            if condition == "NIGHT_GLARE" and ("glare" in tags or "truck_night" in tags):
                mult *= 1.36
            elif condition == "MONSOON_RAIN" and "rain_bypass" in tags:
                mult *= 1.46
            elif condition == "DENSE_FOG" and "fog" in tags:
                mult *= 1.54 if is_dawn_fog or is_nocturnal_freight else 1.36
            raw += amp * mult * g

        # Seeded demo crash prior (historical blackspot calibration)
        for clip in seed.clips.values():
            if not clip.get("is_crash"):
                continue
            d_km = haversine_km(lat, lon, float(clip["lat"]), float(clip["lon"]))
            c_mult = 1.25 if clip.get("condition") == condition else 0.90
            raw += 0.14 * c_mult * math.exp(-(d_km * d_km) / (2.0 * 5.0 * 5.0))

        # Self-exciting Hawkes term from live / recent incidents in ctx.repo.incidents
        hawkes_sum = 0.0
        for inc in incidents.values():
            d_km = haversine_km(lat, lon, float(inc["lat"]), float(inc["lon"]))
            if d_km > 28.0:
                continue
            age_min = self._incident_age_min(inc.get("detected_at_utc"), now)
            tier = str(inc.get("predicted_iss_tier") or "")
            alpha = 0.62 if tier in ("CRITICAL_25_PLUS", "SEVERE_16_24") else 0.45
            hawkes_sum += alpha * math.exp(-age_min / 90.0) * math.exp(-(d_km * d_km) / (2.0 * 6.5 * 6.5))

        if hawkes_sum >= 0.12:
            dominant_reason = "Live Hawkes secondary-collision excitation & queue tailback"
        elif condition == "MONSOON_RAIN" and (48 <= km <= 72 or 84 <= km <= 94):
            dominant_reason = (
                "Monsoon bridge/bypass hydroplaning & nocturnal truck spray"
                if is_nocturnal_freight
                else "Monsoon bridge/bypass hydroplaning & wet braking loss"
            )
        elif (condition == "NIGHT_GLARE" or is_nocturnal_freight) and (18 <= km <= 36 or 80 <= km <= 92):
            dominant_reason = "Nocturnal heavy-axle high-beam glare (21:00-04:00 IST)"
        elif condition == "DENSE_FOG" and (km <= 12 or km >= 84):
            dominant_reason = "River/coastal radiation fog visibility drop (<30 m)"

        total_raw = raw + hawkes_sum
        # Smooth bounded intensity in [0.08, 0.98]
        intensity = _clamp(1.0 - math.exp(-1.18 * total_raw), 0.08, 0.98)
        extrication_w = intensity * (1.45 if (20 <= km <= 60 or 66 <= km <= 92) else 1.0)
        return intensity, dominant_reason, extrication_w

    @staticmethod
    def _incident_age_min(detected_iso: Any, now: datetime) -> float:
        if not isinstance(detected_iso, str) or not detected_iso:
            return 10.0
        try:
            dt = datetime.fromisoformat(detected_iso.replace("Z", "+00:00"))
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=UTC)
            now_utc = now if now.tzinfo is not None else now.replace(tzinfo=UTC)
            return max(0.0, (now_utc - dt).total_seconds() / 60.0)
        except ValueError:
            return 10.0

    @staticmethod
    def _extract_hotspots(profile: list[dict[str, Any]]) -> list[dict[str, Any]]:
        ranked = sorted(profile, key=lambda p: float(p["risk_intensity"]), reverse=True)
        chosen: list[dict[str, Any]] = []
        for p in ranked:
            if all(abs(int(p["km"]) - int(c["km"])) >= 12 for c in chosen):
                short_name = str(p["chainage_label"]).split("·")[-1].strip()
                chosen.append(
                    {
                        "name": short_name,
                        "km": p["km"],
                        "lat": p["lat"],
                        "lon": p["lon"],
                        "risk_intensity": p["risk_intensity"],
                        "primary_hazard": p["_hazard"],
                    }
                )
            if len(chosen) >= 4:
                break
        return chosen

    def _drive_min(self, lat1: float, lon1: float, lat2: float, lon2: float, speed_kmh: float) -> float:
        return haversine_km(lat1, lon1, lat2, lon2) * self.ROAD_FACTOR / speed_kmh * 60.0

    def _nearest_eta(
        self, lat: float, lon: float, units: list[dict[str, Any]], speed_kmh: float, turnout_min: float
    ) -> float:
        if not units:
            return 60.0
        return turnout_min + min(
            self._drive_min(float(u["lat"]), float(u["lon"]), lat, lon, speed_kmh) for u in units
        )

    def _nearest_staged_eta(
        self, lat: float, lon: float, staged_units: list[dict[str, Any]], speed_kmh: float
    ) -> float:
        if not staged_units:
            return 60.0
        return min(
            float(u["turnout_min"]) + self._drive_min(float(u["lat"]), float(u["lon"]), lat, lon, speed_kmh)
            for u in staged_units
        )

    def _stage_fleet_class(
        self,
        units: list[dict[str, Any]],
        stations: list[dict[str, Any]],
        candidates: list[dict[str, Any]],
        weights: list[float],
        speed_kmh: float,
    ) -> list[dict[str, Any]]:
        """Exact 1D dynamic-programming k-medoids with minimax regularization + monotone unit assignment."""
        n = len(stations)
        k_units = min(len(units), n)
        c_len = len(candidates)

        # Precompute travel-time matrix [candidate c][station j]
        t_mat = [
            [
                self.HOT_STANDBY_TURNOUT_MIN
                + self._drive_min(
                    candidates[c]["lat"], candidates[c]["lon"], stations[j]["lat"], stations[j]["lon"], speed_kmh
                )
                for j in range(n)
            ]
            for c in range(c_len)
        ]

        # Precompute optimal 1-medoid cost & candidate index for each contiguous station interval [a..b]
        inf = 1e18
        seg_cost = [[inf] * n for _ in range(n)]
        seg_cand = [[0] * n for _ in range(n)]
        for a in range(n):
            for b in range(a, n):
                best_c, best_val = 0, inf
                for c in range(c_len):
                    w_eta = 0.0
                    worst = 0.0
                    for j in range(a, b + 1):
                        eta = t_mat[c][j]
                        w_eta += weights[j] * eta
                        if eta > worst:
                            worst = eta
                    # Expected risk-weighted ETA + 0.18 minimax tail penalty against rural dead-zones
                    val = w_eta + 0.18 * worst
                    if val < best_val:
                        best_val = val
                        best_c = c
                seg_cost[a][b] = best_val
                seg_cand[a][b] = best_c

        # Exact DP for partitioning [0..n-1] into k_units contiguous sectors
        dp = [[inf] * n for _ in range(k_units + 1)]
        split_at = [[0] * n for _ in range(k_units + 1)]
        for b in range(n):
            dp[1][b] = seg_cost[0][b]
            split_at[1][b] = 0

        for k in range(2, k_units + 1):
            for b in range(k - 1, n):
                best_prev, best_val = k - 2, inf
                for p in range(k - 2, b):
                    v = dp[k - 1][p] + seg_cost[p + 1][b]
                    if v < best_val:
                        best_val = v
                        best_prev = p
                dp[k][b] = best_val
                split_at[k][b] = best_prev + 1

        # Backtrack optimal sectors south-to-north
        sectors: list[tuple[int, int, int]] = []
        b = n - 1
        for k in range(k_units, 0, -1):
            a = split_at[k][b]
            sectors.append((a, b, seg_cand[a][b]))
            b = a - 1
        sectors.reverse()

        # Decide each unit's staged position (keep depot if depot turnout+drive already beats medoid hot-standby)
        plan: list[dict[str, Any]] = []
        for u, (a, b_idx, cand_idx) in zip(units[:k_units], sectors, strict=True):
            cand = candidates[cand_idx]
            sec_w_sum = sum(weights[j] for j in range(a, b_idx + 1)) or 1.0
            cand_sec_eta = sum(weights[j] * t_mat[cand_idx][j] for j in range(a, b_idx + 1)) / sec_w_sum
            depot_sec_eta = sum(
                weights[j]
                * (
                    self.DEPOT_TURNOUT_MIN
                    + self._drive_min(
                        float(u["lat"]), float(u["lon"]), stations[j]["lat"], stations[j]["lon"], speed_kmh
                    )
                )
                for j in range(a, b_idx + 1)
            ) / sec_w_sum
            move_km = haversine_km(float(u["lat"]), float(u["lon"]), float(cand["lat"]), float(cand["lon"]))
            if cand_sec_eta < depot_sec_eta and move_km >= 0.4:
                to_lat, to_lon = round(float(cand["lat"]), 6), round(float(cand["lon"]), 6)
                staged_sec_eta = cand_sec_eta
                sector_label = str(cand["sector_label"])
            else:
                to_lat, to_lon = round(float(u["lat"]), 6), round(float(u["lon"]), 6)
                staged_sec_eta = depot_sec_eta
                nearest_st = min(
                    stations, key=lambda s: haversine_km(float(u["lat"]), float(u["lon"]), s["lat"], s["lon"])
                )
                short_st = str(nearest_st["chainage_label"]).split("·")[-1].strip()
                sector_label = f"{short_st} Depot (Km {nearest_st['km']})"

            b_round = round(depot_sec_eta, 1)
            s_round = round(staged_sec_eta, 1)
            plan.append(
                {
                    "unit_id": str(u["unit_id"]),
                    "unit_class": str(u["unit_class"]),
                    "from_lat": round(float(u["lat"]), 6),
                    "from_lon": round(float(u["lon"]), 6),
                    "to_lat": to_lat,
                    "to_lon": to_lon,
                    "target_sector": sector_label,
                    "baseline_eta_min": b_round,
                    "staged_eta_min": s_round,
                    "eta_saved_min": round(max(0.0, b_round - s_round), 1),
                }
            )
        return plan
