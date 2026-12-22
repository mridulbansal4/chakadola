# END-TO-END OBSERVABILITY, PII REDACTION & CERT-IN TELEMETRY - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal Observability, Clinical Telemetry & CERT-In Compliance Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PERFORMANCE](../03-engineering/PERFORMANCE.md) · [INFRASTRUCTURE](./INFRASTRUCTURE.md) · [RUNBOOK](./RUNBOOK.md) · [SLA](./SLA.md)

---

## 1. Golden-Hour Observability Architecture

In **CHAKADOLA (`ଚକାଡୋଳା`)**, observability measures **both millisecond machine health AND real-world clinical survival outcomes** (`T0` crash impact → `T1` `Rakshak` mobilization → `T2` `108` dispatch to CT+Blood-verified `TPL` hospital → `T3` `<5-min` `PM-RAHAT` `eDAR` verification). Every microservice emits correlated **W3C `traceparent` (`00-<trace_id>-<span_id>-01`)** spans across Rust, Python, and Edge PWA boundaries into **Google Cloud Trace, Cloud Monitoring, and Cloud Logging (`asia-south1` Mumbai)** - or a local `OpenTelemetry Collector + Grafana/Tempo/Prometheus` profile when running `docker compose --profile observability up`.

```mermaid
flowchart LR
    subgraph Apps["Instrumented Services (W3C TraceContext + incident_id Bag)"]
        PWA["apps/rakshak-pwa & web\n(Web Vitals + Offline Sync Metrics)"]
        RUST["crates/chakadola-ingestor, router, crypto\n(tracing + tracing-opentelemetry 0.28\n+ metrics-exporter-prometheus)"]
        PY["services/agent-orchestrator & vision-moi\n(google-adk 2.17.1 OTel 1.45 Exporter\n+ LangGraph Node Spans)"]
    end

    subgraph Scrub["In-Flight Zero-PII Processor"]
        OTEL["OTel Collector / Redaction Layer\nStrips Phone, Raw VRN (non-offending),\nAudio Bytes, Bystander IP -> H(pk_B) Only!"]
    end

    subgraph GCP["GCP Sovereign Mumbai Telemetry (asia-south1)"]
        TRACE["Cloud Trace\n(Sub-ms Rust -> ADK -> PostGIS Waterfall)"]
        MON["Cloud Monitoring\n(Golden-Hour Clinical + Machine Dashboards\n& PagerDuty / SMS Alerts)"]
        LOG["Cloud Logging -> GCS WORM Sink\n(CERT-In 180-Day Locked Retention\n+ NPL India NTP Timestamp Proof)"]
    end

    PWA & RUST & PY --> OTEL --> TRACE & MON & LOG
```

---

## 2. Polyglot OpenTelemetry Instrumentation (`Rust` + `Python ADK 2.17.1`)

### 2.1 Rust Hot-Path Tracing (`tracing-opentelemetry` in `crates/*`)
All three Rust micro-crates (`chakadola-ingestor`, `chakadola-router`, `chakadola-crypto`) emit structured JSON logs and OTLP gRPC spans using `tracing 0.1`, `tracing-subscriber 0.3`, `opentelemetry 0.27`, and `tracing-opentelemetry 0.28`:
- **Mandatory Span Attributes:** `chakadola.incident_id`, `chakadola.trigger_source` (`RTSP|AIS140|MOBILE_SOS|SMS_2G`), `chakadola.nh_corridor` (`NH-16`), `chakadola.selected_hfr_id`, `chakadola.pitstop_triggered` (`bool`), `chakadola.merkle_leaf_index`, and `ntp.offset_ms`.
- **Zero-Allocation Hot Path:** Sampling is `100%` (`AlwaysOn`) for all actual crash incidents (`E-01` creation, routing, `PM-RAHAT`, `Rah-Veer` `PoA`) and `1%` parent-based deterministic head sampling for routine normal-driving `$PVT` `AIS-140` keep-alive heartbeats (`100%` promoted on error or latency `> 2.0 ms`).

### 2.2 Python Agentic & LLM Telemetry (`google-adk 2.17.1` + `OpenTelemetry 1.45`)
`services/agent-orchestrator` enables native **`google-adk 2.17.1` OpenTelemetry `1.45` GenAI Semantic Conventions (`gen_ai.*`)** wired directly to `CloudTraceSpanExporter(project_id=...)`:
- Automatically captures every `CrashVerificationAgent`, `ClinicalTriageFSM` (`LangGraph 1.3.4` state checkpoint transition), and `PMRahatComplianceAgent` invocation.
- Records `gen_ai.system = "vertex_ai"`, `gen_ai.request.model = "gemini-2.5-flash"`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `chakadola.voice.provider` (`opus_local | sarvam_saaras_v3 | bhashini_iitm`), `chakadola.atls.outbound_prompt_id`, and `chakadola.guardrail.free_gen_blocked = true`.

---

## 3. Mandatory PII-Redaction Log Processor (`DPDP Act 2023` & `Rah-Veer` Zero-PII)

