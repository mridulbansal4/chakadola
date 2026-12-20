"""Shared route helpers: context lookup, validation, streaming body caps, and bounded idempotency."""

from __future__ import annotations

import asyncio
import hashlib
import json
import re
import time
import urllib.parse
import uuid
from collections import OrderedDict
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

import httpx
from fastapi import Request, Response
from fastapi.responses import JSONResponse

from ..context import AppContext
from ..problem import ProblemError

MAX_JSON_PROXY_BYTES = 256 * 1024  # 256 KiB cap for JSON proxy endpoints (SEC-05)
MAX_IDEMPOTENCY_ENTRIES = 4096
IDEMPOTENCY_TTL_S = 86_400.0  # 24h TTL per API_SPEC.md
MAX_IDEM_LOCKS = 1024

_HFR_RE = re.compile(r"^[A-Z0-9_-]{4,32}$")
_IDEM_LOCKS: OrderedDict[str, asyncio.Lock] = OrderedDict()


def strip_nul(val: Any) -> Any:
    """Recursively strip PostgreSQL-illegal NUL (0x00) bytes from request strings."""
    if isinstance(val, str):
        return val.replace("\x00", "")
    if isinstance(val, dict):
        return {strip_nul(k): strip_nul(v) for k, v in val.items()}
    if isinstance(val, list):
        return [strip_nul(x) for x in val]
    return val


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


def require_hfr_id(value: str) -> str:
    cleaned = value.strip() if isinstance(value, str) else ""
    if not _HFR_RE.fullmatch(cleaned):
        raise ProblemError(
            400, "INVALID_HFR_ID", "Invalid facility identifier",
            "hfr_id must match ^[A-Z0-9_-]{4,32}$.",
        )
    return urllib.parse.quote(cleaned, safe="")


async def read_bounded_body(request: Request, max_bytes: int = MAX_JSON_PROXY_BYTES) -> bytes:
    """Stream HTTP request body in chunks and abort immediately with 413 on overflow (SEC-05)."""
    cl = request.headers.get("content-length")
    if cl is not None:
        try:
            if int(cl) > max_bytes:
                raise ProblemError(
                    413, "PAYLOAD_TOO_LARGE", "Request payload too large",
                    f"Request body exceeds maximum of {max_bytes} bytes.",
                )
        except ValueError:
            pass
    buf = bytearray()
    async for chunk in request.stream():
        buf.extend(chunk)
        if len(buf) > max_bytes:
            raise ProblemError(
                413, "PAYLOAD_TOO_LARGE", "Request payload too large",
                f"Request body exceeds maximum of {max_bytes} bytes.",
            )
    return bytes(buf)


def _payload_sha256(payload: Any) -> str:
    if payload is None:
        return "0" * 64
    if isinstance(payload, bytes):
        return hashlib.sha256(payload).hexdigest()
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()


def _idem_cache_key(scope: str, key: str) -> str:
    return f"{scope}:{key}"


@asynccontextmanager
async def idem_lock(scope: str, key: str | None) -> AsyncIterator[None]:
    """Per-(scope, key) bounded LRU asyncio.Lock preventing concurrent duplicate execution."""
    if not key:
        yield
        return
    ck = _idem_cache_key(scope, key)
    lk = _IDEM_LOCKS.get(ck)
    if lk is None:
        lk = asyncio.Lock()
        _IDEM_LOCKS[ck] = lk
        while len(_IDEM_LOCKS) > MAX_IDEM_LOCKS:
            for old_k, old_lk in list(_IDEM_LOCKS.items()):
                if not old_lk.locked():
                    _IDEM_LOCKS.pop(old_k, None)
                    break
            else:
                break
    else:
        _IDEM_LOCKS.move_to_end(ck)
    async with lk:
        yield


def idem_lookup(
    ctx: AppContext,
    scope: str,
    key: str | None,
    resource_id: str = "",
    payload: Any = None,
) -> JSONResponse | None:
    if not key:
        return None
    ck = _idem_cache_key(scope, key)
    hit = ctx.repo.idempotency.get(ck)
    if hit is None:
        return None
    stored_scope, stored_res, stored_hash, status, body, ts_mono = hit
    if time.monotonic() - ts_mono > IDEMPOTENCY_TTL_S:
        ctx.repo.idempotency.pop(ck, None)
        return None
    b_hash = _payload_sha256(payload)
    if (stored_scope, stored_res, stored_hash) != (scope, resource_id, b_hash):
        raise ProblemError(
            409, "IDEMPOTENCY_KEY_CONFLICT", "Idempotency-Key conflict",
            "Idempotency-Key was already used with a different resource or request payload.",
        )
    ctx.repo.idempotency.move_to_end(ck)
    return JSONResponse(body, status_code=status, headers={"Idempotent-Replayed": "true"})


def idem_store(
    ctx: AppContext,
    scope: str,
    key: str | None,
    status: int,
    body: Any,
    resource_id: str = "",
    payload: Any = None,
) -> None:
    if not key:
        return
    ck = _idem_cache_key(scope, key)
    ctx.repo.idempotency[ck] = (scope, resource_id, _payload_sha256(payload), status, body, time.monotonic())
    ctx.repo.idempotency.move_to_end(ck)
    while len(ctx.repo.idempotency) > MAX_IDEMPOTENCY_ENTRIES:
        ctx.repo.idempotency.popitem(last=False)
