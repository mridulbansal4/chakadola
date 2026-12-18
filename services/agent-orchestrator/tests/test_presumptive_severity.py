"""Untriaged high-energy crashes must never be routed as minor (CT-less facility)."""

from chakadola_orchestrator.routing_service import high_energy_untriaged


def test_ais_collision_is_high_energy() -> None:
    assert high_energy_untriaged({"trigger_sources": ["AIS140_EPB"], "moi_vector": {}})


def test_high_peak_g_is_high_energy() -> None:
    assert high_energy_untriaged({"trigger_sources": ["MOBILE_SOS"], "moi_vector": {"peak_g": 7.8}})


def test_low_energy_mobile_trigger_is_not() -> None:
    assert not high_energy_untriaged({"trigger_sources": ["MOBILE_SOS"], "moi_vector": {"peak_g": 3.0}})
