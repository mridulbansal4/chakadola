"""Application context: one object wiring every component (injectable for tests)."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import httpx

from .agents import CrashVerificationAgent, ERPreArrivalCopilot
from .catalog import ProtocolCatalog
from .clock import Clock
from .config import Settings
from .downstream import Downstream
from .events import EventBus
from .ledger_store import LedgerStore
from .live_ai import LiveAI
from .persistence import PostgresSink, Repository
from .pmrahat_graph import PMRahatComplianceGraph
from .seed import Seed
from .triage_fsm import ClinicalTriageFSM
from .voice import AudioBank, BhashiniClient, SarvamClient, VoiceStack


@dataclass
class AppContext:
    settings: Settings
    clock: Clock
    catalog: ProtocolCatalog
    fsm: ClinicalTriageFSM
    pmrahat: PMRahatComplianceGraph
    repo: Repository
    ds: Downstream
    bus: EventBus
    seed: Seed
    live: LiveAI
    voice: VoiceStack
    verifier: CrashVerificationAgent
    copilot: ERPreArrivalCopilot
    chaos_ct_down: set[str] = field(default_factory=set)
    ledger: LedgerStore = field(default_factory=LedgerStore)
    adk_agents: dict[str, Any] | None = None

    @property
    def mode_served(self) -> str:
        if self.settings.dpi_adapter_mode == "production_nic":
            return "production_nic"
        return "hybrid_live_ai" if self.live.enabled() else "sandbox_local"


def build_context(
    settings: Settings | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
    voice_transport: httpx.AsyncBaseTransport | None = None,
    clock: Clock | None = None,
) -> AppContext:
    s = settings or Settings.from_env()
    catalog = ProtocolCatalog(s.prompts_path)
    ds = Downstream(s, transport)
    repo = Repository()
    if s.database_url:
        repo.pg = PostgresSink(s.database_url)
    live = LiveAI(s)
    voice = VoiceStack(
        catalog, AudioBank(s.audio_bank_dir), SarvamClient(s.sarvam_api_key, voice_transport),
        BhashiniClient(s.bhashini_inference_api_key, s.bhashini_pipeline_url, voice_transport), s.live_mode,
    )
    ctx = AppContext(
        settings=s, clock=clock or Clock(), catalog=catalog, fsm=ClinicalTriageFSM(catalog),
        pmrahat=PMRahatComplianceGraph(), repo=repo, ds=ds, bus=EventBus(ds), seed=Seed(s.seed_path), live=live,
        voice=voice, verifier=CrashVerificationAgent(live), copilot=ERPreArrivalCopilot(live),
    )
    if live.enabled():
        ctx.adk_agents = live.build_adk_agents()
    return ctx
