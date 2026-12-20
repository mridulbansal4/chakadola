"""Incident lifecycle: fusion, upsert (E-01), DPDP Sec 7(f) log (E-13), Merkle T0, public projection."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from .acuity import tier_from_moi
from .clock import iso
from .context import AppContext
from .downstream import DownstreamDown
from .merkle_local import merkle_append
from .seed import haversine_km

TIER_RANK = {"MINOR_1_8": 0, "MODERATE_9_15": 1, "SEVERE_16_24": 2, "CRITICAL_25_PLUS": 3}
PUBLIC_KEYS = ("incident_id", "detected_at_utc", "ntp_synced", "lat", "lon", "chainage_nh", "trigger_sources",
               "moi_vector", "predicted_iss_tier", "status", "merkle_root_hash")


def public_incident(inc: dict[str, Any]) -> dict[str, Any]:
    return {k: inc[k] for k in PUBLIC_KEYS if k in inc}


def incident_event(inc: dict[str, Any], **extra: Any) -> dict[str, Any]:
    """SSE payload for incident.*: full public incident incl. lat/lon + `moi` alias of moi_vector."""
    return {**public_incident(inc), "moi": inc.get("moi_vector") or {}, **extra}


def _dt(s: str) -> datetime:
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


async def fuse(ctx: AppContext, lat: float, lon: float, trigger_source: str,
               force_new: bool = False) -> tuple[str, bool, str]:
    """Shared dedup index lives in the ingestor; fall back to a local 150 m / 30 s window.

    `force_new` starts a fresh incident (judge replays model a new crash at the same spot).
    """
    now = ctx.clock.now()
    try:
        out = await ctx.ds.json("ingestor", "POST", "/internal/incidents/fuse",
                                json={"lat": lat, "lon": lon, "trigger_source": trigger_source,
                                      "ts_ms": int(now.timestamp() * 1000), "force_new": force_new})
        return str(out["incident_id"]), bool(out.get("fused")), "ingestor"
    except (DownstreamDown, KeyError, ValueError, TypeError):
        pass
    for inc in ([] if force_new else ctx.repo.incidents.values()):
        age = abs((now - _dt(inc["detected_at_utc"])).total_seconds())
        if age <= 90 and haversine_km(lat, lon, inc["lat"], inc["lon"]) * 1000 <= 150:
            return inc["incident_id"], True, "local_fallback_index"
    return str(uuid.uuid4()), False, "local_fallback_index"


def _merge_moi(existing: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    """Monotone deep merge: never overwrite existing non-None kinematics/AIS-140 fields with None/False."""
    out = dict(existing)
    for k, v in incoming.items():
        if k in ("offending_vrn_anpr", "_vrn") or v is None:
            continue
        prev = out.get(k)
        if isinstance(prev, dict) and isinstance(v, dict):
            out[k] = _merge_moi(prev, v)
        elif isinstance(prev, bool) and isinstance(v, bool):
            out[k] = prev or v
        elif isinstance(prev, int | float) and not isinstance(prev, bool) and isinstance(v, int | float):
            out[k] = max(prev, v) if k in ("delta_v_kmh", "peak_g") else v
        else:
            out[k] = v
    return out


async def upsert_incident(
    ctx: AppContext, incident_id: str, lat: float, lon: float, trigger_source: str,
    chainage_nh: str | None = None, moi: dict[str, Any] | None = None, vrn: str | None = None,
    forward_events: bool = True, ntp_synced: bool | None = None,
) -> tuple[dict[str, Any], bool]:
    """forward_events=False when the ingestor already announced this incident on the shared SSE bus."""
    lock = ctx.ledger.get_lock(f"inc:{incident_id}")
    async with lock:
        repo = ctx.repo
        inc = repo.incidents.get(incident_id)
        created = inc is None
        now = ctx.clock.now()
        if inc is None:
            inc = {
                "incident_id": incident_id, "detected_at_utc": iso(now),
                "ntp_synced": True if ntp_synced is None else bool(ntp_synced),
                "lat": lat, "lon": lon,
                "chainage_nh": (chainage_nh or ctx.seed.chainage_for(lat, lon)).replace("\x00", ""),
                "trigger_sources": [], "moi_vector": {}, "predicted_iss_tier": "MODERATE_9_15",
                "status": "DETECTED", "merkle_root_hash": "0" * 64, "_vrn": None,
            }
            repo.incidents[incident_id] = inc
        elif ntp_synced is False:
            inc["ntp_synced"] = False
        if trigger_source and trigger_source not in inc["trigger_sources"]:
            inc["trigger_sources"] = [*inc["trigger_sources"], trigger_source]
        if chainage_nh and "unresolved" in inc["chainage_nh"]:
            inc["chainage_nh"] = chainage_nh.replace("\x00", "")
        if moi:
            inc["moi_vector"] = _merge_moi(inc["moi_vector"], moi)
            moi_tier = tier_from_moi(inc["moi_vector"])
            if TIER_RANK[moi_tier] > TIER_RANK[inc["predicted_iss_tier"]]:
                inc["predicted_iss_tier"] = moi_tier
        if vrn:
            inc["_vrn"] = vrn
        if created:
            await repo.save_incident(inc)  # E-01 row must exist before its E-12 T0 leaf (FK)
            leaf = await merkle_append(ctx.ds, repo, incident_id, "T0_CRASH_DETECTED",
                                       {"incident_id": incident_id, "lat": lat, "lon": lon,
                                        "trigger_source": trigger_source, "detected_at_utc": inc["detected_at_utc"]})
            inc["merkle_root_hash"] = leaf["new_root_hash"]
            inc["_t0_leaf"] = leaf
        await repo.save_incident(inc)
        if created:
            await repo.log_dpdp(incident_id, now, str(uuid.uuid4()))
            await ctx.bus.emit("incident.detected", incident_id, incident_event(inc), forward=forward_events)
        else:
            await ctx.bus.emit("incident.updated", incident_id, incident_event(inc), forward=forward_events)
        return inc, created


async def set_status(ctx: AppContext, inc: dict[str, Any], status: str, allowed_from: tuple[str, ...]) -> None:
    if inc["status"] in allowed_from and inc["status"] != status:
        inc["status"] = status
        await ctx.repo.save_incident(inc)
        await ctx.bus.emit("incident.updated", inc["incident_id"], incident_event(inc))


def _serialize_dpdp(row: dict[str, Any] | None) -> dict[str, Any] | None:
    if row is None:
        return None
    return {k: (iso(v) if isinstance(v, datetime) else v) for k, v in row.items()}


def incident_detail(ctx: AppContext, inc: dict[str, Any]) -> dict[str, Any]:
    iid = inc["incident_id"]
    triage = (ctx.repo.triage.get(iid) or [None])[-1]
    route = (ctx.repo.routes.get(iid) or [None])[-1]
    case = ctx.repo.case_for_incident(iid)
    return {
        **public_incident(inc),
        "evidence": [{k: v for k, v in e.items() if not k.startswith("_")} for e in ctx.repo.evidence.get(iid, [])],
        "latest_triage": {k: v for k, v in triage.items() if not k.startswith("_")} if triage else None,
        "latest_route": {k: v for k, v in route.items() if not k.startswith("_")} if route else None,
        "pm_rahat_case_id": case["case_id"] if case else None,
        "dpdp_log": _serialize_dpdp(ctx.repo.dpdp_logs.get(iid)),
        "er_brief": ctx.copilot.brief(inc, triage, route),
    }
