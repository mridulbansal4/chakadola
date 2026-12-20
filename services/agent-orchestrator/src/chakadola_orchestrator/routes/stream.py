"""API-18 SSE: proxy the ingestor event bus; if it is down, serve the orchestrator's local broadcast."""

from __future__ import annotations

import asyncio
import time
import uuid
from collections.abc import AsyncIterator

import httpx
from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse

from ..context import AppContext
from ..events import sse_format
from .common import get_ctx, require_uuid

router = APIRouter()
HEARTBEAT_S = 15.0


async def _local(
    ctx: AppContext, request: Request, incident_id: str | None, last_event_id: str | None = None
) -> AsyncIterator[bytes]:
    q = ctx.bus.subscribe()
    try:
        yield b": chakadola-orchestrator local event bus (ingestor unreachable)\n\n"
        missed, lagged = ctx.bus.replay_after(last_event_id, incident_id)
        if lagged:
            lag_env = {
                "event_id": str(uuid.uuid4()),
                "type": "stream.lagged",
                "incident_id": incident_id,
                "ts_ms": int(time.time() * 1000),
                "payload": {"last_event_id": last_event_id, "reason": "event_evicted_or_restarted"},
            }
            yield sse_format(lag_env)
        for env in missed:
            yield sse_format(env)
        while not await request.is_disconnected():
            try:
                env = await asyncio.wait_for(q.get(), timeout=HEARTBEAT_S)
            except TimeoutError:
                yield b": heartbeat\n\n"
                continue
            if incident_id and env.get("incident_id") not in (None, incident_id):
                continue
            yield sse_format(env)
    finally:
        ctx.bus.unsubscribe(q)


async def _proxy(
    ctx: AppContext, request: Request, incident_id: str | None, last_event_id: str | None
) -> AsyncIterator[bytes]:
    params = {"incident_id": incident_id} if incident_id else None
    headers = {"Last-Event-ID": last_event_id} if last_event_id else None
    url = ctx.ds.url("ingestor", "/api/v1/stream/events")
    try:
        async with ctx.ds.client.stream("GET", url, params=params, headers=headers,
                                        timeout=httpx.Timeout(5.0, read=None)) as resp:
            if resp.status_code >= 400:
                raise httpx.HTTPStatusError("bad status", request=resp.request, response=resp)
            async for chunk in resp.aiter_bytes():
                if await request.is_disconnected():
                    return
                yield chunk
            return
    except (httpx.HTTPError, OSError):
        pass
    async for chunk in _local(ctx, request, incident_id, last_event_id):
        yield chunk


@router.get("/api/v1/stream/events")
async def stream_events(request: Request, incident_id: str | None = None) -> StreamingResponse:
    ctx = get_ctx(request)
    iid = require_uuid(incident_id) if incident_id is not None else None
    last_event_id = (request.headers.get("last-event-id") or "").strip() or None
    return StreamingResponse(_proxy(ctx, request, iid, last_event_id), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
