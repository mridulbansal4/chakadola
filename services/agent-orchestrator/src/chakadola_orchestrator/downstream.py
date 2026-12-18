"""Async HTTP client for ingestor (:8081), router+crypto (:8082) and vision (:8083)."""

from __future__ import annotations

import asyncio
from typing import Any

import httpx

from .config import Settings
from .problem import downstream_unavailable


class DownstreamDown(Exception):
    def __init__(self, service: str, cause: str) -> None:
        super().__init__(f"{service}: {cause}")
        self.service = service


class Downstream:
    def __init__(self, settings: Settings, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self.base = {"ingestor": settings.ingestor_url, "router": settings.router_url, "vision": settings.vision_url}
        self.client = httpx.AsyncClient(transport=transport, timeout=settings.downstream_timeout_s)
        self.timeout = settings.downstream_timeout_s

    def url(self, service: str, path: str) -> str:
        return self.base[service] + path

    async def request(self, service: str, method: str, path: str, **kw: Any) -> httpx.Response:
        try:
            return await self.client.request(method, self.url(service, path), **kw)
        except (httpx.TransportError, httpx.TimeoutException) as exc:
            raise DownstreamDown(service, type(exc).__name__) from exc

    async def json(self, service: str, method: str, path: str, **kw: Any) -> Any:
        """Call and return JSON; non-2xx or transport failure => DownstreamDown (caller decides fallback)."""
        r = await self.request(service, method, path, **kw)
        if r.status_code >= 400:
            raise DownstreamDown(service, f"HTTP {r.status_code}")
        return r.json()

    async def strict(self, service: str, method: str, path: str, **kw: Any) -> httpx.Response:
        """For pure proxies: transport failure => RFC 9457 503; HTTP errors are passed through to the caller."""
        try:
            return await self.request(service, method, path, **kw)
        except DownstreamDown as exc:
            raise downstream_unavailable(service) from exc

    async def health(self) -> dict[str, str]:
        async def one(name: str) -> tuple[str, str]:
            try:
                r = await self.client.get(self.url(name, "/health"), timeout=0.8)
                return name, "ok" if r.status_code < 400 else f"http_{r.status_code}"
            except Exception:  # noqa: BLE001
                return name, "down"

        pairs = await asyncio.gather(*(one(n) for n in self.base))
        return dict(pairs)

    async def aclose(self) -> None:
        await self.client.aclose()
