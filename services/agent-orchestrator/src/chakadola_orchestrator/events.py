"""Event emission: local broadcast (SSE fallback) + best-effort fan-out via ingestor POST /internal/events."""

from __future__ import annotations

import asyncio
import json
import logging
import time
import uuid
from collections import deque
from typing import Any

from .downstream import Downstream, DownstreamDown

log = logging.getLogger(__name__)


class EventBus:
    def __init__(self, downstream: Downstream) -> None:
        self.downstream = downstream
        self.subscribers: set[asyncio.Queue[dict[str, Any]]] = set()
        self.recent: deque[dict[str, Any]] = deque(maxlen=500)
        self.forwarded = 0
        self.forward_failures = 0

    async def emit(self, type_: str, incident_id: str | None, payload: dict[str, Any], forward: bool = True) -> dict:
        env = {"event_id": str(uuid.uuid4()), "type": type_, "incident_id": incident_id,
               "ts_ms": int(time.time() * 1000), "payload": payload}
        self.recent.append(env)
        for q in list(self.subscribers):
            if q.qsize() < 1000:
                q.put_nowait(env)
        if forward:
            try:
                r = await self.downstream.request(
                    "ingestor", "POST", "/internal/events",
                    json={"type": type_, "incident_id": incident_id, "payload": payload}, timeout=0.6,
                )
                if r.status_code < 300:
                    self.forwarded += 1
                else:
                    self.forward_failures += 1
            except DownstreamDown:
                self.forward_failures += 1
        return env

    def subscribe(self) -> asyncio.Queue[dict[str, Any]]:
        q: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
        self.subscribers.add(q)
        return q

    def unsubscribe(self, q: asyncio.Queue[dict[str, Any]]) -> None:
        self.subscribers.discard(q)


def sse_format(env: dict[str, Any]) -> bytes:
    return f"event: {env['type']}\ndata: {json.dumps(env, default=str)}\n\n".encode()
