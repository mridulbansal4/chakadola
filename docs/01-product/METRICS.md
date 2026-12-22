# Product, Clinical & Operational Metrics Specification - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (ଚକାଡୋଳା) · Owner: Clinical Outcomes, Data Science & Observability Lead · Status: Final v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PRD](./PRD.md) · [FEATURES](./FEATURES.md) · [PERFORMANCE](../03-engineering/PERFORMANCE.md) · [AI_EVALS](../04-ai/AI_EVALS.md) · [OBSERVABILITY](../05-ops/OBSERVABILITY.md) · [IMPACT](../07-business/IMPACT.md)

---

## 1. North Star Metric (`NSM`)

### 1.1 Definition & Exact Formula
> **North Star Metric (`NSM`):** **Verified Golden-Hour Definitive Trauma Admissions with Pre-Authorized Cashless Cover (`VGHDTA-C` Rate & Count)**

$$\text{NSM Rate} = \frac{\sum_{i \in \mathcal{I}_{\text{severe}}} \mathbb{I}\Big(t_{\text{definitive\_admit}}(i) - t_{\text{crash}}(i) \le 60\text{ min}\Big) \times \mathbb{I}\Big(\text{CapMatch}\big(h^*(i), \hat{\mathbf{s}}(i)\big) = 1\Big) \times \mathbb{I}\Big(\text{PM\_RAHAT\_Unlocked}(i) = 1\Big)}{\left|\mathcal{I}_{\text{severe}}\right|}$$

Where for every severe road crash $i \in \mathcal{I}_{\text{severe}}$ (`predicted_iss_tier ∈ {SEVERE, CRITICAL}`):
1. **Golden-Hour Bound:** Victim physically crosses the resuscitation threshold of the definitive facility within `≤ 60 minutes` of `detected_at_utc` (`E-01`).
2. **Verified Clinical Capability Match (`CapMatch = 1`):** The receiving facility `E-05` possessed live verified **CoERS `TPL`** capability matching the patient's syndromic vector $\hat{\mathbf{s}}$ (`CT functional` + `Neurosurgeon` for TBI; `OT` + `≥2u O-Neg/compatible PRBC` via `e-RaktKosh` `E-06` for severe hemorrhage) with **zero secondary inter-hospital transfer required**.
3. **Cashless Pre-Authorization Locked (`PM_RAHAT_Unlocked = 1`):** Police `eDAR Victim ID` (`E-11`) was verified well inside the statutory `S.O. 2489(E)` window, unlocking **₹1,50,000 cashless treatment on `NHA TMS 2.0`** with ₹0 upfront family deposit.

### 1.2 Why We Reject Vanity Emergency Metrics
- *"App Downloads"* fails because rural crash bystanders will never pre-install an emergency app (`apps/rakshak-pwa` is zero-install).
- *"Raw SOS Alerts Sent"* fails because spamming `112` with pothole false positives destroys dispatcher trust (`R-08`).
- *"Time to Nearest Hospital Drop"* fails because dropping a `GCS 6` TBI victim in `11 minutes` at an unequipped PHC with no CT scanner guarantees a fatal `58-minute` double-transfer (`Breakdown 1`).

---

## 2. Controllable Input Metrics & Engineering SLIs (`IM-01` to `IM-07`)

```mermaid
flowchart LR
    IM01["IM-01: Multi-Sensor<br/>Crash-to-Verify < 5.0s"] --> NSM["NORTH STAR:<br/>Golden-Hour Definitive<br/>Admission + ₹1.5L Cashless"]
    IM02["IM-02: Platinum-10 Rakshak<br/>ATLS Start < 6.0m (<18ms Audio)"] --> NSM
    IM03["IM-03: Hospital TPL 8h<br/>Heartbeat Freshness ≥ 92%"] --> IM04["IM-04: First-Hop Definitive<br/>TPL+Blood Match ≥ 92%"]
    IM04 --> NSM
    IM05["IM-05: Police SHO 1-Tap<br/>eDAR Sign-Off p95 < 15m"] --> NSM
    IM06["IM-06: Zero-PII Rah-Veer<br/>PoA Handover Rate ≥ 80%"] --> IM02
```

