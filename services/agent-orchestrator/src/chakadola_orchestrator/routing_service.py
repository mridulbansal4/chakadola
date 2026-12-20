"""API-05 routing: incident + latest triage -> severity -> router /internal/route (fallback heuristic) -> E-08."""

from __future__ import annotations

from typing import Any

from .acuity import compute_acuity
from .context import AppContext
from .downstream import DownstreamDown
from .fallback_router import drive_min, solve
from .incidents import set_status
from .merkle_local import merkle_append

ROUTE_REQUIRED = ("decision_id", "incident_id", "euclidean_nearest_hfr", "selected_optimal_hfr",
                  "survival_prob_euclidean", "survival_prob_chakadola", "bypass_reasons", "soft_lock_expires_at")


def severity_for(ctx: AppContext, incident_id: str) -> dict[str, Any]:
    inc = ctx.repo.incidents[incident_id]
    triage = (ctx.repo.triage.get(incident_id) or [None])[-1]
    if triage:
        return dict(triage["severity"])
    sev = dict(compute_acuity({"airway_status": "UNKNOWN"}, inc.get("moi_vector"))["severity"])
    if high_energy_untriaged(inc):
        # Field-triage mechanism criterion: an untriaged high-energy crash goes to a trauma centre
        # (never a CT-less facility) until the ATLS FSM supplies real findings.
        sev.update(p_tbi=max(sev["p_tbi"], 0.6), p_hemorrhage=max(sev["p_hemorrhage"], 0.5),
                   iss_hat=max(float(sev["iss_hat"]), 16.0))
        sev["basis"] = "PRESUMPTIVE_HIGH_ENERGY_MOI_UNTRIAGED"
    return sev


def high_energy_untriaged(inc: dict[str, Any]) -> bool:
    moi = inc.get("moi_vector") or {}
    sources = {str(s).upper() for s in inc.get("trigger_sources") or []}
    return (bool(sources & {"AIS140_EPB", "AIS140", "RTSP_MOI"})
            or float(moi.get("peak_g") or 0) >= 6.5 or float(moi.get("delta_v_kmh") or 0) >= 30)


