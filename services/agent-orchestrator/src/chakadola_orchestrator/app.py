"""FastAPI :8080 public gateway / BFF for CHAKADOLA (all 18 openapi routes + helper reads)."""

from __future__ import annotations

import logging
import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .clock import Clock
from .config import Settings
from .context import AppContext, build_context
from .ledger_store import reload_recent
from .problem import install_problem_handlers
from .routes import audit, hospital, ingest, pmrahat, reads, simulator, stream, triage

log = logging.getLogger("chakadola.orchestrator")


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
    app.add_middleware(
        CORSMiddleware, allow_origins=list(ctx.settings.cors_origins), allow_credentials=True,
        allow_methods=["*"], allow_headers=["*"],
        expose_headers=["X-Chakadola-Source", "X-Chakadola-Degraded", "X-Chakadola-Solver", "X-Chakadola-Voice-Tier"],
    )
    install_problem_handlers(app)
    for r in (reads, ingest, triage, hospital, pmrahat, audit, simulator, stream):
        app.include_router(r.router)
    return app


def main() -> None:
    import uvicorn

    logging.basicConfig(level=logging.INFO)
    host, _, port = os.getenv("AGENT_ORCHESTRATOR_BIND", "0.0.0.0:8080").rpartition(":")
    uvicorn.run(create_app(), host=host or "0.0.0.0", port=int(port or 8080))


if __name__ == "__main__":
    main()
