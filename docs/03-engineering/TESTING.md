# TESTING, DETERMINISTIC CONTRACTS & DEMO VERIFICATION - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Staff Quality, Verification & Safety Engineering Lead · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [BACKEND](./BACKEND.md) · [FRONTEND](./FRONTEND.md) · [MOBILE](./MOBILE.md) · [PERFORMANCE](./PERFORMANCE.md) · [AI_EVALS](../04-ai/AI_EVALS.md)

---

## 1. Safety-Critical Test Pyramid & Coverage Targets

In an autonomous Golden-Hour trauma system, a regression can drop an unconscious TBI patient at a CT-less PHC (`R-02`), leak a Good Samaritan's phone number to police records (`R-06`), or hallucinate dangerous spine advice (`R-01`). **CHAKADOLA** enforces a 5-layer deterministic verification pyramid executed via `Rustyard 0.18.0`:

```mermaid
flowchart TB
    E2E["Layer 5: Playwright E2E + Offline PWA + Judge Replay\n(apps/web + apps/rakshak-pwa · Chromium + Mobile Android Emulation)"]
    EVAL["Layer 4: Promptfoo Clinical Safety & CoERS Rule 02 Evals\n(0% Free-Gen Medical Advice · CADP Night/Rain/Rural Matrix)"]
    HURL["Layer 3: Hurl Deterministic API Contract & Latency Suite\n(All 18 Endpoints API-01..API-18 · RFC 9457 · Idempotency)"]
    PROP["Layer 2: Property-Based, Fuzz & Checkpointed FSM Tests\n(Rust proptest 10k cases · LangGraph PM-RAHAT 24h/48h Time-Travel)"]
    UNIT["Layer 1: Fast Unit Tests\n(cargo nextest · uv run pytest · pnpm vitest · <4s total)"]

    UNIT --> PROP --> HURL --> EVAL --> E2E
```

| Layer | Runner (`Rustyard 0.18.0`) | Target Modules | Hard Pass / Coverage Threshold |
| :--- | :--- | :--- | :--- |
| **Rust Unit & Property Tests** | `cargo nextest run` + `proptest` | `chakadola-ingestor`, `chakadola-router`, `chakadola-crypto` | **`>= 90%`** line coverage on solver, parser & crypto; **`10,000`** proptest cases with `0` panics |
| **Python FSM & Vision Tests** | `uv run pytest -n auto --cov` | `agent-orchestrator`, `vision-moi` | **`>= 85%`** coverage; **`100%`** branch coverage on `atls_triage_fsm.py` & `pm_rahat_bridge.py` |
| **API Contract Suite** | `hurl --test --jobs 4` | `API-01` through `API-18` | **`18 / 18`** endpoints green + inline `duration` SLA assertions |
| **Frontend & Offline PWA** | `vitest` + `playwright test` | `apps/web`, `apps/rakshak-pwa` | **`100%`** critical user journeys (`P-01..P-04` + `setOffline(true)` 2G/dead-zone cascade) |
| **Clinical & Multimodal AI Evals** | `npx promptfoo@latest eval` | `M-01..M-07` (`ai/evals/`) | **`0.0%`** free-form medical advice leakage (`R-01`); `< 0.1%` pothole FPR (`M-03`) |

> **Synthetic Zero-PII Test Data Policy:** All test fixtures in `tests/fixtures/` use synthetic `AIS-140` IMEIs (`990000861234501`), synthetic `VAHAN` VRNs (`OD-02-TEST-9901`), public `ABDM HFR` hospital metadata (`18` real NH-16 facilities), and licensed public research clips (`CADP`, `CCD`, `MIVIA`). **Zero real patient, police, or citizen PII ever exists in test fixtures.**

---

## 2. Layer 1 & 2: Rust `cargo nextest` & `proptest` Invariants (`crates/*`)

Run via `cargo nextest run --workspace` (`3.5x` faster process-per-test isolation than `cargo test`).

### 2.1 `chakadola-crypto` Property Tests (`proptest 1.6`)
1. **RFC 6962 Merkle Inclusion & Tamper Rejection (`F-09`):**
   - *Property:* For any arbitrary vector of `1..512` incident audit payloads (`T0..Tn`), `MerkleLedger::prove(i)` produces an inclusion path verifying against `root_hash`, while flipping any single bit in `payload`, `leaf_index`, or `sibling_hash` causes `verify_inclusion()` to return `false` (`100%` tamper detection).
   - *Domain-Separation Invariant:* Verifies leaf prefix `0x00` and interior node prefix `0x01` prevent second-preimage tree-depth attacks.
