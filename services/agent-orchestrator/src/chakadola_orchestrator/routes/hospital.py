"""API-07/08/09 (router proxies) + hospital / ambulance / rakshak reads + chaos toggle."""

from __future__ import annotations

import json
from datetime import timedelta
from typing import Any

from fastapi import APIRouter, Header, Request, Response
from fastapi.responses import JSONResponse

from ..chaos_service import apply_ct
from ..clock import iso
from ..downstream import DownstreamDown
from ..incidents import set_status
from ..ledger_store import diversion_stream_id
from ..models import ChaosRequest
from ..problem import ProblemError
from ..routing_service import expire_stale_ambulances, release_ambulances_async
from .common import (
    get_ctx,
    idem_lock,
    idem_lookup,
    idem_store,
    passthrough,
    read_bounded_body,
    require_hfr_id,
    require_uuid,
    strip_nul,
)

router = APIRouter()


def _build_mist_fields(
    incident: dict[str, Any], triage: dict[str, Any] | None, route: dict[str, Any] | None
) -> dict[str, str]:
    moi = incident.get("moi_vector") or {}
    t = triage or {}
    sv = t.get("syndromic_vector") or {}
    flags: list[str] = []
    if moi.get("ejection_flag") or moi.get("rider_ejection_flag"):
        flags.append("ejection")
    for k in ("rollover_flag", "entrapment_flag", "fire_smoke_flag"):
        if moi.get(k):
            flags.append(k.replace("_flag", ""))
    mech = (
        f"{moi.get('delta_v_kmh', 'n/a')} km/h delta-v, "
        f"{', '.join(flags) or 'no ejection/rollover'}, {incident.get('chainage_nh', '')}"
    ).strip(", ")
    ranked = sorted(sv.items(), key=lambda kv: -float(kv[1]))[:3]
    inj = ("suspected " + ", ".join(f"{k} {float(v):.2f}" for k, v in ranked)) if ranked else "pending triage"
    signs = (
        f"airway {t.get('airway_status', 'UNKNOWN')}, severe bleed {t.get('hemorrhage_severe', 'unknown')}, "
        f"unresponsive {t.get('gcs_proxy_unconscious', 'unknown')}, SI est {t.get('shock_index_est', 'n/a')}"
    )
    if route:
        pit = route.get("stabilize_pitstop_hfr")
        treat = (
            f"to {route.get('selected_optimal_hfr')}"
            + (f" via airway pit-stop {pit}" if pit else "")
            + f", ETA {route.get('chakadola_eta_min', 'n/a')} min"
        )
    else:
        treat = "ATLS bystander protocol active; routing in progress"
    return {"mechanism": mech, "injuries": inj, "signs": signs, "treatment": treat}


@router.post("/api/v1/hospitals/{hfr_id}/tpl-heartbeat")
async def tpl_heartbeat(
    hfr_id: str, request: Request, idempotency_key: str | None = Header(default=None)
) -> Response:
    ctx = get_ctx(request)
    safe_hfr = require_hfr_id(hfr_id)
    raw = await read_bounded_body(request)
    try:
        req_json = strip_nul(json.loads(raw or b"{}"))
    except ValueError as exc:
        raise ProblemError(400, "MALFORMED_JSON", "Malformed JSON", "Body is not valid JSON") from exc

    async with idem_lock("api07", idempotency_key):
        if isinstance(req_json, dict) and (
            hit := idem_lookup(ctx, "api07", idempotency_key, safe_hfr, req_json)
        ) is not None:
            return hit
        headers = {"content-type": "application/json"}
        if idempotency_key:
            headers["Idempotency-Key"] = idempotency_key
        resp = await ctx.ds.strict(
            "router", "POST", f"/api/v1/hospitals/{safe_hfr}/tpl-heartbeat", content=raw, headers=headers
        )
        if resp.status_code < 300:
            data = _safe_json(resp)
            if isinstance(req_json, dict):
                seed_row = ctx.seed.hospital(safe_hfr)
                is_chc = bool(seed_row and seed_row.get("tpl_tier") == "LEVEL_4_CHC")
                if req_json.get("ct_functional") is True and not is_chc:
                    ctx.chaos_ct_down.discard(safe_hfr)
                if seed_row is not None:
                    for k in (
                        "ct_functional", "neurosurgeon_on_call", "ortho_on_call",
                        "icu_ventilators_free", "ot_available", "airway_bay_ready",
                    ):
                        if k in req_json:
                            if is_chc and k in ("ct_functional", "neurosurgeon_on_call", "ot_available"):
                                seed_row[k] = False
                            elif is_chc and k == "icu_ventilators_free":
                                seed_row[k] = 0
                            else:
                                seed_row[k] = req_json[k]
                if ctx.repo.pg is not None and ctx.repo.pg.ok:
                    await ctx.repo.pg.update_hospital_tpl(safe_hfr, data or req_json)

            if data.get("diversion_logged") or data.get("diversion_merkle_logged"):
                await ctx.ledger.sync_incident(ctx, diversion_stream_id(safe_hfr))
                for aid in data.get("affected_incident_ids") or []:
                    if aid:
                        await ctx.ledger.sync_incident(ctx, str(aid))

            data.setdefault("diversion_merkle_logged", bool(data.get("diversion_logged", False)))
            data.setdefault("next_pulse_due_at", iso(ctx.clock.now() + timedelta(hours=8)))
            forward_sse = "o_neg_available_after_softlocks" not in data
            await ctx.bus.emit("hospital.tpl_updated", None, {"hfr_id": safe_hfr, **data}, forward=forward_sse)
            if isinstance(req_json, dict):
                idem_store(ctx, "api07", idempotency_key, resp.status_code, data, safe_hfr, req_json)
            return passthrough(resp, data)
        return passthrough(resp)


