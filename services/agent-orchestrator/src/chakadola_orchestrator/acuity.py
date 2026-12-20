"""Deterministic acuity heuristic (syndromic vector, shock index, ISS tier) from triage slots + MOI.

Honest label: this is `heuristic_v0`, a transparent rule-based stand-in for the M-05 calibrated GBM.
It is monotone in every risk factor (adding a finding never lowers a probability).
"""

from __future__ import annotations

from typing import Any

ACUITY_MODEL = "heuristic_v0_rule_based (not the M-05 calibrated GBM)"


def _clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, x))


def compute_acuity(state: dict[str, Any], moi: dict[str, Any] | None) -> dict[str, Any]:
    moi = moi or {}
    dv = float(moi.get("delta_v_kmh") or 0.0)
    pg = float(moi.get("peak_g") or 0.0)
    fire = bool(moi.get("fire_smoke_flag"))
    ejection = bool(moi.get("ejection_flag") or moi.get("rider_ejection_flag"))
    rollover = bool(moi.get("rollover_flag"))
    airway_bad = state.get("airway_status") in ("COMPROMISED", "OBSTRUCTED")
    bleed = bool(state.get("hemorrhage_severe"))
    unconscious = bool(state.get("gcs_proxy_unconscious"))
    entrapped = bool(state.get("entrapped")) or bool(moi.get("entrapment_flag"))
    energy = _clamp(max(dv / 90.0, pg / 22.0) + (0.10 if fire else 0.0))

    p_airway = _clamp(0.08 + 0.78 * airway_bad + 0.10 * unconscious + 0.05 * energy)
    p_hem = _clamp(0.10 + 0.72 * bleed + 0.14 * energy + 0.06 * entrapped)
    p_tbi = _clamp(0.08 + 0.55 * unconscious + 0.20 * ejection + 0.15 * energy + 0.05 * rollover)
    p_spine = _clamp(0.10 + 0.20 * unconscious + 0.20 * ejection + 0.20 * rollover + 0.20 * energy)
    p_entrap = _clamp(0.03 + 0.92 * entrapped)
    shock_index = 0.70 + 0.45 * bleed + 0.18 * airway_bad + 0.10 * unconscious + 0.15 * energy + 0.05 * entrapped
    shock_index = round(max(0.20, min(3.50, shock_index)), 2)
    iss_hat = round(4 + 14 * p_tbi + 12 * p_hem + 11 * p_airway + 6 * p_spine + 4 * p_entrap, 1)
    return {
        "syndromic_vector": {
            "airway": round(p_airway, 3), "bleed": round(p_hem, 3), "tbi": round(p_tbi, 3),
            "spine": round(p_spine, 3), "entrap": round(p_entrap, 3),
        },
        "shock_index_est": shock_index,
        "iss_hat": iss_hat,
        "predicted_iss_tier": iss_tier(iss_hat),
        "severity": {
            "p_tbi": round(p_tbi, 3), "p_hemorrhage": round(p_hem, 3), "p_spine": round(p_spine, 3),
            "iss_hat": iss_hat, "airway_compromised": airway_bad, "hemorrhage_severe": bleed,
            "entrapped": entrapped,
        },
        "acuity_model": ACUITY_MODEL,
    }


def iss_tier(iss: float) -> str:
    if iss >= 25:
        return "CRITICAL_25_PLUS"
    if iss >= 16:
        return "SEVERE_16_24"
    if iss >= 9:
        return "MODERATE_9_15"
    return "MINOR_1_8"


def tier_from_moi(moi: dict[str, Any]) -> str:
    dv = float(moi.get("delta_v_kmh") or 0.0)
    if dv >= 60 or moi.get("rollover_flag") or moi.get("entrapment_flag") or moi.get("fire_smoke_flag"):
        return "CRITICAL_25_PLUS"
    if dv >= 40 or moi.get("ejection_flag"):
        return "SEVERE_16_24"
    if dv >= 20 or float(moi.get("peak_g") or 0) >= 8:
        return "MODERATE_9_15"
    return "MINOR_1_8"