| ID | Input Metric / Operational SLI | 2026 Indian Corridor Baseline | MVP Gate (`just demo` CI) | v1 Pilot Target (90d NH-16) | Source Service / Crate |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`IM-01`** | **Crash-to-Verified-Incident Latency** (`RTSP` / `AIS-140` / `Mobile`) | `12–28 mins` (manual passerby) | **`<1.8 ms`** `AIS-140`; **`<3.5 s`** `RTSP` | `p95 < 5.0 s` end-to-end | `chakadola-ingestor`, `vision-moi` |
| **`IM-02`** | **Platinum-10 `Rakshak` Audio-Triage Latency** | Unstructured / no dispatch | **`<500 ms`** R-tree; **`<18 ms`** Opus start | `<6.0 min` median physical arrival | `chakadola-router`, `rakshak-pwa` |
| **`IM-03`** | **Hospital `TPL` Shift-Heartbeat Freshness (`≤8h` old)** | Static annual survey (`0%` live) | `100%` live SSE toggle (`API-07`) | **`≥92%`** active shift compliance | `apps/web/hospital` (`F-10`) |
| **`IM-04`** | **First-Hop Definitive Trauma Match (Zero Double-Transfer)** | `42–58%` require 2nd transfer | `100%` across 6 replay benchmarks; **`<4.0 ms`** solve | **`≥92%`** (`<8%` secondary transfer) | `chakadola-router` (`F-06`) |
| **`IM-05`** | **`PM-RAHAT` Police `eDAR` Verification Latency & Timeout Rate** | `18–36h` (**`19.3%` timeout loss**) | `<3 min` live 1-tap SHO flow | `p95 < 15 min`; **`<1.0%` timeout** | `agent-orchestrator` (`F-07`) |
| **`IM-06`** | **Good Samaritan Zero-PII `PoA` Capture Rate** | `<5%` claim due to Clause 7.1 PII | `100%` `Ed25519` verify (`<1 ms`) | **`≥80%`** of `Rakshak`-assisted runs | `chakadola-crypto` (`F-08`) |
| **`IM-07`** | **False-Positive Dispatch & Hallucination Safety** | High pothole noise; unsafe LLMs | **`<0.1%`** pothole FPR; **`0.0%`** LLM medical gen | `<0.05%` post-cancel FPR; `0.0%` gen | `rakshak-pwa`, `ClinicalTriageFSM` |

---

## 3. Institutional & Corridor AARRR Adoption Funnel

Because CHAKADOLA is a **B2G / DPI Emergency Mesh** rather than a consumer ad-supported social app, the Pirate (`AARRR`) funnel tracks active **corridor supply-and-responder nodes** along each `50–100 km` highway deployment:

| Stage | Stakeholder Node Tracked | Operational Definition | 90-Day NH-16 Pilot Target |
| :--- | :--- | :--- | :--- |
| **Acquisition** | `Rakshaks`, `TPL` Hospitals, `108` Units, Police Stations | Onboarded onto corridor registry (`E-05`, `E-07`, `E-09`, `jurisdiction_ps_code`) with verified WhatsApp/PWA magic link or terminal bookmark. | `500` `Rakshaks` · `18` `HFR` Hospitals · `18` `108` Vans · `8` Police Stations |
| **Activation** | First successful zero-friction interaction | `Rakshak` completes 30s Odia audio drill; Hospital nurse taps first shift heartbeat (`API-07`); SHO completes first test `eDAR` dossier sign-off (`API-11`). | **`≥88%`** activation within 7 days of onboarding |
| **Retention** | Sustained operational readiness | Hospital maintains `≥2` shift heartbeats/day (`≤12h` staleness); `Rakshak` responds to `≥60%` of `<1.5 km` pings during active hours; SHO median response `<15 mins`. | **`≥85%`** Day-60 corridor node retention |
| **Referral / Expansion** | Cross-corridor & `Rah-Veer` word-of-mouth | Certified `Rakshak` receives ₹25,000 `Rah-Veer` `PFMS` payout with zero police harassment and invites neighboring dhaba/fuel-pump peers; adjacent districts request onboarding. | `≥1.4` organic `Rakshak` peer-referral multiplier along NH-16 / NH-55 |
| **Revenue / Sustainability** | State EMS SaaS + Motor TP Insurer Anti-Fraud API | State Health/STA annual per-corridor-km SLA + GI Council Motor TP insurer per-verified-`BSA-Sec-63` claim fee (saving `10–15×` in blocked staged MACT claims). | LOI / Work-Order conversion for statewide `30-district` Odisha + insurer sandbox ([FINANCIALS.md](../07-business/FINANCIALS.md)) |

---

## 4. PII-Free Analytics & OpenTelemetry Event Taxonomy