async def compute_route(ctx: AppContext, incident_id: str, ambulance_unit_id: str | None,
                        iterations: int = 200, persist: bool = True) -> dict[str, Any]:
    inc = ctx.repo.incidents[incident_id]
    sev = severity_for(ctx, incident_id)
    body = {"incident_id": incident_id, "lat": inc["lat"], "lon": inc["lon"],
            "ambulance_unit_id": ambulance_unit_id, "severity": sev}
    decision: dict[str, Any] | None = None
    try:
        out = await ctx.ds.json("router", "POST", "/internal/route", json=body)
        if isinstance(out, dict) and all(k in out for k in ROUTE_REQUIRED):
            decision = {**out, "solver_source": out.get("solver_source", "chakadola_router_m08")}
            poly = out.get("route_polyline") or []
            if poly and isinstance(poly[0], list | tuple) and abs(float(poly[0][0])) < 40:  # router sends [lat, lon]
                decision["route_polyline_latlon"] = poly
                decision["route_polyline"] = [[p[1], p[0]] for p in poly]
    except (DownstreamDown, ValueError):
        decision = None
    if decision is None:
        amb = ctx.seed.ambulances.get(ambulance_unit_id or "")
        if amb and amb.get("unit_class") == "VEERA":
            amb = None
        decision = solve(ctx.seed, inc["lat"], inc["lon"], sev, incident_id, ctx.clock.now(), amb,
                         ctx.chaos_ct_down, iterations)
    decision["severity_used"] = sev
    if not decision.get("ambulance_unit_id"):
        if ambulance_unit_id:
            decision["ambulance_unit_id"] = ambulance_unit_id
        else:
            auto_amb = (
                ctx.seed.nearest_ambulance(inc["lat"], inc["lon"], "ALS")
                or ctx.seed.nearest_ambulance(inc["lat"], inc["lon"], "BLS")
            )
            decision["ambulance_unit_id"] = auto_amb["unit_id"] if auto_amb else None

    moi = inc.get("moi_vector") or {}
    needs_veera = bool(sev.get("entrapped") or moi.get("entrapment_flag") or moi.get("fire_smoke_flag"))
    if needs_veera:
        if not decision.get("veera_unit_id"):
            veera = ctx.seed.nearest_ambulance(inc["lat"], inc["lon"], "VEERA")
            if veera:
                decision["veera_unit_id"] = veera["unit_id"]
                decision["veera_dispatched"] = True
                decision["veera_eta_to_scene_min"] = round(
                    drive_min(veera["lat"], veera["lon"], inc["lat"], inc["lon"]), 1
                )
            else:
                decision.setdefault("veera_unit_id", None)
                decision["veera_dispatched"] = False
        else:
            decision["veera_dispatched"] = True
    else:
        decision.setdefault("veera_unit_id", None)
        decision.setdefault("veera_dispatched", bool(decision.get("veera_unit_id")))

    if persist:
        await ctx.repo.add_route(decision)
        chosen_amb_id = decision.get("ambulance_unit_id") or ambulance_unit_id
        leaf = await merkle_append(ctx.ds, ctx.repo, incident_id, "T2_108_DISPATCHED", {
            "decision_id": decision["decision_id"], "ambulance_unit_id": chosen_amb_id,
            "selected_optimal_hfr": decision["selected_optimal_hfr"],
            "stabilize_pitstop_hfr": decision.get("stabilize_pitstop_hfr"),
            "veera_unit_id": decision.get("veera_unit_id")})
        inc["merkle_root_hash"] = leaf["new_root_hash"]
        await ctx.bus.emit("merkle.appended", incident_id, {k: leaf.get(k) for k in (
            "leaf_index", "event_type", "payload_sha256", "new_root_hash", "source")})
        release_ambulances(ctx, incident_id)
        amb = ctx.seed.ambulances.get(chosen_amb_id or "")
        if amb:
            amb.update(status="DISPATCHED", assigned_incident_id=incident_id,
                       target_hfr_id=decision["selected_optimal_hfr"],
                       pitstop_hfr_id=decision.get("stabilize_pitstop_hfr"),
                       eta_seconds=int(float(decision.get("chakadola_total_min") or 0) * 60) or None)
        veera_id = decision.get("veera_unit_id")
        if veera_id and veera_id != chosen_amb_id:
            veera_amb = ctx.seed.ambulances.get(str(veera_id))
            if veera_amb:
                v_eta = decision.get("veera_eta_to_scene_min")
                veera_amb.update(
                    status="DISPATCHED",
                    assigned_incident_id=incident_id,
                    target_hfr_id=None,
                    pitstop_hfr_id=None,
                    eta_seconds=int(float(v_eta) * 60) if v_eta is not None else None,
                )
        await set_status(ctx, inc, "AMBULANCE_EN_ROUTE", ("DETECTED", "RAKSHAK_MOBILIZED", "TRIAGED"))
        await ctx.bus.emit("route.decided", incident_id, {
            k: decision.get(k) for k in (*ROUTE_REQUIRED, "stabilize_pitstop_hfr", "legacy_total_min",
                                          "chakadola_total_min", "solver_source", "route_polyline",
                                          "ambulance_unit_id", "veera_unit_id", "veera_dispatched")})
    return decision


def release_ambulances(ctx: AppContext, incident_id: str) -> None:
    """Return every unit assigned to `incident_id` to AVAILABLE (re-route or scenario end)."""
    for amb in ctx.seed.ambulances.values():
        if amb.get("assigned_incident_id") == incident_id:
            amb.update(status="AVAILABLE", assigned_incident_id=None, target_hfr_id=None,
                       pitstop_hfr_id=None, eta_seconds=None)
