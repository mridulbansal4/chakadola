"""Shared route helpers."""

from __future__ import annotations

import uuid
from typing import Any

import httpx
from fastapi import Request, Response
from fastapi.responses import JSONResponse

from ..context import AppContext
from ..problem import ProblemError


def get_ctx(request: Request) -> AppContext:
    return request.app.state.ctx  # type: ignore[no-any-return]


def passthrough(resp: httpx.Response, rewrite: dict[str, Any] | None = None) -> Response:
    ctype = resp.headers.get("content-type", "application/json")
    if rewrite is not None:
        return JSONResponse(rewrite, status_code=resp.status_code)
    return Response(resp.content, status_code=resp.status_code, media_type=ctype.split(";")[0])


def require_uuid(value: str, name: str = "incident_id") -> str:
    try:
        return str(uuid.UUID(value))
    except ValueError as exc:
        raise ProblemError(400, "INVALID_UUID", "Invalid identifier", f"{name} must be a UUID") from exc


def idem_lookup(ctx: AppContext, scope: str, key: str | None) -> JSONResponse | None:
    if not key:
        return None
    hit = ctx.repo.idempotency.get((scope, key))
    if hit is None:
        return None
    status, body = hit
    return JSONResponse(body, status_code=status, headers={"Idempotent-Replayed": "true"})


def idem_store(ctx: AppContext, scope: str, key: str | None, status: int, body: Any) -> None:
    if key:
        ctx.repo.idempotency[(scope, key)] = (status, body)