All product telemetry (`PostHog` self-hosted / EU-or-India relay disabled in air-gapped mode + **OpenTelemetry OTLP** spans to Cloud Trace / Prometheus in `asia-south1`) obeys **strict Privacy-by-Design (`F-14`, `DPDP Act 2023`)**:
- **Hard Ban in Telemetry:** Zero victim names, zero bystander names/phones/IPs, zero raw GPS `lat/lon` floats to 6 decimal places (coarsened to **`geohash6`** `~1.2 km` cell or `nh_chainage_km` bucket in analytics), and zero raw vehicle license plates (`vrn_detected_bool` only).

### 4.1 Canonical Event Catalog (`14` Core Events)

| Event Name | Firing Service / UI | Trigger Condition | Key Properties (All Zero-PII) |
| :--- | :--- | :--- | :--- |
| `crash.detected` | `vision-moi` / `chakadola-ingestor` / `rakshak-pwa` | `API-01`, `API-02`, or `API-03` spawns or merges an `E-01` incident | `incident_id`, `trigger_source` (`RTSP\|AIS140\|MOBILE_1DTCN\|SMS_2G\|LORA`), `delta_v_kmh`, `predicted_iss_tier`, `env_condition`, `ingest_latency_ms` |
| `crash.cancel_window_resolved` | `apps/rakshak-pwa` | 15s `105 dB` local siren countdown finishes or is cancelled (`F-03`) | `resolution` (`CANCELLED_TAP\|CANCELLED_VOICE\|DISPATCHED_HTTPS\|DISPATCHED_SMS_2G`), `peak_g`, `seconds_elapsed` |
| `rakshak.mobilized` | `chakadola-router` (`API-06`) | R-tree dispatches magic link to nearest `Rakshaks` (`F-04`) | `incident_id`, `candidates_notified`, `nearest_distance_m`, `lookup_latency_ms`, `corridor_geohash6` |
| `triage.prompt_played` | `apps/rakshak-pwa` (`F-05`) | Deterministic Opus ATLS node begins playback | `incident_id`, `fsm_step_id` (`STEP1_HELMET..STEP4_BLEED`), `language_code` (`or\|ta\|hi\|en`), `audio_start_latency_ms`, `is_offline_cache` |
| `triage.assessment_completed` | `agent-orchestrator` (`API-04`) | 4-question ATLS FSM produces `E-04` acuity vector | `incident_id`, `input_modality` (`VOICE_SARVAM\|VOICE_BHASHINI\|VOICE_LOCAL_ONNX\|BUTTON_72PX`), `syndromic_vector`, `shock_index_est` |
| `routing.decision_computed` | `chakadola-router` (`API-05`) | Survival solver selects target `TPL` hospital (`F-06`) | `incident_id`, `solver_latency_ms`, `bypassed_facilities_count`, `bypass_reasons`, `pitstop_inserted_bool`, `survival_gain_pct_pts` |
| `hospital.softlock_placed` | `chakadola-router` (`API-08`) | 30-min ER bay + `e-RaktKosh` blood soft-lock created (`F-10`) | `incident_id`, `target_hfr_code`, `eta_seconds`, `oneg_units_reserved`, `tpl_tier` |
| `hospital.tpl_heartbeat_toggled` | `apps/web/hospital` (`API-07`) | CMO/nurse taps shift status button (`F-10`) | `hfr_code`, `status_preset` (`ALL_GREEN\|CT_DOWN\|ICU_FULL`), `active_ambulances_rerouted_count`, `reroute_latency_ms` |
| `corridor.signal_preempted` | `apps/web/emt` (`API-15`) | `108` enters `300m` `ATCS` approach polygon (`F-12`) | `incident_id`, `junction_id`, `lease_ttl_seconds`, `veera_dispatched_bool` |
| `rah_veer.poa_minted` | `chakadola-crypto` (`API-12`) | EMT scans bystander's `Ed25519` QR code (`F-08`) | `incident_id`, `poa_token_id`, `ephemeral_pubkey_sha256_prefix8`, `proximity_verified_bool`, `pii_bytes_stored` (`0`) |
| `pm_rahat.dossier_created` | `agent-orchestrator` (`API-10`) | `S.O. 2489(E)` provisional dossier pushed to SHO (`F-07`) | `case_id`, `incident_id`, `sensor_proof_count`, `mvaf_account_bucket`, `jurisdiction_ps_code` |
| `pm_rahat.police_approved` | `apps/web/police` (`API-11`) | SHO taps 1-tap `eDAR Victim ID` sign-off (`F-07`) | `case_id`, `incident_id`, `time_since_crash_seconds`, `cap_inr` (`150000`), `escalation_tier_reached` (`NONE\|T6H_CI\|T18H_DC`) |
| `merkle.bsa63_exported` | `chakadola-crypto` (`API-14`) | `RFC 6962` proof & `BSA Sec 63` PDF generated (`F-09`) | `incident_id`, `leaf_count`, `pdf_render_latency_ms`, `requester_role` (`POLICE_SHO\|HOSPITAL_CMO\|NAFU_AUDITOR`) |
| `simulator.replay_executed` | `apps/web/simulator` (`API-17`) | Judge runs split-screen replay or chaos fault (`F-13`) | `scenario_id`, `euclidean_eta_min`, `chakadola_eta_min`, `minutes_saved`, `fault_injected` |

