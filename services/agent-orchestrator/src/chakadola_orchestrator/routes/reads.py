"""Health + incident reads."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Query, Request

from ..clock import iso
from ..incidents import incident_detail, public_incident, set_status
from ..problem import ProblemError, not_found
from ..routing_service import release_ambulances_async
from .common import get_ctx, require_uuid

router = APIRouter()


def _parse_detected_utc(ts: Any) -> datetime:
    if isinstance(ts, str) and ts:
        try:
            dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
            return dt if dt.tzinfo is not None else dt.replace(tzinfo=UTC)
        except ValueError:
            pass
    return datetime.min.replace(tzinfo=UTC)


@router.get("/health")
async def health(request: Request) -> dict[str, Any]:
    ctx = get_ctx(request)
    downstream = await ctx.ds.health()
    out: dict[str, Any] = {
        "status": "ok", "service": "chakadola-agent-orchestrator",
        "dpi_adapter_mode": ctx.settings.dpi_adapter_mode, "adapter_mode_serving": ctx.mode_served,
        "simulated_now_utc": iso(ctx.clock.now()),
        "node_ed25519_pubkey": ctx.ds.last_router_pubkey,
        "live_ai": {"credentials_present": ctx.live.credentials_present(), "enabled": ctx.live.enabled(),
                    "adk_agents_built": ctx.adk_agents is not None, "degraded": bool(ctx.live.last_error)},
        "live_ai_degraded": bool(ctx.live.last_error),
        "persistence": ctx.repo.backend,
        "persistence_degraded": bool(ctx.repo.pg and ctx.repo.pg.last_error),
        "downstream": downstream,
        "atls_catalog": {"version": ctx.catalog.version, "sha256": ctx.catalog.sha256,
                         "prompts": len(ctx.catalog.ids), "clinical_review_status": ctx.catalog.review_status},
        "voice": ctx.voice.status(),
        "clock_offset_hours": round(ctx.clock.offset_hours, 3),
        "events": {"forwarded": ctx.bus.forwarded, "forward_failures": ctx.bus.forward_failures},
    }
    if ctx.ds.last_router_dev_seed is not None:
        out["dev_default_seed"] = ctx.ds.last_router_dev_seed
    return out


@router.get("/api/v1/incidents")
async def list_incidents(
    request: Request,
    status: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
) -> list[dict[str, Any]]:
    ctx = get_ctx(request)
    incs = sorted(
        ctx.repo.incidents.values(),
        key=lambda i: _parse_detected_utc(i.get("detected_at_utc")),
        reverse=True,
    )
    out = []
    for inc in incs:
        if status and inc["status"] != status:
            continue
        iid = inc["incident_id"]
        tri = (ctx.repo.triage.get(iid) or [None])[-1]
        rt = (ctx.repo.routes.get(iid) or [None])[-1]
        case = ctx.repo.case_for_incident(iid)
        out.append({**public_incident(inc),
                    "latest_triage_node": tri["fsm_node"] if tri else None,
                    "selected_optimal_hfr": rt["selected_optimal_hfr"] if rt else None,
                    "stabilize_pitstop_hfr": rt.get("stabilize_pitstop_hfr") if rt else None,
                    "pm_rahat_case_status": case["case_status"] if case else None})
        if len(out) >= limit:
            break
    return out


@router.get("/api/v1/incidents/{incident_id}")
async def get_incident(incident_id: str, request: Request) -> dict[str, Any]:
    ctx = get_ctx(request)
    iid = require_uuid(incident_id)
    inc = ctx.repo.incidents.get(iid)
    if inc is None:
        raise not_found("incident", iid)
    return incident_detail(ctx, inc)


@router.post("/api/v1/incidents/{incident_id}/cancel")
async def cancel_incident(incident_id: str, request: Request) -> dict[str, Any]:
    ctx = get_ctx(request)
    iid = require_uuid(incident_id)
    inc = ctx.repo.incidents.get(iid)
    if inc is None:
        raise not_found("incident", iid)
    case = ctx.repo.case_for_incident(iid)
    if case and case.get("police_verified_at"):
        raise ProblemError(
            409, "INCIDENT_NOT_CANCELLABLE", "Cannot cancel police-verified incident",
            "Incident already has a police-verified PM-RAHAT case.",
        )
    if inc["status"] not in ("DETECTED", "RAKSHAK_MOBILIZED", "TRIAGED", "CANCELLED_FALSE_ALARM"):
        raise ProblemError(
            409, "INCIDENT_NOT_CANCELLABLE", "Incident already in active transport or hospital care",
            f"Incident in status {inc['status']} cannot be cancelled as a false alarm.",
        )
    await set_status(ctx, inc, "CANCELLED_FALSE_ALARM", ("DETECTED", "RAKSHAK_MOBILIZED", "TRIAGED"))
    await release_ambulances_async(ctx, iid)
    return public_incident(inc)
