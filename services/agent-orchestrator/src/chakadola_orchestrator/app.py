"""FastAPI :8080 public gateway / BFF for CHAKADOLA (all 18 openapi routes + helper reads)."""

from __future__ import annotations

import json
import logging
import os
import re
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi
from starlette.datastructures import MutableHeaders

from .clock import Clock
from .config import Settings
from .context import AppContext, build_context
from .ledger_store import reload_recent
from .problem import install_problem_handlers
from .routes import audit, hospital, ingest, pmrahat, reads, simulator, stream, triage, vision_ml

log = logging.getLogger("chakadola.orchestrator")

OPENAPI_TAGS: list[dict[str, str]] = [
    {
        "name": "Ingestion",
        "description": "Multi-sensor crash detection: RTSP MOI (API-01), AIS-140 (API-02), Mobile/2G SOS (API-03).",
    },
    {
        "name": "Clinical Triage & Routing",
        "description": "R-01 ATLS voice FSM (API-04), Capacitated TPL solver (API-05), Rakshak dispatch (API-06).",
    },
    {
        "name": "Hospital TPL & UHI Blood",
        "description": "ER TPL shift heartbeat (API-07), 30-min bay/blood soft-lock (API-08), e-RaktKosh UHI (API-09).",
    },
    {
        "name": "PM-RAHAT & Rah-Veer",
        "description": "Gazette S.O. 2489(E) eDAR <-> TMS 2.0 (API-10/11) & Zero-PII Ed25519 Rah-Veer PoA (API-12/13).",
    },
    {
        "name": "Merkle Audit & BSA Sec 63",
        "description": "RFC 6962 SHA-256 proofs & BSA Sec 63 PDF (API-14), ATCS wave (API-15), GeoJSON (API-16).",
    },
    {
        "name": "Vision & ML Lab",
        "description": "YOLO11n + M-02b dashcam inspector, M-03 1D-TCN IMU, M-09 survival hazard, M-10 Hawkes staging.",
    },
    {
        "name": "Simulator & Stream",
        "description": "Split-screen replay & chaos fault injector (API-17), SSE command bus (API-18), and health.",
    },
]


def _fix_yaml11_bool_enums(node: Any) -> Any:
    """Repair PyYAML YAML-1.1 coercion where unquoted YES/NO in string enums loaded as True/False."""
    if isinstance(node, dict):
        out = {k: _fix_yaml11_bool_enums(v) for k, v in node.items()}
        typ = out.get("type")
        is_str = typ == "string" or (isinstance(typ, list) and "string" in typ)
        if is_str and isinstance(out.get("enum"), list):
            out["enum"] = ["YES" if x is True else ("NO" if x is False else x) for x in out["enum"]]
        return out
    if isinstance(node, list):
        return [_fix_yaml11_bool_enums(x) for x in node]
    return node


_UNQUOTED_DESC_RE = re.compile(r"^(\s*(?:description|summary):\s+)(?![\"'|>])(.+:\s+.+)$", re.MULTILINE)


def _safe_yaml_load(text: str, yaml_mod: Any) -> Any:
    try:
        return yaml_mod.safe_load(text)
    except Exception:  # noqa: BLE001
        repaired = _UNQUOTED_DESC_RE.sub(lambda m: f"{m.group(1)}{json.dumps(m.group(2).strip())}", text)
        return yaml_mod.safe_load(repaired)


def _load_canonical_openapi(spec_path: Path) -> dict[str, Any] | None:
    if not spec_path.is_file():
        return None
    try:
        import yaml

        raw = _safe_yaml_load(spec_path.read_text(encoding="utf-8"), yaml)
        if not isinstance(raw, dict) or "paths" not in raw:
            return None
        cleaned: dict[str, Any] = _fix_yaml11_bool_enums(raw)
        if isinstance(cleaned.get("paths"), dict):
            cleaned["paths"].pop("/internal/incidents/upsert", None)
        cleaned.setdefault("tags", OPENAPI_TAGS)
        return cleaned
    except Exception as exc:  # noqa: BLE001
        log.warning("falling back to generated OpenAPI schema: %s", exc)
        return None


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
        close_fn = getattr(ctx.repo.pg, "close", None)
        if callable(close_fn):
            close_fn()
        await ctx.voice.aclose()
        await ctx.ds.aclose()

    app = FastAPI(
        title="CHAKADOLA agent-orchestrator gateway",
        version="1.0.0",
        openapi_tags=OPENAPI_TAGS,
        lifespan=lifespan,
    )
    app.state.ctx = ctx
    app.add_middleware(_SecurityHeadersMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(ctx.settings.cors_origins),
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=[
            "Accept", "Authorization", "Cache-Control", "Content-Type", "Idempotency-Key",
            "Last-Event-ID", "X-Chakadola-Hmac-Sha256", "X-Ed25519-Pubkey", "X-Ed25519-Signature",
        ],
        expose_headers=[
            "X-Chakadola-Source", "X-Chakadola-Degraded", "X-Chakadola-Solver",
            "X-Chakadola-Voice-Tier", "Idempotent-Replayed", "X-Merkle-Root", "X-Generation-Micros",
        ],
    )
    install_problem_handlers(app)
    for r in (reads, ingest, triage, hospital, pmrahat, audit, simulator, stream, vision_ml):
        app.include_router(r.router)

    def _custom_openapi() -> dict[str, Any]:
        if app.openapi_schema:
            return app.openapi_schema
        canonical = _load_canonical_openapi(ctx.settings.repo_root / "api" / "openapi.yaml")
        if canonical is not None:
            app.openapi_schema = canonical
            return app.openapi_schema
        app.openapi_schema = get_openapi(
            title=app.title, version=app.version, routes=app.routes, tags=OPENAPI_TAGS
        )
        return app.openapi_schema

    app.openapi = _custom_openapi  # type: ignore[method-assign]
    return app


def main() -> None:
    import uvicorn

    logging.basicConfig(level=logging.INFO)
    host, _, port = os.getenv("AGENT_ORCHESTRATOR_BIND", "0.0.0.0:8080").rpartition(":")
    uvicorn.run(create_app(), host=host or "0.0.0.0", port=int(port or 8080))


if __name__ == "__main__":
    main()