@router.post("/api/v1/hospitals/{hfr_id}/pre-alert")
async def pre_alert(hfr_id: str, request: Request, idempotency_key: str | None = Header(default=None)) -> Response:
    ctx = get_ctx(request)
    safe_hfr = require_hfr_id(hfr_id)
    raw = await read_bounded_body(request)
    try:
        req_json = strip_nul(json.loads(raw or b"{}"))
    except ValueError as exc:
        raise ProblemError(400, "MALFORMED_JSON", "Malformed JSON", "Body is not valid JSON") from exc

    inc_id: str | None = None
    if isinstance(req_json, dict):
        raw_inc = req_json.get("incident_id")
        if raw_inc is not None and str(raw_inc) != "":
            inc_id = require_uuid(str(raw_inc))
        raw_dec = req_json.get("decision_id")
        if raw_dec is not None and str(raw_dec) != "":
            require_uuid(str(raw_dec), "decision_id")

    if inc_id and ctx.settings.live_mode and inc_id not in ctx.repo.incidents:
        raise ProblemError(404, "NOT_FOUND", "incident not found", f"No active incident {inc_id}")

    scope_id = f"{safe_hfr}:{inc_id or ''}"
    async with idem_lock("api08", idempotency_key):
        if isinstance(req_json, dict) and (
            hit := idem_lookup(ctx, "api08", idempotency_key, scope_id, req_json)
        ) is not None:
            return hit

        forward_raw = raw
        if isinstance(req_json, dict) and inc_id and inc_id in ctx.repo.incidents and not req_json.get("mist"):
            inc_obj = ctx.repo.incidents[inc_id]
            tri_obj = (ctx.repo.triage.get(inc_id) or [None])[-1]
            rt_obj = (ctx.repo.routes.get(inc_id) or [None])[-1]
            enriched = {**req_json, "mist": _build_mist_fields(inc_obj, tri_obj, rt_obj)}
            forward_raw = json.dumps(enriched).encode("utf-8")

        headers = {"content-type": "application/json"}
        if idempotency_key:
            headers["Idempotency-Key"] = idempotency_key
        resp = await ctx.ds.strict(
            "router", "POST", f"/api/v1/hospitals/{safe_hfr}/pre-alert", content=forward_raw, headers=headers
        )
        if resp.status_code < 300:
            data = _safe_json(resp)
            resolved_inc = str(data.get("incident_id") or inc_id or "") or None
            forward_sse = "merkle_leaf_index" not in data
            await ctx.bus.emit(
                "hospital.prealert",
                resolved_inc,
                {**data, "incident_id": resolved_inc, "hfr_id": safe_hfr},
                forward=forward_sse,
            )
            await ctx.ledger.sync_incident(ctx, resolved_inc)  # router appended T3_ER_SOFTLOCK_ADMITTED
            if resolved_inc and resolved_inc in ctx.repo.incidents:
                inc_target = ctx.repo.incidents[resolved_inc]
                role = req_json.get("role") if isinstance(req_json, dict) else None
                if role == "PITSTOP_8MIN_AIRWAY":
                    await set_status(
                        ctx,
                        inc_target,
                        "PITSTOP_STABILIZING",
                        ("DETECTED", "RAKSHAK_MOBILIZED", "TRIAGED", "AMBULANCE_EN_ROUTE"),
                    )
                else:
                    await set_status(
                        ctx,
                        inc_target,
                        "ER_ADMITTED",
                        ("DETECTED", "RAKSHAK_MOBILIZED", "TRIAGED", "AMBULANCE_EN_ROUTE", "PITSTOP_STABILIZING"),
                    )
                    await release_ambulances_async(ctx, resolved_inc)
            if isinstance(req_json, dict):
                idem_store(ctx, "api08", idempotency_key, resp.status_code, data, scope_id, req_json)
            return passthrough(resp, data)
        return passthrough(resp)


