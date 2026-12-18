"""API-17 judge simulator replay."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request

from ..models import ReplayRequest
from ..simulator import run_replay
from .common import get_ctx

router = APIRouter()


@router.post("/api/v1/simulator/replay")
async def replay(body: ReplayRequest, request: Request) -> dict[str, Any]:
    ctx = get_ctx(request)
    out = await run_replay(ctx, body.model_dump())
    ctx.repo.replays[out["replay_run_id"]] = out
    return out