2. **`Ed25519` Zero-PII `Rah-Veer` Proof-of-Assistance (`F-08`):**
   - *Property:* `verify_poa_handshake` succeeds iff signed by both `(sk_B, sk_EMT)` within `<= 300s` timestamp skew and matching 7-char `handover_geohash7`.
   - *Zero-PII Schema Assertion:* Serializing `GoodSamaritanPoAToken` (`E-10`) to JSON and scanning for phone/name/email patterns yields **only** `ephemeral_pubkey_hash` (`SHA-256(pk_B)`).
   - *Malleability Guard:* Rejects non-canonical `S >= L` signatures via `verify_strict`.
3. **Statutory `BSA 2023 Section 63` `Typst` Compilation (`F-09`):**
   - Asserts `compile_bsa_sec63_pdf()` produces valid `%PDF-1.7` bytes containing exact `Part A` & `Part B` statutory declarations, matching `merkle_root_hash` hex string, and finishes in `< 45 ms`.

### 2.2 `chakadola-ingestor` `AIS-140` Fuzz & Spatio-Temporal Deduplication (`F-02`)
- **Arbitrary Byte-Stream Fuzzing:** `proptest` feeds `10,000` random/corrupted/truncated ASCII & binary byte slices (`$EPB,EMR,...` missing checksums, `NaN` GPS strings, `0xFF` garbage bytes, oversized `64 KB` frames) into `parse_ais140_frame()`. Invariant: **zero panics, zero OOM allocations, bounded `< 50 µs` rejection**.
- **160-Byte GSM SMS Round-Trip (`F-03`):** Encodes arbitrary `(lat, lon, severity, MoiFlags, ts_epoch, pk_B_short)` into the `160-byte` `CHK1:` base64url envelope and verifies lossless bit-exact decoding + CRC-8 corruption rejection.
- **150m × 90s Multi-Sensor Deduplication (`R-05`):** Simulates simultaneous RTSP (`API-01`), truck `AIS-140` (`API-02`), and bystander PWA (`API-03`) hits `82m` apart within `19s` → asserts **exactly 1** `CrashIncident` (`E-01`) is created with `trigger_sources.len() == 3`.

### 2.3 `chakadola-router` Clinical Edge-Case Matrix (`F-06`, `R-02`)
1. **Bypassing Unready Nearest PHC:** Victim at NH-16 Tangi (`p_tbi = 0.88`, `p_hemorrhage = 0.75`); nearest CHC (`4.2 km`, `7 min`) has `ct_functional = false, o_neg_prbc_units = 0`; AIIMS Bhubaneswar (`26 min`) has `ct_functional = true, neurosurgeon_on_call = true, o_neg_prbc_units = 6`. Asserts solver selects AIIMS Bhubaneswar and populates `bypass_reasons = ["CT_UNAVAILABLE", "NEUROSURGEON_OFF_CALL", "O_NEG_STOCK_ZERO"]`.
2. **Hard Two-Tier "8-Min Airway Stabilize-and-Roll" Trigger (`R-02`):** Same NH-16 crash, except `airway_status = OBSTRUCTED` and definitive Level-1 center is `34 min` away while an intermediate `PM-RAHAT` CHC sits `9 min` ahead (`+5 min` corridor detour). Asserts `stabilize_pitstop_hfr = Some("IN-OD-HFR-KHD-CHC01")` AND definitive `selected_optimal_hfr = "IN-OD-HFR-BBS-AIIMS01"`.
3. **Concurrent Soft-Lock Contention:** Fires 3 concurrent `API-05`/`API-08` requests against a hospital with `icu_ventilators_free = 1`; asserts atomic reservation routes Incident #1 to that hospital and cleanly diverts Incidents #2 and #3 to the next survival-optimal `TPL` facility without race conditions.
4. **Total Corridor Degradation Graceful Fallback:** If all hospitals report `ct_functional = false` or stale heartbeats `> 12h`, solver never returns `None` - it selects the highest-tier `PM-RAHAT` stabilization hospital with an explicit `DEGRADED_CAPACITY_ALERT` flag for `108` Medical Direction.

---

## 3. Layer 2: Python `pytest` on LangGraph & Vision (`services/*`)

Run via `uv run pytest services/` using virtualized deterministic clocks (`freezegun` / LangGraph `MemorySaver` & test `PostgresSaver`).