Per **`R-06`** and **DPDP Act 2023**, application logs and OTel spans pass through a compiled regex + field-allowlist redaction filter **before** leaving process RAM:

| Sensitive Field / Pattern | Redaction Rule Applied Before Log/Span Export | Why Required |
| :--- | :--- | :--- |
| **Bystander / `Rakshak` Phone, Name, IP (`P-01`)** | **Dropped completely**; replaced with `ephemeral_pubkey_hash` (`sha256(pk_B)[0..16]`) | Protects Good Samaritans from police harassment (`MV Act Sec 134A` & `Rah-Veer` privacy promise). |
| **Indian Mobile Numbers (`+91[6-9]\d{9}`)** | Masked to `+91-XXXXXX-REDACTED` across all structured & exception strings | Prevents accidental phone leakage in SMS gateway or `112` webhook error payloads. |
| **Voice Triage Raw Audio & Transcripts (`E-04`)** | Raw PCM/Opus never logged; transcript scrubbed of proper names via entity mask (`[PERSON_REDACTED]`) | Clinical audit needs only structured ATLS slots (`airway`, `hemorrhage`, `gcs_proxy`). |
| **Non-Involved Bystander Vehicle VRNs (`F-14`)** | Hashed with daily rotating salt; only hit-and-run `offending_vrn_anpr` stored inside encrypted `E-02` DB column (never plaintext stdout) | Prevents highway mass-surveillance abuse. |
| **Auth Tokens / `Ed25519` Private Seeds** | `Authorization`, `Cookie`, `sk_*`, and `*_API_KEY` headers stripped at `Tower` / `FastAPI` middleware entry | Zero credential leakage in crash dumps. |

### Structured JSON Log Envelope (Cloud Logging Standard)
```json
{
  "severity": "INFO",
  "timestamp": "2026-12-18T15:14:22.418291Z",
  "ntp_sync_source": "samay1.nic.in",
  "ntp_offset_ms": 1.4,
  "logging.googleapis.com/trace": "projects/chakadola-prod-mum/traces/4bf92f3577b34da6a3ce929d0e0e4736",
  "logging.googleapis.com/spanId": "00f067aa0ba902b7",
  "service": "chakadola-router",
  "event": "trauma_route_committed",
  "incident_id": "inc_01JFD8K92M7V3R8Q1P0Z",
  "euclidean_nearest_hfr": "IN-OD-HFR-KHD-CHC02",
  "selected_optimal_hfr": "IN-OD-HFR-BBS-AIIMS01",
  "bypass_reasons": ["CT_UNAVAILABLE", "O_NEG_STOCK_ZERO"],
  "survival_gain_pct": 31.4,
  "solve_duration_ms": 1.84,
  "pii_redactor_version": "v1.0-strict"
}
```

---

## 4. Golden-Hour Operational & Clinical Dashboards

Provisioned via Terraform (`google_monitoring_dashboard`) in Cloud Monitoring:

### Dashboard 1: Life-Safety Machine Critical Path (NOC / SRE View)
1. **Sensor-to-Dispatch Critical Path (`p50 / p95 / p99`):** End-to-end latency from `API-01/02/03` packet arrival to `E-08` route lock + `API-18` SSE push (Target: **`p99 < 50 ms`** machine time; **`< 500 ms`** incl. WAN RTT).
2. **`AIS-140` Ingestion Throughput & Reject Rate:** Live `req/s`, CRC failure rate (`> 1%` flags malformed VLT firmware), and `150m × 90s` multi-sensor deduplication merge ratio.
3. **2G-SMS (`CHK1:`) vs. HTTPS Trigger Split:** Real-time heatmap of NH-16 chainage segments falling back to `160-byte` GSM SMS - auto-identifies rural telecom dead zones along Tangi–Balugaon.
4. **Cloud Run Warm Instance & PostGIS Pool Saturation:** Verifies `min_instances >= 1` active on `chakadola-ingestor` & `chakadola-router` and SQL pool utilization `< 70%`.

### Dashboard 2: Clinical Survival & `PM-RAHAT` Statutory SLA View (Health Dept / `EMAS-108` Director View)
1. **Double-Transfer Prevention Counter:** Count of severe TBI/hemorrhage dispatches where CHAKADOLA bypassed an unready Euclidean PHC/CHC (`CT_DOWN` or `BLOOD_ZERO`) + modeled survival delta (`+ΔP(survival)`).
2. **Hospital `CoERS TPL` Heartbeat Freshness Matrix:** Grid of all 18 NH-16 empanelled hospitals showing green (`< 4h`), amber (`4–8h`), or stale (`> 8h` shift heartbeat overdue).
3. **`PM-RAHAT` `S.O. 2489(E)` Countdown Funnel:** Live histogram of `T0 -> Police eDAR Verification` latency (Target: **`p95 < 5 minutes`** vs. statutory `24h` cliff) + active cases approaching `T+6h`, `T+12h`, and `T+18h` District Collector escalation.
4. **`Rah-Veer` Zero-PII Handshakes:** Count of EMT-countersigned `Ed25519` `PoA` tokens minted vs. hospital-confirmed PFMS eligible claims.

