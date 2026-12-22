# ADR-0002: Hybrid `google-adk 2.17.1` Multimodal Agents + `langgraph 1.3.4` Deterministic Clinical & Statutory FSMs
> Project: **CHAKADOLA** · Owner: Principal Agentic AI & Clinical Safety Architect · Status: Accepted v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../../MAP.md) · [PROJECT_BRIEF](../../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [TECH_STACK](../TECH_STACK.md) · [MODELS](../../04-ai/MODELS.md) · [ADR-0001](./ADR-0001-rust-python-polyglot-hotpath.md) · [ADR-0004](./ADR-0004-hybrid-opus-sarvam-bhashini-voice.md)

---

## Status & Metadata
- **ADR ID:** `ADR-0002`
- **Status:** `Accepted`
- **Date:** `2026-12-18`
- **Deciders:** AI Architect, Emergency Medicine Clinical Advisor
- **Mapped IDs:** `F-05`, `F-07`, `F-11`, `E-04`, `E-11`, `API-04`, `API-10`, `M-04`, `M-05`, `R-01`, `R-12`

---

## Context and Problem Statement
In Golden-Hour highway trauma, free-form LLM agents carry an unacceptable **clinical safety risk (`R-01`)**: an unguarded LLM prompt asked *"Rider is bleeding inside helmet, what should I do?"* can hallucinate *"Remove the helmet to check the wound"*, severing an unstable cervical spinal cord. Similarly, **Gazette `S.O. 2489(E)` (`PM-RAHAT` Clauses 6.3, 6.8, 7.9)** mandates exact legal state transitions (`PROVISIONAL_STABILIZATION -> POLICE_VERIFIED_ACTIVE` or `T+18h DC_ESCALATED`) that cannot be left to probabilistic tool-calling loops. Conversely, pure hardcoded `if/else` trees cannot verify obscured multi-frame ditch crashes, read hazmat placards, or synthesize structured MIST ER handovers from noisy code-mixed Odia transcripts.

## Decision Drivers
- **`0.0%` clinical advice hallucination (`R-01`, `R-12`):** LLMs must never author outbound first-aid instructions.
- **Native Vertex AI Gemini 2.5 Flash & Gemini Live integration** with A2A/MCP tool interoperability.
- **Durable PostgreSQL-checkpointed state machines** surviving Cloud Run container restarts across 24h/48h `PM-RAHAT` police deadlines.

## Considered Options
1. **Unconstrained Multi-Agent Chat Framework (`CrewAI` / `AutoGen`):** High demo flashiness, but open-ended agent dialogue introduces `4–9s` latency and non-zero risk of unverified medical text generation (`R-01`).
2. **`google-adk 2.17.1` Alone:** Superb native `Gemini 2.5 Flash` multimodal video/audio streaming, `ClassifierNode`, and Vertex AI `asia-south1` integration, but statutory 48-hour checkpointed finite-state enforcement is cleaner when paired with explicit graph-transition guards.
3. **`langgraph 1.3.4` Alone:** Best-in-class durable Postgres-checkpointed cyclic/acyclic state graphs, but lacks ADK's native `google-genai 3.11.1` Gemini Live bidirectional audio/video session primitives and native A2A agent card exposure.
4. **Hybrid Architecture (`google-adk 2.17.1` Perceptual & Multimodal Co-Pilots + `langgraph 1.3.4` Checkpointed Clinical & Statutory FSMs).**

## Decision Outcome
Chosen option: **Option 4 (Hybrid `google-adk 2.17.1` + `langgraph 1.3.4` inside `services/agent-orchestrator`)**.

1. **`google-adk 2.17.1` owns Perception & Summarization (`M-04`):**
   - `ADK ClassifierNode` routes incoming multimodal events.
   - `CrashVerificationAgent` inspects 4 keyframes around $t_0$ via `Gemini 2.5 Flash` (`asia-south1`) to confirm rider motionless state, fire/hazmat placards, or ditch entrapment.
   - `ERPreArrivalSummarizer` compiles structured MIST clinical briefs (`API-08`) strictly for licensed ER physicians (`P-03`).
2. **`langgraph 1.3.4` owns Deterministic Life-Safety & Legal State (`M-05`, `F-07`):**
   - `ClinicalTriageFSM` restricts outbound bystander responses to an enum of **24 pre-verified Opus audio node IDs** (`OR_ATLS_*`, `TA_ATLS_*`, `HI_ATLS_*`, `EN_ATLS_*`) while feeding extracted boolean slots into a `MIMIC-IV-ED` calibrated `LightGBM` Shock-Index/ISS estimator.
   - `PMRahatComplianceFSM` checkpoints every `S.O. 2489(E)` case in PostgreSQL and deterministically triggers `T+2h`, `T+12h`, and `T+18h` District Collector escalations.

### Consequences
- **Good:** Achieves `0%` medical hallucination in `Promptfoo` red-team evals while retaining full multimodal Gemini 2.5 Flash scene intelligence.
- **Bad / Trade-offs:** Two Python orchestration packages in `uv.lock` - isolated cleanly via explicit Pydantic `2.10` handoff contracts (`ExtractedTriageSlots`, `VerifiedSceneReport`).

## Verification & Compliance Check
- `just eval` runs `Promptfoo` (`200` adversarial Odia/Tamil/Hindi/English prompts attempting to coerce helmet removal or drug dosage advice) and asserts every `API-04` response `deterministic_opus_prompt_id` belongs to the locked `ALLOWED_ATLS_PROMPT_ENUM`.
