"""Concurrent upserts of one new incident (gateway + ingestor callback) append exactly one T0 leaf."""

import asyncio
from typing import Any

import pytest
from fastapi.testclient import TestClient

from chakadola_orchestrator import incidents
from chakadola_orchestrator.incidents import upsert_incident


def test_concurrent_upserts_single_t0(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    ctx = client.app.state.ctx  # type: ignore[attr-defined]
    iid = "6f9b1c2e-0000-4000-8000-000000000001"
    appended: list[str] = []

    async def slow_append(ds: Any, repo: Any, incident_id: str, event_type: str, payload: Any) -> dict[str, Any]:
        await asyncio.sleep(0.02)  # a real router round trip yields to the other upsert
        appended.append(event_type)
        return {"new_root_hash": "a" * 64, "leaf_index": len(appended) - 1, "event_type": event_type}

    monkeypatch.setattr(incidents, "merkle_append", slow_append)

    async def both() -> None:
        await asyncio.gather(upsert_incident(ctx, iid, 20.17, 85.6, "AIS140_EPB"),
                             upsert_incident(ctx, iid, 20.17, 85.6, "MOBILE_SOS"))

    asyncio.run(both())
    assert set(ctx.repo.incidents[iid]["trigger_sources"]) == {"AIS140_EPB", "MOBILE_SOS"}
    assert appended.count("T0_CRASH_DETECTED") == 1
