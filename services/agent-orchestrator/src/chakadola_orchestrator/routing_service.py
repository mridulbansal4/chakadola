"""API-05 routing: incident + latest triage -> severity -> router /internal/route (fallback heuristic) -> E-08."""

from __future__ import annotations

import time
from typing import Any

from .acuity import compute_acuity
from .context import AppContext
from .downstream import DownstreamDown
from .fallback_router import drive_min, solve
from .incidents import set_status
from .merkle_local import merkle_append

ROUTE_REQUIRED = ("decision_id", "incident_id", "euclidean_nearest_hfr", "selected_optimal_hfr",
                  "survival_prob_euclidean", "survival_prob_chakadola", "bypass_reasons", "soft_lock_expires_at")


def expire_stale_ambulances(ctx: AppContext, now_mono: float | None = None) -> None:
    """Release ambulances whose dispatch lease exceeded eta_seconds + 900s without active admission."""
    mono = time.monotonic() if now_mono is None else now_mono
    for amb in ctx.seed.ambulances.values():
        if amb.get("status") == "AVAILABLE":
            continue
        dispatched_mono = amb.get("_dispatched_mono")
        if dispatched_mono is None:
            continue
        ttl = float(amb.get("eta_seconds") or 1200) + 900.0
        if mono - float(dispatched_mono) > ttl:
            amb.update(
                status="AVAILABLE", assigned_incident_id=None, target_hfr_id=None,
                pitstop_hfr_id=None, eta_seconds=None, _dispatched_mono=None,
            )


def severity_for(ctx: AppContext, incident_id: str) -> dict[str, Any]:
    inc = ctx.repo.incidents[incident_id]
    triage = (ctx.repo.triage.get(incident_id) or [None])[-1]
    if triage:
        sev = dict(triage["severity"])
    else:
        sev = dict(compute_acuity({"airway_status": "UNKNOWN"}, inc.get("moi_vector"))["severity"])
    # Keep presumptive high-energy MOI trauma floor until ATLS FSM reaches DONE (prevents Turn-1 under-triage)
    if (triage is None or triage.get("fsm_node") != "DONE") and high_energy_untriaged(inc):
        sev.update(
            p_tbi=max(float(sev.get("p_tbi", 0.0)), 0.6),
            p_hemorrhage=max(float(sev.get("p_hemorrhage", 0.0)), 0.5),
            iss_hat=max(float(sev.get("iss_hat", 0.0)), 16.0),
        )
        if triage is None:
            sev["basis"] = "PRESUMPTIVE_HIGH_ENERGY_MOI_UNTRIAGED"
    return sev


def high_energy_untriaged(inc: dict[str, Any]) -> bool:
    moi = inc.get("moi_vector") or {}
    sources = {str(s).upper() for s in inc.get("trigger_sources") or []}
    return (bool(sources & {"AIS140_EPB", "AIS140", "RTSP_MOI"})
            or float(moi.get("peak_g") or 0) >= 6.5 or float(moi.get("delta_v_kmh") or 0) >= 30)


