"""Degraded-mode survival router used ONLY when chakadola-router (:8082) is unreachable.

Honest label: `orchestrator_fallback_heuristic` -- haversine x road-factor ETAs and an exponential survival-decay
heuristic. It is NOT the M-08 Rust OSRM solver; responses carry `solver_source` so the UI can say so.
"""

from __future__ import annotations

import math
import random
import time
import uuid
from datetime import datetime, timedelta
from typing import Any

from .clock import iso
from .seed import Seed, haversine_km

ROAD_FACTOR = 1.3
AVG_KMH = 50.0
ON_SCENE_MIN = 10.0
REJECTION_TURNAROUND_MIN = 25.0
PITSTOP_MIN = 8.0
SOLVER = "orchestrator_fallback_heuristic"


def drive_min(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    return haversine_km(lat1, lon1, lat2, lon2) * ROAD_FACTOR / AVG_KMH * 60.0


def capable(h: dict[str, Any], sev: dict[str, Any], blood: dict[str, dict[str, Any]]) -> tuple[bool, list[str]]:
    reasons: list[str] = []
    if h["tpl_tier"] == "LEVEL_4_CHC":
        reasons.append(f"{h['hfr_id']}: LEVEL_4_CHC cannot provide definitive trauma care")
    if sev.get("p_tbi", 0) >= 0.45 and not (h["ct_functional"] and h["neurosurgeon_on_call"]):
        reasons.append(f"{h['hfr_id']}: CT/neurosurgery unavailable for suspected TBI")
    severe_bleed = bool(sev.get("hemorrhage_severe")) or float(sev.get("p_hemorrhage", 0)) >= 0.80
    if severe_bleed or float(sev.get("p_hemorrhage", 0)) >= 0.40:
        if not h["ot_available"]:
            reasons.append(f"{h['hfr_id']}: no OT for hemorrhage control")
        req_units = 4 if severe_bleed else 2
        if blood.get(h["hfr_id"], {}).get("o_neg_prbc_units", 0) < req_units:
            reasons.append(f"{h['hfr_id']}: <{req_units} O-neg PRBC units (e-RaktKosh)")
    if (sev.get("airway_compromised") or float(sev.get("iss_hat", 0)) >= 25.0) and h["icu_ventilators_free"] < 1:
        reasons.append(f"{h['hfr_id']}: no free ICU ventilator")
    return not reasons, reasons


def survival(total_min: float, sev: dict[str, Any], airway_secured_min: float | None) -> float:
    iss = float(sev.get("iss_hat", 16))
    lam = 0.004 + 0.012 * min(iss, 50) / 40.0
    p = 0.98 * math.exp(-lam * total_min)
    if sev.get("airway_compromised"):
        t_air = airway_secured_min if airway_secured_min is not None else total_min
        p *= 0.95 if t_air <= 20 else max(0.55, 0.95 - 0.01 * (t_air - 20))
    return round(max(0.01, min(0.99, p)), 4)


def _mc(total: float, sev: dict[str, Any], air: float | None, n: int, seed: int) -> float:
    rng = random.Random(seed)
    acc = 0.0
    for _ in range(max(1, n)):
        k = rng.lognormvariate(0.0, 0.12)
        acc += survival(total * k, sev, None if air is None else air * k)
    return round(acc / max(1, n), 4)


def solve(seed: Seed, lat: float, lon: float, sev: dict[str, Any], incident_id: str, now: datetime,
          ambulance: dict[str, Any] | None = None, chaos_ct_down: set[str] | None = None,
          iterations: int = 200) -> dict[str, Any]:
    t_start = time.perf_counter()
    down = chaos_ct_down or set()
    hospitals = [{**h, "ct_functional": h["ct_functional"] and h["hfr_id"] not in down} for h in seed.hospitals]
    amb = (
        ambulance
        or seed.nearest_ambulance(lat, lon, "ALS")
        or seed.nearest_ambulance(lat, lon, "BLS")
        or {"lat": lat, "lon": lon, "unit_id": "UNKNOWN"}
    )
    response = drive_min(amb["lat"], amb["lon"], lat, lon) + ON_SCENE_MIN
    nearest = min(hospitals, key=lambda h: haversine_km(lat, lon, h["lat"], h["lon"]))
    ok_near, near_reasons = capable(nearest, sev, seed.blood)
    legacy_total = response + drive_min(lat, lon, nearest["lat"], nearest["lon"])
    if not ok_near:
        capable_from_near = [h for h in hospitals if capable(h, sev, seed.blood)[0]]
        if capable_from_near:
            nxt = min(capable_from_near, key=lambda h: drive_min(nearest["lat"], nearest["lon"], h["lat"], h["lon"]))
            legacy_total += REJECTION_TURNAROUND_MIN + drive_min(nearest["lat"], nearest["lon"], nxt["lat"], nxt["lon"])
    cands = [h for h in hospitals if capable(h, sev, seed.blood)[0]] or hospitals
    best = min(cands, key=lambda h: drive_min(lat, lon, h["lat"], h["lon"]))
    transport = drive_min(lat, lon, best["lat"], best["lon"])
    pit: dict[str, Any] | None = None
    air_secured: float | None = None
    needs_pitstop = bool(
        sev.get("airway_compromised")
        or sev.get("hemorrhage_severe")
        or float(sev.get("p_hemorrhage", 0)) >= 0.80
    )
    if needs_pitstop and transport > 20.0:
        bays = [h for h in hospitals if h.get("airway_bay_ready") and h["hfr_id"] != best["hfr_id"]
                and drive_min(lat, lon, h["lat"], h["lon"]) < transport]
        if bays:
            pit = min(bays, key=lambda h: drive_min(lat, lon, h["lat"], h["lon"]))
            air_secured = response + drive_min(lat, lon, pit["lat"], pit["lon"]) + PITSTOP_MIN
            transport = (drive_min(lat, lon, pit["lat"], pit["lon"]) + PITSTOP_MIN
                         + drive_min(pit["lat"], pit["lon"], best["lat"], best["lon"]))
    chak_total = response + transport
    seed_i = int(uuid.UUID(incident_id)) % (2**31) if _is_uuid(incident_id) else 7
    p_leg = _mc(legacy_total, sev, None, iterations, seed_i)
    p_chk = _mc(chak_total, sev, air_secured, iterations, seed_i)
    bypass = near_reasons if nearest["hfr_id"] != best["hfr_id"] else []
    if best["hfr_id"] in down:
        bypass.append(f"{best['hfr_id']}: chaos CT down")
    pts = [[lon, lat]] + ([[pit["lon"], pit["lat"]]] if pit else []) + [[best["lon"], best["lat"]]]
    return {
        "decision_id": str(uuid.uuid4()), "incident_id": incident_id,
        "solver_latency_ms": round((time.perf_counter() - t_start) * 1000, 3),
        "euclidean_nearest_hfr": nearest["hfr_id"], "selected_optimal_hfr": best["hfr_id"],
        "stabilize_pitstop_hfr": pit["hfr_id"] if pit else None,
        "survival_prob_euclidean": p_leg, "survival_prob_chakadola": max(p_chk, p_leg) if best is nearest else p_chk,
        "bypass_reasons": bypass, "soft_lock_expires_at": iso(now + timedelta(minutes=30)),
        "euclidean_eta_min": round(drive_min(lat, lon, nearest["lat"], nearest["lon"]), 1),
        "chakadola_eta_min": round(transport, 1), "legacy_total_min": round(legacy_total, 1),
        "chakadola_total_min": round(chak_total, 1), "route_polyline": pts,
        "ambulance_unit_id": amb.get("unit_id"), "solver_source": SOLVER,
    }


def _is_uuid(s: str) -> bool:
    try:
        uuid.UUID(s)
        return True
    except ValueError:
        return False