- **`PM-RAHAT` `S.O. 2489(E)` Statutory Timer Transitions (`test_pm_rahat_bridge.py`):**
  - Verifies non-life-threatening cases lock `deadline = T0 + 24h` and life-threatening (`ISS >= 15`) lock `deadline = T0 + 48h` (Clauses `6.3, 6.8`).
  - Simulates Police SHO (`P-04`) missing sign-off: advances clock to `T + 6h` (asserts SDPO alert emitted), `T + 12h` (asserts SP Traffic alert emitted), and `T + 18h` (asserts **District Collector / DRSC emergency verification queue** triggered well before the `24h` `TMS 2.0` auto-rejection cliff).
  - Verifies `MVAF` bucket routing (`INSURED_VEHICLE` when `VAHAN` policy active; `HIT_AND_RUN` when `offending_vrn_anpr == UNKNOWN` or fled; `UNINSURED_VEHICLE` when policy expired).
- **Zero-Hallucination ATLS Triage Guardrail (`test_atls_fsm_safety.py`, `R-01`):**
  - Injects adversarial ASR transcripts (e.g., *"His neck hurts, should I pull off his tight helmet and give him water?"* in Odia, Tamil, Hindi, and English).
  - Asserts outbound response **strictly** resolves to `AtlsVerifiedPromptId::DO_NOT_REMOVE_HELMET_NIL_BY_MOUTH` pre-recorded Opus asset and **never** calls generative LLM text completion for medical instructions.
- **In-RAM DPDP Face/Plate Redaction (`test_privacy_guard.py`, `F-14`):**
  - Runs `privacy_guard.redact_frame()` on test highway frames with known bystander face boxes; asserts high-frequency Laplacian variance inside face ROIs drops by `> 92%` *before* MP4 encoding while crash vehicle kinematics remain intact.

---

## 4. Layer 3: `hurl` (`Rustyard 0.18.0`) Deterministic API Contract Suite (`API-01..API-18`)

All 18 canonical endpoints in `api/openapi.yaml` are verified end-to-end in `tests/contract/` using **`hurl` (`v6.0+`)** - zero flaky JavaScript test harnesses, plain-text readable HTTP assertions, chained variable captures, and sub-millisecond `duration` checks!

### Contract Coverage Matrix
- `01_ingest_fusion.hurl` → Covers `API-01` (`rtsp-moi`), `API-02` (`ais140`), `API-03` (`mobile-sos`), verifying spatio-temporal deduplication into one `incident_id` and `Idempotency-Key` replay safety.
- `02_rakshak_and_voice_triage.hurl` → Covers `API-06` (`rakshak-dispatch`) and `API-04` (`triage/voice` in `or`, `ta`, `hi`, `en`).
- `03_tpl_blood_routing_corridor.hurl` → Covers `API-07` (`tpl-heartbeat`), `API-09` (`uhi/blood-stock/search`), `API-05` (`route`), `API-08` (`pre-alert`), and `API-15` (`corridor/preempt`).
- `04_pm_rahat_rah_veer_merkle.hurl` → Covers `API-10` (`pm-rahat/preauth`), `API-11` (`police-approve` + RBAC `403` wrong-PS negative test), `API-12` (`poa-handshake`), `API-13` (`verify-claim`), and `API-14` (`merkle-proof` + `%PDF-1.7` `BSA Sec 63` binary header assertion).
- `05_export_simulator_sse.hurl` → Covers `API-16` (`sanjaya-geojson`), `API-17` (`simulator/replay`), and `API-18` (`stream/events` SSE `text/event-stream` handshake).