async def compute_route(ctx: AppContext, incident_id: str, ambulance_unit_id: str | None,
                        iterations: int = 200, persist: bool = True) -> dict[str, Any]:
    expire_stale_ambulances(ctx)
    lock = ctx.ledger.get_lock(f"route:{incident_id}")
    async with lock:
        inc = ctx.repo.incidents[incident_id]
        moi = inc.get("moi_vector") or {}
        sev = severity_for(ctx, incident_id)
        sev_payload = {
            **sev,
            "hemorrhage_severe": bool(sev.get("hemorrhage_severe")),
            "entrapped": bool(sev.get("entrapped") or moi.get("entrapment_flag")),
            "fire_smoke_flag": bool(moi.get("fire_smoke_flag")),
        }
        body = {
            "incident_id": incident_id, "lat": inc["lat"], "lon": inc["lon"],
            "ambulance_unit_id": ambulance_unit_id,
            "fire_smoke_flag": bool(moi.get("fire_smoke_flag")),
            "severity": sev_payload,
        }
        decision: dict[str, Any] | None = None
        try:
            out = await ctx.ds.json("router", "POST", "/internal/route", json=body)
            if isinstance(out, dict) and all(k in out for k in ROUTE_REQUIRED):
                decision = {**out, "solver_source": out.get("solver_source", "chakadola_router_m08")}
                poly = out.get("route_polyline") or []
                if poly and isinstance(poly[0], list | tuple) and abs(float(poly[0][0])) < 40:
                    decision["route_polyline_latlon"] = poly
                    decision["route_polyline"] = [[p[1], p[0]] for p in poly]
        except (DownstreamDown, ValueError):
            decision = None
        if decision is None:
            amb = ctx.seed.ambulances.get(ambulance_unit_id or "")
            if amb and amb.get("unit_class") == "VEERA":
                amb = None
            decision = solve(ctx.seed, inc["lat"], inc["lon"], sev_payload, incident_id, ctx.clock.now(), amb,
                             ctx.chaos_ct_down, iterations)
        decision["severity_used"] = sev_payload
        if not decision.get("ambulance_unit_id"):
            if ambulance_unit_id and not str(ambulance_unit_id).startswith("OD-VEERA-"):
                decision["ambulance_unit_id"] = ambulance_unit_id
            else:
                auto_amb = (
                    ctx.seed.nearest_ambulance(inc["lat"], inc["lon"], "ALS")
                    or ctx.seed.nearest_ambulance(inc["lat"], inc["lon"], "BLS")
                )
                decision["ambulance_unit_id"] = auto_amb["unit_id"] if auto_amb else None

        needs_veera = bool(sev_payload.get("entrapped") or moi.get("fire_smoke_flag"))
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
            await release_ambulances_async(ctx, incident_id)
            now_mono = time.monotonic()
            amb = ctx.seed.ambulances.get(chosen_amb_id or "")
            if amb:
                amb.update(status="DISPATCHED", assigned_incident_id=incident_id,
                           target_hfr_id=decision["selected_optimal_hfr"],
                           pitstop_hfr_id=decision.get("stabilize_pitstop_hfr"),
                           eta_seconds=int(float(decision.get("chakadola_total_min") or 0) * 60) or None,
                           _dispatched_mono=now_mono)
                if ctx.repo.pg is not None and ctx.repo.pg.ok:
                    await ctx.repo.pg.update_ambulance_unit(amb)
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
                        _dispatched_mono=now_mono,
                    )
                    if ctx.repo.pg is not None and ctx.repo.pg.ok:
                        await ctx.repo.pg.update_ambulance_unit(veera_amb)
            prev_status = inc["status"]
            await set_status(ctx, inc, "AMBULANCE_EN_ROUTE", ("DETECTED", "RAKSHAK_MOBILIZED", "TRIAGED"))
            if inc["status"] == prev_status:
                await ctx.repo.save_incident(inc)
            await ctx.bus.emit("route.decided", incident_id, {
                k: decision.get(k) for k in (*ROUTE_REQUIRED, "stabilize_pitstop_hfr", "legacy_total_min",
                                              "chakadola_total_min", "solver_source", "route_polyline",
                                              "ambulance_unit_id", "veera_unit_id", "veera_dispatched")})
        return decision


def release_ambulances(ctx: AppContext, incident_id: str) -> list[dict[str, Any]]:
    """Return every unit assigned to `incident_id` to AVAILABLE (re-route or scenario end)."""
    released: list[dict[str, Any]] = []
    for amb in ctx.seed.ambulances.values():
        if amb.get("assigned_incident_id") == incident_id:
            amb.update(status="AVAILABLE", assigned_incident_id=None, target_hfr_id=None,
                       pitstop_hfr_id=None, eta_seconds=None, _dispatched_mono=None)
            released.append(amb)
    return released


async def release_ambulances_async(ctx: AppContext, incident_id: str | None) -> None:
    if not incident_id:
        return
    released = release_ambulances(ctx, incident_id)
    if released and ctx.repo.pg is not None and ctx.repo.pg.ok:
        for amb in released:
            await ctx.repo.pg.update_ambulance_unit(amb)
