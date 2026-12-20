"""FastAPI :8080 public gateway / BFF for CHAKADOLA (all 18 openapi routes + helper reads)."""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.datastructures import MutableHeaders

from .clock import Clock
from .config import Settings
from .context import AppContext, build_context
from .ledger_store import reload_recent
from .problem import install_problem_handlers
from .routes import audit, hospital, ingest, pmrahat, reads, simulator, stream, triage, vision_ml

log = logging.getLogger("chakadola.orchestrator")


class _SecurityHeadersMiddleware:
    """Pure ASGI security-headers middleware (zero stream buffering for SSE / multipart)."""

    def __init__(self, app: Any) -> None:
        self.app = app

    async def __call__(self, scope: dict[str, Any], receive: Any, send: Any) -> None:
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return
        path = str(scope.get("path") or "")

        async def send_with_headers(message: dict[str, Any]) -> None:
            if message.get("type") == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers.setdefault("X-Content-Type-Options", "nosniff")
                headers.setdefault("Referrer-Policy", "no-referrer")
                headers.setdefault("X-Frame-Options", "DENY")
                if path.startswith("/api/"):
                    headers.setdefault("Cache-Control", "no-store")
            await send(message)

        await self.app(scope, receive, send_with_headers)


def create_app(
    settings: Settings | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
    voice_transport: httpx.AsyncBaseTransport | None = None,
    clock: Clock | None = None,
) -> FastAPI:
    ctx: AppContext = build_context(settings, transport, voice_transport, clock)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        if ctx.repo.pg is not None:
            ok = await ctx.repo.pg.connect()
            log.warning("persistence: %s%s", "postgres" if ok else "memory",
                        "" if ok else f" (DATABASE_URL unreachable: {ctx.repo.pg.last_error})")
            if ok:
                await ctx.ledger.load(ctx.repo.pg)
                await reload_recent(ctx)
        else:
            log.warning("persistence: memory (DATABASE_URL not set)")
        log.warning("DPI_ADAPTER_MODE=%s serving=%s", ctx.settings.dpi_adapter_mode, ctx.mode_served)
        yield
        await ctx.ds.aclose()

    app = FastAPI(title="CHAKADOLA agent-orchestrator gateway", version="1.0.0", lifespan=lifespan)
    app.state.ctx = ctx
    app.add_middleware(_SecurityHeadersMiddleware)
    app.add_middleware(
        CORSMiddleware, allow_origins=list(ctx.settings.cors_origins), allow_credentials=True,
        allow_methods=["*"], allow_headers=["*"],
        expose_headers=[
            "X-Chakadola-Source", "X-Chakadola-Degraded", "X-Chakadola-Solver",
            "X-Chakadola-Voice-Tier", "Idempotent-Replayed",
        ],
    )
    install_problem_handlers(app)
    for r in (reads, ingest, triage, hospital, pmrahat, audit, simulator, stream, vision_ml):
        app.include_router(r.router)
    return app


def main() -> None:
    import uvicorn

    logging.basicConfig(level=logging.INFO)
    uvicorn.run(create_app(), host="0.0.0.0", port=8080)


if __name__ == "__main__":
    main()