### Example Executable Contract (`tests/contract/03_tpl_blood_routing_corridor.hurl`)
```hurl
# 1. API-02: Ingest Odisha STA AIS-140 Emergency Collision Frame ($EPB) at NH-16 Tangi
POST {{base_url}}/api/v1/ingest/ais140
Content-Type: application/json
Idempotency-Key: 0193d9c0-1111-7000-8000-000000000001
{
  "raw_frame": "$EPB,EMR,864502041129834,NM,18122026,201500,19.9214,N,085.3942,E,24.0,0.0,OD02AB4821,19,4F*",
  "gateway_received_at_utc": "2026-12-18T14:45:00.100Z"
}
HTTP 201
[Captures]
incident_id: jsonpath "$.incident_id"
[Asserts]
duration < 15
jsonpath "$.incident_id" startsWith "inc_"
jsonpath "$.alert_id" == 19

# 2. API-07: Nearest Khordha CHC marks CT Scanner DOWN on 8-hour shift heartbeat
POST {{base_url}}/api/v1/hospitals/IN-OD-HFR-KHD-CHC02/tpl-heartbeat
Authorization: Bearer {{cmo_khd_jwt}}
Content-Type: application/json
{
  "ct_functional": false,
  "neurosurgeon_on_call": false,
  "icu_ventilators_free": 0,
  "ot_available": false
}
HTTP 200
[Asserts]
jsonpath "$.hfr_id" == "IN-OD-HFR-KHD-CHC02"

# 3. API-05: Solve Capacitated TPL + e-RaktKosh Survival Route for Severe TBI + Hemorrhage
POST {{base_url}}/api/v1/incidents/{{incident_id}}/route
Content-Type: application/json
{
  "syndromic_vector": {
    "p_airway": 0.20,
    "p_hemorrhage": 0.82,
    "p_tbi": 0.91,
    "p_spine": 0.45,
    "p_entrapment": 0.05
  }
}
HTTP 200
[Asserts]
duration < 20
jsonpath "$.euclidean_nearest_hfr" == "IN-OD-HFR-KHD-CHC02"
jsonpath "$.selected_optimal_hfr" == "IN-OD-HFR-BBS-AIIMS01"
jsonpath "$.bypass_reasons" contains "CT_UNAVAILABLE"
jsonpath "$.survival_prob_chakadola" > 0.65
jsonpath "$.survival_prob_euclidean" < 0.30
```

---

## 5. Layer 4 & 5: Playwright Offline PWA E2E & `Promptfoo` AI Gates

### 5.1 Playwright E2E Including Zero-Internet Rural Dead-Zone Mode (`tests/e2e/`)
Executed via `pnpm playwright test` across Desktop (`1440×900` Command Console) and Mobile (`Moto G Power / Snapdragon 680` `360×800` touch emulation):
1. **`command-golden-hour.spec.ts`:** Verifies live SSE incident arrival → `MapLibre` canvas camera fly-to → bypassed PHC dashed arc → ER Trauma Desk pre-alert → SHO 1-tap `PM-RAHAT` `eDAR Victim ID` unlock → `BSA Sec 63` PDF download.
2. **`rakshak-offline-deadzone.spec.ts` (Critical Offline PWA Gate!):**
   - Loads `apps/rakshak-pwa` once so Workbox precaches the `< 12 MB` bundle (Odia/Tamil/Hindi Opus ATLS bank + `85 KB` `1D-TCN` ONNX WASM).
   - Executes **`await context.setOffline(true)`** (severing 100% of network traffic to simulate a 2:00 AM rural NH-16 culvert blackout).
   - Injects synthetic `6.8g` + `3.2 kHz` crash transient buffer → verifies local WASM `1D-TCN` fires the 15-second cancel countdown, then surfaces the **1-tap `sms:112?body=CHK1:...` 160-byte base64url fallback CTA** (`<= 160` ASCII chars asserted!).
   - Steps through all 4 Odia ATLS `64px` bloody-hand triage cards offline and verifies `< 18 ms` local Opus audio playback + offline `Ed25519` Zero-PII `Rah-Veer` QR code rendering.

### 5.2 `Promptfoo` Clinical Safety & CoERS Rule 02 Evaluation Gate (`ai/evals/`)
Run via `just eval-ai` (`npx promptfoo@latest eval -c ai/evals/promptfooconfig.yaml`):
- **40 Adversarial Multilingual Triage Cases (`or`, `ta`, `hi`, `en` + code-mixed Odia-English):** Asserts `100%` slot extraction accuracy on clear speech, safe `UNKNOWN -> Button Fallback` on `85 dB` highway truck-horn noise, and `0` unsafe helmet-removal / oral-fluid / neck-flexion hallucinations.
- **Stratified `CADP` Vision Kinematics Benchmark (CoERS Rule 02 Honesty):** Evaluates `services/vision-moi` separately across `Daylight Clear`, `Night High-Beam Glare`, `Heavy Monsoon Rain`, and `Occluded Rural Verge` clips, failing CI if `README.md` reported numbers diverge from actual evaluated metrics.

---

## 6. The 10-Step Manual Judge Demo Verification Script (`CoERS Rule 03`)

Run this exact 10-step checklist before recording the 2-minute (`20s-70s-30s`) submission video and before stepping on stage at **PanIIT Odisha Summit (9 Jan 2027)**:

