"""Chaos toggle: push a CT outage to the router via TPL heartbeat + local overlay for the fallback solver."""

from __future__ import annotations

from urllib.parse import quote

from .context import AppContext
from .downstream import DownstreamDown
from .ledger_store import diversion_stream_id

TPL_FIELDS = ("ct_functional", "neurosurgeon_on_call", "ortho_on_call", "icu_ventilators_free", "ot_available")


async def apply_ct(ctx: AppContext, hfr_id: str, ct_functional: bool) -> str:
    h = ctx.seed.hospital(hfr_id)
    if h is None:
        return "unknown_hfr"
    if ct_functional:
        ctx.chaos_ct_down.discard(hfr_id)
    else:
        ctx.chaos_ct_down.add(hfr_id)
    hb = {k: h[k] for k in TPL_FIELDS} | {"ct_functional": ct_functional, "shift_nurse_or_cmo_code": "CHAOS-SIM"}
    try:
        live = await ctx.ds.json("router", "GET", "/internal/hospitals")
        cur = next((x for x in live if isinstance(x, dict) and x.get("hfr_id") == hfr_id), None)
        if cur:
            hb.update({k: cur[k] for k in TPL_FIELDS if k in cur and k != "ct_functional"})
    except (DownstreamDown, ValueError, TypeError):
        pass
    applied = "local_overlay_only"
    rj: dict[str, object] = {}
    try:
        safe = quote(hfr_id, safe="")
        r = await ctx.ds.request("router", "POST", f"/api/v1/hospitals/{safe}/tpl-heartbeat", json=hb)
        if r.status_code < 300:
            applied = "router_tpl_heartbeat"
            try:
                parsed = r.json()
                if isinstance(parsed, dict):
                    rj = parsed
            except ValueError:
                pass
    except DownstreamDown:
        pass
    h["ct_functional"] = ct_functional
    if ctx.repo.pg is not None and ctx.repo.pg.ok:
        await ctx.repo.pg.update_hospital_tpl(hfr_id, hb)
    if applied == "router_tpl_heartbeat" and rj.get("diversion_logged"):
        await ctx.ledger.sync_incident(ctx, diversion_stream_id(hfr_id))
        affected = rj.get("affected_incident_ids")
        if isinstance(affected, list):
            for inc_id in affected:
                await ctx.ledger.sync_incident(ctx, str(inc_id))
    row = {k: h[k] for k in ("hfr_id", "name", "district", "lat", "lon", "pm_rahat_empanelled", "tpl_tier")
           if k in h}
    await ctx.bus.emit("hospital.tpl_updated", None, {**row, **hb, "last_heartbeat_at": ctx.clock.now().isoformat(),
                                                      "source": "chaos", "applied_via": applied},
                       forward=(applied != "router_tpl_heartbeat"))
    return applied
