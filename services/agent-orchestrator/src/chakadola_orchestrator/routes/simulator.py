"""API-17 judge simulator replay."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request

from ..models import ReplayRequest
from ..problem import ProblemError
from ..simulator import run_replay
from .common import get_ctx

router = APIRouter()


MAX_REPLAY_HISTORY = 64


@router.post("/api/v1/simulator/replay")
async def replay(body: ReplayRequest, request: Request) -> dict[str, Any]:
    ctx = get_ctx(request)
    if ctx.settings.live_mode:
        raise ProblemError(403, "SANDBOX_ONLY", "Simulator replay disabled", "Only available in sandbox_local mode")
    out = await run_replay(ctx, body.model_dump())
    ctx.repo.replays[out["replay_run_id"]] = out
    while len(ctx.repo.replays) > MAX_REPLAY_HISTORY:
        del ctx.repo.replays[next(iter(ctx.repo.replays))]
    return out