@router.post("/api/v1/uhi/blood-stock/search")
async def blood_search(request: Request) -> Response:
    ctx = get_ctx(request)
    raw = await read_bounded_body(request)
    resp = await ctx.ds.strict("router", "POST", "/api/v1/uhi/blood-stock/search", content=raw,
                               headers={"content-type": "application/json"})
    return passthrough(resp)


def _safe_json(resp: Any) -> dict[str, Any]:
    try:
        data = resp.json()
        return data if isinstance(data, dict) else {}
    except ValueError:
        return {}


def _seed_hospitals(ctx: Any) -> list[dict[str, Any]]:
    now = iso(ctx.clock.now())
    out = []
    for h in ctx.seed.hospitals:
        blood_snap = ctx.seed.blood.get(h["hfr_id"])
        row = {**h, "last_heartbeat_at": now, "blood": blood_snap, "blood_stock": blood_snap}
        if h["hfr_id"] in ctx.chaos_ct_down:
            row["ct_functional"] = False
        out.append(row)
    return out


@router.get("/api/v1/hospitals")
async def hospitals(request: Request) -> Response:
    ctx = get_ctx(request)
    try:
        data = await ctx.ds.json("router", "GET", "/internal/hospitals")
        if isinstance(data, dict):
            data = data.get("hospitals", [])
        for row in data:
            seed_row = ctx.seed.hospital(row.get("hfr_id", "")) if isinstance(row, dict) else None
            if seed_row:
                for k in ("lat", "lon", "name", "district", "kind", "airway_bay_ready"):
                    row.setdefault(k, seed_row.get(k))
        return JSONResponse(data, headers={"X-Chakadola-Source": "chakadola_router"})
    except (DownstreamDown, ValueError):
        return JSONResponse(_seed_hospitals(ctx), headers={"X-Chakadola-Source": "seed_fallback",
                                                           "X-Chakadola-Degraded": "router-unreachable"})


@router.get("/api/v1/ambulances")
async def ambulances(request: Request) -> list[dict[str, Any]]:
    ctx = get_ctx(request)
    expire_stale_ambulances(ctx)
    return [{k: v for k, v in a.items() if not k.startswith("_")} for a in ctx.seed.ambulances.values()]


@router.get("/api/v1/rakshaks")
async def rakshaks(request: Request) -> list[dict[str, Any]]:
    return [{k: v for k, v in r.items() if k != "contact_cipher_aes256"} for r in get_ctx(request).seed.rakshaks]


@router.post("/api/v1/simulator/chaos")
async def chaos(body: ChaosRequest, request: Request) -> dict[str, Any]:
    ctx = get_ctx(request)
    if ctx.settings.live_mode:
        raise ProblemError(403, "SANDBOX_ONLY", "Chaos simulator disabled", "Only available in sandbox_local mode")
    safe_hfr = require_hfr_id(body.hfr_id)
    if ctx.seed.hospital(safe_hfr) is None:
        raise ProblemError(404, "NOT_FOUND", "hospital not found", f"No hospital {safe_hfr}")
    applied = await apply_ct(ctx, safe_hfr, body.ct_functional)
    return {"hfr_id": safe_hfr, "ct_functional": body.ct_functional, "applied_via": applied,
            "chaos_ct_down": sorted(ctx.chaos_ct_down)}