### 4.2 Canonical PII-Free Telemetry JSON Schema Example
```json
{
  "spec_version": "1.0.0",
  "event_name": "routing.decision_computed",
  "event_id": "evt_01JFD8R9X4K7M2Q6V8W9Z0A1B2",
  "occurred_at_utc": "2026-12-18T18:02:09.412Z",
  "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736",
  "incident_id": "inc_nh16_tangi_20261218_0042",
  "privacy_assertion": {
    "dpdp_basis": "DPDP_SEC_7F_MEDICAL_EMERGENCY",
    "contains_pii": false,
    "geo_precision": "GEOHASH6_CORRIDOR_BUCKET"
  },
  "properties": {
    "corridor_geohash6": "tunb8k",
    "nh_chainage_km": 364.5,
    "syndromic_vector": ["TBI_SEVERE", "HEMORRHAGE_MAJOR"],
    "airway_status": "PATENT",
    "euclidean_nearest_hfr": "HFR-OR-KHD-PHC-04",
    "selected_optimal_hfr": "HFR-OR-BBSR-AIIMS-01",
    "pitstop_inserted_bool": false,
    "bypassed_facilities_count": 2,
    "bypass_reasons": ["NO_FUNCTIONAL_CT", "NO_NEUROSURGEON", "ZERO_ONEG_PRBC"],
    "euclidean_total_definitive_min": 58.4,
    "chakadola_definitive_min": 24.1,
    "survival_prob_euclidean": 0.34,
    "survival_prob_chakadola": 0.76,
    "survival_gain_pct_pts": 42.0,
    "solver_latency_ms": 2.41
  }
}
```

---

## 5. Operational Dashboards & CoERS Clinical Impact Measurement Protocol

### 5.1 Four Live Operational Views
1. **Corridor Golden-Hour Command Board (`apps/web` Main):** Real-time active incidents, `108` trajectories, `TPL` hospital capacity pulse across all 18 NH-16 facilities, and `ATCS` green-wave leases.
2. **`PM-RAHAT` Timeout Zero-Cliff Monitor (`apps/web/police` & District Collector View):** Live countdown heatmap of all open `S.O. 2489(E)` cases sorted by `deadline_24h_48h_utc` remaining, highlighting `T+6h` and `T+18h` escalations so timeout failures stay `<1.0%`.
3. **Hot-Path Engineering & AI Safety Telemetry (`Grafana / OpenTelemetry`):** Live `p50/p95/p99` histograms for `chakadola-ingestor` (`<1.8 ms`), `chakadola-router` (`<4 ms`), `Opus` prompt start (`<18 ms`), and `vision-moi` environmental degradation buckets (`DAY_CLEAR`, `NIGHT_GLARE`, `MONSOON_RAIN` per **CoERS Rule 02**).
4. **Judge Counterfactual Survival Proof (`apps/web/simulator`, `F-13`):** Side-by-side Monte-Carlo survival distribution and Golden-Hour gain calculator.

### 5.2 Rigorous CoERS Impact Evaluation Methodology (90-Day Pilot)
To avoid inflated or unscientific life-saving claims (**CoERS Rule 02**), pilot clinical efficacy is evaluated jointly with IIT Madras CoERS & AIIMS Bhubaneswar / SCB Cuttack trauma registries using a **Matched Difference-in-Differences (`DiD`) & Revised Trauma Score (`RTS` / `TRISS`) Protocol**:
1. **Primary Endpoint:** Reduction in `crash-to-CT-slice` and `crash-to-blood-transfusion` minutes on the `65 km` NH-16 treatment corridor vs. matched historical seasonal baseline and an adjacent un-instrumented control stretch.
2. **Secondary Endpoints:** Secondary inter-hospital referral rate (`%`), `PM-RAHAT` `TMS 2.0` 24h/48h police verification completion rate (`%` vs. `80.7%` national baseline), and `Rah-Veer` Good Samaritan `PoA` claim conversion (`%`).