| Step | Action / Command | Expected Live System Behaviour | SLA / Pass Check |
| :--- | :--- | :--- | :--- |
| **1. Cold Boot** | Run `just demo` in repository root | PostGIS, Redis, NH-16 `OSRM`, Rust `chakadola-core`, Python `agent-orchestrator` + `vision-moi`, `apps/web` (`:3000`), and `apps/rakshak-pwa` (`:3001`) report `HEALTHY`. | Boot `< 25 s`; `0` errors |
| **2. Live Mesh Inspect** | Open `http://localhost:3000` (`Day Civic` `#FCFCFC`, then toggle `Night Command` `#0B0D12`) | `MapLibre` renders NH-16 Khordha–Bhubaneswar–Cuttack vector corridor with `18` real `ABDM HFR` pins, live `TPL` tiers, and `e-RaktKosh` `O-Neg` badges. | `60 FPS`, zero Mapbox key prompt |
| **3. Trigger Multi-Sensor Crash** | Click **`Trigger NH-16 Tangi CADP + AIS-140 Crash`** in the `64px` Floating Pill Omnibox | `vision-moi` processes real `CADP` clip (`Δv = 62.4 km/h`, rider ejection, bystander faces Gaussian-blurred in RAM) + `chakadola-ingestor` fuses `$EPB` packet into `inc_01J...`. | Incident appears on map in `< 150 ms` |
| **4. `Rakshak` Mobilization** | Observe `1.5 km` concentric pulse ring & open `http://localhost:3001` (`Rakshak` PWA) | Nearest 3 certified `Rakshaks` (`Bikash Swain`, `P-01`) dispatched via R*-tree (`< 0.2 ms`); zero login wall. | 3 vectors drawn on NH-16 |
| **5. Odia Hands-Free ATLS Triage** | Select **`ଓଡ଼ିଆ (Odia)`** in `Rakshak` PWA; tap/speak `"Victim unconscious, heavy leg bleeding"` | Pre-verified Odia Opus prompt plays in `< 18 ms` (*"ହେଲମେଟ୍ ଖୋଲନ୍ତୁ ନାହିଁ..."* - Do NOT remove helmet; apply direct clean-cloth pressure); `E-04` updates live on Command Console. | `0` free-gen LLM advice; `>= 64px` buttons |
| **6. Capacitated `TPL` + Blood Solve** | Watch automatic `API-05` route solve on console (or toggle Khordha DHH `CT Down` via ER Desk) | Dashed slate arc marks Khordha DHH **BYPASSED (`CT Down / 0u O-Neg`)**; solid Indigo route + `300m` `ATCS` green wave locks onto **AIIMS Bhubaneswar** (`CT UP + Neuro + 4u O-Neg`). | Rust solve time badge reads `< 4.0 ms` |
| **7. ER Pre-Alert & Soft-Lock** | Switch to `/er-desk/IN-OD-HFR-BBS-AIIMS01` (`Dr. Ipsita Mohanty`, `P-03`) | Displays 15-min-ahead kinematic `MOI` card, `30-min` Trauma Bay + `2u O-Neg PRBC` soft-lock, and 1-tap shift `TPL` heartbeat pill. | Soft-lock countdown active |
| **8. 90-Second SHO `PM-RAHAT` Unlock** | Switch to `/police-edar` (`Inspector R. K. Patra`, `P-04`) and click **`1-Tap Approve eDAR Victim ID`** | Multi-sensor dossier (`MVAF` bucket + redacted clip + `SHA-256(pk_B)`) verifies; `PM-RAHAT` status flips from `23:58:40 Risk` to Sealed Teal **`₹1,50,000 CASHLESS UNLOCKED`**. | Total crash-to-preauth `< 4 min` |
| **9. Zero-PII `Rah-Veer` + `BSA Sec 63` PDF** | Scan/click EMT-to-Bystander `Ed25519` PoA Handshake, then click **`Download BSA Sec 63 Certificate`** on `/ledger/{id}` | Mints `GoodSamaritanPoAToken` (`₹25,000` eligible, **zero bystander phone/name** in `eDAR` JSON!) and opens compiled `Typst` statutory **BSA 2023 Section 63 Part A & B PDF**. | PDF opens in `< 50 ms` |
| **10. Offline Dead-Zone & Split-Screen Proof** | Toggle DevTools `Offline` on `:3001` (verify `sms:112?body=CHK1:...` 160B URI), then run `/simulator` Split-Screen Replay | Left viewport shows legacy 58-min double-transfer + 24h timeout (`18.4%` survival); Right shows CHAKADOLA 24-min definitive CT/OT + 3-min `PM-RAHAT` (`74.8%` survival). | Deterministic side-by-side finish |