### Dashboard 3: Multimodal & Voice AI Cost/Quality View (`M-01` to `M-07`)
1. **Voice Tier Distribution:** `%` turns served by Tier-1 deterministic `<18 ms` Opus prompts vs. Tier-2 online Sarvam `Saaras v3` / MeitY `Bhashini` vs. Tier-3 offline `IndicConformer-600M` WASM/ONNX.
2. **Vertex AI `Gemini 2.5 Flash` Token & Latency Burn:** Input/output tokens per incident, `p95` multimodal verification latency, ₹ INR spend/hour, and circuit-breaker fallback count.
3. **ATLS Zero-Hallucination Invariant Counter:** Hard invariant gauge (`chakadola_free_gen_medical_advice_total == 0`).

---

## 5. Paging Alerts, Thresholds & Burn-Rate Escalation

| Alert ID | Condition / PromQL / MQL Threshold | Window | Severity | Automated Action + Notification Target |
| :--- | :--- | :--- | :--- | :--- |
| **`ALT-01`** | `API-02` (`AIS-140`) or `API-05` (`TPL` Router) `5xx > 0.1%` OR `p99 > 50 ms` | `2 min` | **`SEV-1`** | PagerDuty + SMS/Phone call to Primary SRE; auto-triggers canary rollback if within 15m of deploy. |
| **`ALT-02`** | `chakadola_free_gen_medical_advice_total > 0` (`R-01` clinical guardrail breach) | **Instant (`1 event`)** | **`SEV-1`** | Immediately locks `CHAKADOLA_CLOUD_AI_MODE=local_deterministic` (100% Opus audio only) & pages Clinical Safety Lead. |
| **`ALT-03`** | Sarvam / Bhashini / Vertex AI `p95 > 900 ms` OR error rate `> 5%` | `1 min` | **`SEV-2`** | Circuit-breaker auto-trips to deterministic Opus + Rust solver (`0 ms` user delay); Slack `#ops-alerts` alert. |
| **`ALT-04`** | `PM-RAHAT` case (`E-11`) unverified by Police SHO at `T + 18 hours` (`6h` before `TMS 2.0` 24h timeout cliff!) | `1 min` | **`SEV-2`** | Auto-escalates dossier via WhatsApp/SMS/Portal to SP Traffic + **District Collector / DRSC Nodal Officer**. |
| **`ALT-05`** | Empanelled Level-1/Level-2 Hospital `TPL` `last_heartbeat_at > 8.5 hours` (`R-03`) | `15 min` | **`SEV-3`** | Sends automated WhatsApp/IVR shift pulse reminder to ER CMO (`P-03`) & marks capacity confidence `STALE_CONSERVATIVE`. |
| **`ALT-06`** | System clock NTP offset `abs(ntp_offset_ms) > 50 ms` against `samay1.nic.in` | `5 min` | **`SEV-2`** | Pages Infra On-Call (CERT-In & `BSA Sec 63` evidentiary timestamp accuracy risk). |
| **`ALT-07`** | `mobile-sos` false-cancel rate spikes `> 15%` on single cell tower / app build (`R-08`) | `30 min` | **`SEV-3`** | Flags `M-03` threshold telemetry for corridor roadwork/pothole audit. |

---

## 6. CERT-In April 2022 Directions Compliance (180-Day Logs & NIC/NPL India NTP)

Per **MeitY / CERT-In Directions No. `20(3)/2022-CERT-In` dated 28 April 2022** (mandatory for all government infrastructure, cloud service operators, and DPI intermediaries in India):

1. **Mandatory Synchronisation to Indian National Time (`NIC` / `CSIR-NPL` IST):**
   - Every host/edge container synchronizes system clocks via `chrony` / NTP telemetry checks against **National Informatics Centre (`samay1.nic.in`, `samay2.nic.in`)** and **CSIR–National Physical Laboratory (`time.nplindia.org`)** with GCP Google TrueTime fallback.
   - Every `MerkleAuditLeaf` (`E-12`) and `BSA 2023 Section 63` PDF records both RFC 3339 UTC (`Z`) and IST (`+05:30`) timestamps alongside the measured `ntp_offset_ms`.
2. **180-Day Rolling Log Retention Within Indian Jurisdiction (`asia-south1`):**
   - Cloud Logging Log Router (`sink-certin-180d-mumbai`) streams all ICT security, authentication, RBAC (`SHO` / `CMO` / `EMT`), firewall (Cloud Armor), and API access logs directly into **`gs://chakadola-prod-mum-certin-audit-logs-mum`** (`asia-south1` Mumbai) with a **locked `183-day` WORM retention policy** (`retention_period = 15811200` seconds).
   - Zero logs are routed to `_Default` global buckets outside India.
3. **6-Hour Incident Export Readiness:**
   - Pre-built BigQuery / Cloud Logging saved query (`scripts/ops/export_certin_6h_bundle.sh`) extracts full forensic timelines (`trace_id`, source IP, Cloud Armor rule ID, IAM principal, Merkle audit hashes) into CERT-In's prescribed reporting format in **`< 90 seconds`**.
