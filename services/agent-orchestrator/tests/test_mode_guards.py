"""Demo helpers follow DPI simulation, not the AI provider mode."""

import httpx
import pytest
from conftest import FakeServices
from fastapi.testclient import TestClient

from chakadola_orchestrator.app import create_app
from chakadola_orchestrator.config import Settings


@pytest.mark.parametrize(("mode", "allowed"), [("sandbox_local", True), ("hybrid_live_ai", True),
                                               ("production_nic", False)])
def test_demo_emt_signer_only_while_dpi_simulated(mode: str, allowed: bool) -> None:
    app = create_app(Settings(dpi_adapter_mode=mode), transport=httpx.MockTransport(FakeServices().handler))
    with TestClient(app) as c:
        r = c.post("/api/v1/rah-veer/demo-emt-sign", json={
            "incident_id": "6f9b1c2e-0000-4000-8000-000000000009", "bystander_ephemeral_pubkey_hex": "a" * 64,
            "emt_unit_id": "OD-108-ALS-001", "handover_geohash7": "tcfs9xk"})
        assert (r.status_code != 403) is allowed
        assert c.post("/api/v1/simulator/clock/advance", json={"hours": 1}).status_code != 403 if allowed else True
