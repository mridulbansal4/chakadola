"""Async HTTP client for ingestor (:8081), router+crypto (:8082) and vision (:8083)."""

from __future__ import annotations

import asyncio
import time
from typing import Any
from urllib.parse import quote

import httpx

from .config import Settings
from .problem import downstream_unavailable

_GCP_METADATA_IDENTITY_URL = (
    "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity"
)
_OIDC_CACHE_TTL_S = 2700.0  # 45 minutes (GCP ID tokens live 60 minutes)


class DownstreamDown(Exception):
    def __init__(self, service: str, cause: str) -> None:
        super().__init__(f"{service}: {cause}")
        self.service = service


class Downstream:
    VISION_INSPECT_TIMEOUT_S: float = 45.0

    def __init__(self, settings: Settings, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self.base = {"ingestor": settings.ingestor_url, "router": settings.router_url, "vision": settings.vision_url}
        self.client = httpx.AsyncClient(transport=transport, timeout=settings.downstream_timeout_s)
        self.timeout = settings.downstream_timeout_s
        self.internal_token = settings.internal_token
        self.last_router_pubkey: str | None = None
        self.last_router_dev_seed: bool | None = None
        self._oidc_cache: dict[str, tuple[str, float]] = {}

    def url(self, service: str, path: str) -> str:
        return self.base[service] + path

    async def _cloud_run_id_token(self, audience: str) -> str | None:
        """Fetch and cache a GCP Metadata Server OIDC ID token for *.run.app targets (no-op off GCP)."""
        if not (audience.startswith("https://") and ".run.app" in audience):
            return None
        now = time.monotonic()
        cached = self._oidc_cache.get(audience)
        if cached and cached[1] > now:
            return cached[0]
        try:
            resp = await self.client.get(
                f"{_GCP_METADATA_IDENTITY_URL}?audience={quote(audience, safe='')}",
                headers={"Metadata-Flavor": "Google"},
                timeout=1.0,
            )
            if resp.status_code == 200 and resp.text.strip():
                token = resp.text.strip()
                self._oidc_cache[audience] = (token, now + _OIDC_CACHE_TTL_S)
                return token
        except Exception:  # noqa: BLE001
            pass
        return None

    async def request(self, service: str, method: str, path: str, **kw: Any) -> httpx.Response:
        hdrs = dict(kw.get("headers") or {})
        if self.internal_token and path.startswith("/internal/"):
            hdrs.setdefault("X-Internal-Token", self.internal_token)
        if "Authorization" not in hdrs and "authorization" not in hdrs:
            token = await self._cloud_run_id_token(self.base[service])
            if token:
                hdrs["Authorization"] = f"Bearer {token}"
        if hdrs:
            kw["headers"] = hdrs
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

    async def vision_clips(self, timeout: float = 5.0) -> httpx.Response:
        """Proxy :8083 GET /clips."""
        return await self.request("vision", "GET", "/clips", timeout=timeout)

    async def vision_clip_mp4(self, clip_id: str, timeout: float = 15.0) -> httpx.Response:
        """Proxy :8083 GET /clips/{clip_id}/mp4 (clip_id pre-validated A..F)."""
        return await self.request("vision", "GET", f"/clips/{clip_id}/mp4", timeout=timeout)

    async def vision_inspect(
        self,
        *,
        content: bytes,
        content_type: str | None = None,
        timeout: float = VISION_INSPECT_TIMEOUT_S,
    ) -> httpx.Response:
        """Proxy :8083 POST /inspect (JSON or multipart .mp4 stream) with >=25-30s timeout."""
        headers = {"content-type": content_type} if content_type else None
        return await self.request("vision", "POST", "/inspect", content=content, headers=headers, timeout=timeout)

    async def vision_imu_lab(self, timeout: float = 8.0) -> httpx.Response:
        """Proxy :8083 GET /imu/lab."""
        return await self.request("vision", "GET", "/imu/lab", timeout=timeout)

    async def vision_imu_classify(self, payload: dict[str, Any], timeout: float = 5.0) -> httpx.Response:
        """Proxy :8083 POST /imu/classify."""
        return await self.request("vision", "POST", "/imu/classify", json=payload, timeout=timeout)

    async def vision_dpdp_log(self, timeout: float = 5.0) -> httpx.Response:
        """Proxy :8083 GET /privacy/dpdp-log."""
        return await self.request("vision", "GET", "/privacy/dpdp-log", timeout=timeout)

    async def health(self) -> dict[str, str]:
        async def one(name: str) -> tuple[str, str]:
            try:
                r = await self.request(name, "GET", "/health", timeout=0.8)
                if name == "router" and r.status_code < 400:
                    try:
                        rj = r.json()
                        if isinstance(rj, dict):
                            if rj.get("node_ed25519_pubkey"):
                                self.last_router_pubkey = str(rj["node_ed25519_pubkey"])
                            if "dev_default_seed" in rj:
                                self.last_router_dev_seed = bool(rj["dev_default_seed"])
                    except ValueError:
                        pass
                return name, "ok" if r.status_code < 400 else f"http_{r.status_code}"
            except Exception:  # noqa: BLE001
                return name, "down"

        pairs = await asyncio.gather(*(one(n) for n in self.base))
        if self.last_router_pubkey is None and dict(pairs).get("router") == "ok":
            try:
                pk_resp = await self.request("router", "GET", "/internal/node-pubkey", timeout=0.6)
                if pk_resp.status_code < 300:
                    pk_json = pk_resp.json()
                    if isinstance(pk_json, dict) and pk_json.get("node_ed25519_pubkey"):
                        self.last_router_pubkey = str(pk_json["node_ed25519_pubkey"])
            except Exception:  # noqa: BLE001
                pass
        return dict(pairs)

    async def aclose(self) -> None:
        await self.client.aclose()
