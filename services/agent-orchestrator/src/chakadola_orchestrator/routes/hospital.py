"""API-07/08/09 (router proxies) + hospital / ambulance / rakshak reads + chaos toggle."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Header, Request, Response
from fastapi.responses import JSONResponse

from ..chaos_service import apply_ct
from ..clock import iso
from ..downstream import DownstreamDown
from ..models import ChaosRequest
from ..problem import ProblemError
from .common import get_ctx, passthrough

router = APIRouter()


@router.post("/api/v1/hospitals/{hfr_id}/tpl-heartbeat")
async def tpl_heartbeat(hfr_id: str, request: Request) -> Response:
    ctx = get_ctx(request)
    resp = await ctx.ds.strict("router", "POST", f"/api/v1/hospitals/{hfr_id}/tpl-heartbeat",
                               content=await request.body(), headers={"content-type": "application/json"})
    if resp.status_code < 300:
        await ctx.bus.emit("hospital.tpl_updated", None, {"hfr_id": hfr_id, **_safe_json(resp)})
    return passthrough(resp)


@router.post("/api/v1/hospitals/{hfr_id}/pre-alert")
async def pre_alert(hfr_id: str, request: Request, idempotency_key: str | None = Header(default=None)) -> Response:
    ctx = get_ctx(request)
    headers = {"content-type": "application/json"}
    if idempotency_key:
        headers["Idempotency-Key"] = idempotency_key
    resp = await ctx.ds.strict("router", "POST", f"/api/v1/hospitals/{hfr_id}/pre-alert",
                               content=await request.body(), headers=headers)
    if resp.status_code < 300:
        data = _safe_json(resp)
        await ctx.bus.emit("hospital.prealert", data.get("incident_id"), {**data, "hfr_id": hfr_id})
        await ctx.ledger.sync_incident(ctx, data.get("incident_id"))  # router appended T3_ER_SOFTLOCK_ADMITTED
    return passthrough(resp)


@router.post("/api/v1/uhi/blood-stock/search")
async def blood_search(request: Request) -> Response:
    ctx = get_ctx(request)
    resp = await ctx.ds.strict("router", "POST", "/api/v1/uhi/blood-stock/search", content=await request.body(),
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
        row = {**h, "last_heartbeat_at": now, "blood": ctx.seed.blood.get(h["hfr_id"])}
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
    return list(get_ctx(request).seed.ambulances.values())


@router.get("/api/v1/rakshaks")
async def rakshaks(request: Request) -> list[dict[str, Any]]:
    return [{k: v for k, v in r.items() if k != "contact_cipher_aes256"} for r in get_ctx(request).seed.rakshaks]


@router.post("/api/v1/simulator/chaos")
async def chaos(body: ChaosRequest, request: Request) -> dict[str, Any]:
    ctx = get_ctx(request)
    if ctx.seed.hospital(body.hfr_id) is None:
        raise ProblemError(404, "NOT_FOUND", "hospital not found", f"No hospital {body.hfr_id}")
    applied = await apply_ct(ctx, body.hfr_id, body.ct_functional)
    return {"hfr_id": body.hfr_id, "ct_functional": body.ct_functional, "applied_via": applied,
            "chaos_ct_down": sorted(ctx.chaos_ct_down)}
