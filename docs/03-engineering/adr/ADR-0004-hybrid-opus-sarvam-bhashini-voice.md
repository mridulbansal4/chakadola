# ADR-0004: Three-Tier Hybrid Indic Voice Stack (Deterministic Opus + Sarvam AI + MeitY Bhashini + Offline `sherpa-onnx`)
> Project: **CHAKADOLA** · Owner: Principal Speech, Localization & Clinical UX Architect · Status: Accepted v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../../MAP.md) · [PROJECT_BRIEF](../../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](../ARCHITECTURE.md) · [INTEGRATIONS](../INTEGRATIONS.md) · [LOCALIZATION](../../02-design/LOCALIZATION.md) · [ADR-0002](./ADR-0002-google-adk-langgraph-hybrid-agents.md)

---

## Status & Metadata
- **ADR ID:** `ADR-0004`
- **Status:** `Accepted`
- **Date:** `2026-12-18`
- **Deciders:** Speech AI Lead, Odisha/Tamil Localization Lead, Clinical Safety Lead
- **Mapped IDs:** `F-05`, `E-04`, `API-04`, `M-05`, `M-06`, `P-01`, `R-01`, `R-07`

---

## Context and Problem Statement
Persona `P-01` (Bikash Swain, an Odia-speaking highway dhaba owner / certified *Rakshak* standing next to `85 dBA` NH-16 truck traffic at night with bloody or rain-wet hands) needs hands-free ATLS trauma guidance in **Odia (`or`), Tamil (`ta`), Hindi (`hi`), or English (`en`)**. Pure cloud TTS/LLM pipelines suffer three fatal flaws on Indian highways:
1. Any free-form TTS synthesis of LLM output risks clinical hallucination (`R-01`).
2. Rural highway 4G jitter (`1.5–4.0 s` RTT or complete blackout `R-07`) makes cloud-only voice unusable during airway obstruction.
3. Western global ASR models (`Whisper`) exhibit high word-error rates on code-mixed rural Odia and Tamil emergency speech.

## Decision Drivers
- `<18 ms` playback start and **`0.0%` medical hallucination** on every life-saving outbound ATLS prompt (`R-01`).
- Best-in-class noisy code-mixed **Odia, Tamil, and Hindi** speech recognition online.
- 100% functional hands-free + big-button triage when internet is completely severed (`R-07`).

## Considered Options
1. **End-to-End Cloud Realtime Audio LLM Only:** Natural conversational prosody, but fails completely in 2G/dead zones and violates our zero-clinical-hallucination invariant (`R-01`).
2. **IVR Touch-Tone (`DTMF`) Phone Tree Only:** Reliable on 2G, but slow (`45s` dial setup), lacks visual bleeding-control diagrams, and cannot transcribe rich bystander observations (`"two victims, diesel leaking"`).
3. **Three-Tier Hybrid Indic Voice Architecture (`Tier 1` Pre-Cached Deterministic Opus Bank + `Tier 2` Online Sarvam AI `Saaras v3`/`Bulbul v2` & MeitY `Bhashini/IITM/TTS` + `Tier 3` Offline `sherpa-onnx` `IndicConformer-600M` INT8 + Giant Touch Targets).**

## Decision Outcome
Chosen option: **Option 3 (Three-Tier Hybrid Indic Voice Architecture)**.

- **Tier 1 - Outbound Life-Critical ATLS Audio (`<18 ms`, 100% Deterministic):** `apps/rakshak-pwa` pre-caches `<8 MB` of physician-verified `24 kbps` Opus audio clips across Odia, Tamil, Hindi, and English (`24` clinical nodes × `4` languages). Outbound trauma instructions **always** play from Tier 1 - never synthesized dynamically by an LLM.
- **Tier 2 - Online Indic Speech Understanding & Non-Clinical Status Updates (`240–510 ms`):** Inbound noisy highway audio streams to **Sarvam AI (`Saaras v3`)** and **MeitY `Bhashini` (`IndicConformer` via `dhruva-api.bhashini.gov.in`)** with automatic `1,800 ms` mutual failover; dynamic operational ETA updates (*"108 ALS unit OD-108-ALS-042 is 3 minutes away"*) use **Sarvam `Bulbul v2`** and **`Bhashini/IITM/TTS`** (IIT Madras Speech Lab).
- **Tier 3 - Offline Dead-Zone Resilience (`0` Network Required):** When `RTT > 1,800 ms` or offline, `sherpa-onnx` (`IndicConformer-600M` INT8 CPU) + `72 px` high-contrast bloody-hand buttons (`ହଁ YES` / `ନା NO` / `ପୁଣି କୁହନ୍ତୁ REPEAT`) drive the exact same local ATLS state graph.

### Consequences
- **Good:** Immediate `<18 ms` audio response even in zero-signal ghats; sovereign Indian speech leadership (`Sarvam` + `MeitY Bhashini/IITM`); `0%` clinical hallucination.
- **Bad / Trade-offs:** `~6.4 MB` initial PWA asset precache - mitigated via progressive Workbox background caching (`selected language pack ~1.6 MB` fetched first in `<1.2 s` on 4G).

## Verification & Compliance Check
- Playwright offline test (`tests/e2e/offline_voice_triage.spec.ts`) sets `context.setOffline(true)` and verifies all 4 Odia ATLS voice prompts play (`duration > 1.5s`, latency `<25 ms`) and transition cleanly to hemorrhage control.
