# ENTERPRISE B2G & B2B SERVICE LEVEL AGREEMENT (SLA) — CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal SRE, Legal Compliance & Government Partnerships Lead · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PERFORMANCE](../03-engineering/PERFORMANCE.md) · [OBSERVABILITY](./OBSERVABILITY.md) · [RUNBOOK](./RUNBOOK.md) · [COST](./COST.md)

---

## 1. Parties, Scope & Covered Sovereign Services

This Service Level Agreement (**"SLA"**) governs production operation of **CHAKADOLA (`ଚକାଡୋଳା`)** hosted inside **Google Cloud Sovereign India Regions (`asia-south1` Mumbai Primary + `asia-south2` Delhi NCR Disaster Recovery)** across two contracting tracks:

1. **Track B2G (Public Emergency & Highway Authorities):**
   - **Ministry of Road Transport & Highways (`MoRTH`) / National Health Authority (`NHA` — `PM-RAHAT` `TMS 2.0`)**
   - **Department of Health & Family Welfare & Department of Electronics & IT, Government of Odisha (`EMAS-108` Ambulance Operations & Empanelled `PM-RAHAT` Trauma Centres)**
   - **State Transport Authority (`STA` Odisha — `AIS-140` VLTD Command & `Rakshak` Directorate) & State Police (`eDAR` / `CCTNS`)**
2. **Track B2B (Motor Third-Party Insurers & Highway Concessionaires):**
   - **General Insurance Council (`GI Council`) Member Motor TP Underwriters & NAFU (National Anti-Fraud Unit)** subscribing to RFC 6962 Merkle & `BSA 2023 Section 63` crash verification APIs (`API-14`).
   - **NHAI BOT/TOT Toll Concessionaires & OMC Fuel-Station Corridor Networks** operating edge `F-01` RTSP kinematics relays.

---

## 2. Binding Service Level Commitments (`SLOs` & `SLAs`)

Measured continuously over each calendar month via OpenTelemetry & GCP Cloud Monitoring synthetic + real-traffic probes (`OBSERVABILITY.md`):

| SLA ID | Service Domain & Endpoint Scope | Contracted Target SLA | Measurement Definition |
| :--- | :--- | :--- | :--- |
| **`SLA-01`** | **Core Life-Safety Dispatch Plane Availability** (`API-01..03` Ingest, `API-05` `TPL` Router, `API-06` `Rakshak` Mobilize, `API-08` ER Pre-Alert) | **`>= 99.95%` Monthly Uptime** (`<= 21.9 min/mo` max permitted unscheduled downtime) | `1 - (5xx_or_timeout_minutes / total_month_minutes)` excluding pre-approved zero-downtime maintenance windows. |
| **`SLA-02`** | **Sensor-to-Dispatch Critical Path Latency** (`AIS-140` / `Mobile-SOS` / `RTSP-MOI` arrival → Optimal `TPL`+Blood Route + `Rakshak` Dispatch Ready) | **`p95 < 150 ms` · `p99 < 500 ms`** *(Internal Rust compute `p99 < 20 ms`)* | Measured at Mumbai Regional Load Balancer ingress to `HTTP 201` + `API-18` SSE fan-out timestamp. |
| **`SLA-03`** | **`PM-RAHAT` Cryptographic `eDAR` Dossier Delivery** (`API-10` multi-sensor crash proof + `VAHAN` MVAF lookup delivered to Police SHO `eDAR` queue) | **`p99 < 5 Minutes`** from confirmed ER trauma arrival / crash lock *(vs. statutory `24h` `S.O. 2489(E)` deadline)* | Measured from `T0` multi-sensor fusion (or `T3` hospital walk-in registration) to SHO push + portal availability. |
| **`SLA-04`** | **Outbound ATLS First-Aid Voice Safety & Latency** (`F-05` Odia, Tamil, Hindi, English bystander guidance) | **`0.00%` Unverified LLM Medical Advice** · **`< 18 ms`** cached Opus start (`100%` offline post-cache) | Audited on 100% of `E-04` triage logs; outbound prompts strictly restricted to Clinical Board-signed Opus IDs. |
| **`SLA-05`** | **`BSA 2023 Section 63` Evidence Integrity & WORM Durability** (`API-14` RFC 6962 Merkle Proof + Signed `Typst` PDF) | **`99.999999999%` (`11 Nines`) Durability** · **`p99 < 2.0 s`** PDF download · **`7-Year` WORM Lock** | Dual-region (`asia-south1` + `asia-south2`) locked GCS Retention Policy + verifiable `Ed25519` root signature. |
| **`SLA-06`** | **Sovereign Data Residency & Regulatory Compliance** (`DPDP Act 2023` & `CERT-In April 2022 Directions`) | **`100.0%` India Residency** · **`180-Day`** IST/NTP-synced audit logs · **`< 6-Hour`** CERT-In incident report | Verified continuously by GCP `constraints/gcp.resourceLocations` & `samay1.nic.in` NTP drift monitor (`< 50 ms`). |

---

## 3. Automatic Service Credit Schedule (B2G GeM / Managed-Service & B2B API Contracts)

If Monthly Uptime Percentage (`SLA-01`) or `eDAR` Dossier Delivery (`SLA-03`) falls below contracted thresholds in any calendar month, **automatic service credits** apply against the following month's managed-service / API invoice without requiring protracted bureaucratic claims:

| Monthly Uptime Achieved (`SLA-01`) | Equivalent Monthly Downtime | Automatic Service Credit (% of Monthly Fee) |
| :--- | :--- | :---: |
| **`99.95%` to `100.00%`** | `0` to `21.9 minutes` | **`0%`** *(SLA Met in Full)* |
| **`99.50%` to `< 99.95%`** | `22.0 minutes` to `3.65 hours` | **`10%` Service Credit** |
| **`99.00%` to `< 99.50%`** | `3.66 hours` to `7.30 hours` | **`25%` Service Credit** |
| **`98.00%` to `< 99.00%`** | `7.31 hours` to `14.6 hours` | **`50%` Service Credit** |
| **`< 98.00%`** *(or any unmitigated `R-01` clinical guardrail violation)* | `> 14.6 hours` | **`100%` Service Credit** + Executive Root-Cause Remediation Review |

---

## 4. Incident Response, Support Hours & Government Escalation Matrix

**Support Coverage:** `24 × 7 × 365` Sovereign India NOC coverage (Bhubaneswar Field Engineering Desk + Remote Cloud SRE Rotation) with Odia, Hindi, and English support channels.

| Severity | Initial Ack | Status Update Cadence | Level 1 (`0–15 min`) | Level 2 (`15–45 min`) | Level 3 (`> 45 min` / Statutory) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`SEV-1` (Life-Safety / Security)** | **`<= 2 min`** | Every **`15 minutes`** until resolved; full RCA within `24 hours` | On-Call Primary SRE (`PagerDuty + Direct Hotline`) | Principal Platform Architect + Clinical Safety Director | CTO / CEO + State Nodal Officer (`EMAS-108` Director / OCAC CISO / CERT-In `<6h`) |
| **`SEV-2` (AI / `PM-RAHAT` Degraded)** | **`<= 10 min`** | Every **`30 minutes`**; RCA within `48 hours` | On-Call SRE + DPI Integration Engineer | VP Engineering + District `DRSC` Liaison | CTO + NHA `TMS 2.0` / NICSI `eDAR` Technical Desk |
| **`SEV-3` (Single Hospital / Camera)** | **`<= 30 min`** | Every **`4 hours`** | Field Ops Engineer | Regional Corridor Manager (Odisha NH-16) | Hospital Medical Superintendent / NHAI PIU |
| **`SEV-4` (Analytics / Reporting)** | **`<= 4 hours`** | Daily ticket update | Support Engineer | Product Engineering Lead | Monthly Steering Committee Review |

---

## 5. Planned Maintenance & Transparent SLA Exclusions

1. **Zero-Downtime Maintenance Policy:** Because Cloud Run revisions roll out via progressive canary traffic splitting (`DEPLOYMENT.md` Section 6) and PostgreSQL migrations follow strict Expand-and-Contract (`CREATE INDEX CONCURRENTLY`), **routine software releases require `0 seconds` of scheduled downtime**. Any rare major database engine upgrade requiring brief read-only fencing (`< 3 minutes`) is scheduled strictly between **`02:30–04:00 IST` on Tuesdays** with `7 days` prior written notice to `EMAS-108` NOC.
2. **Scoped Exclusions (With Mandatory Local Resilience Duty!):**
   - Upstream government sandbox/production API outages (`NICSI eDAR`, `NHA TMS 2.0`, `VAHAN`, `e-RaktKosh`) or carrier-wide rural cellular tower cuts are excluded from *external delivery latency* (`SLA-03`), **PROVIDED** CHAKADOLA executes its contracted graceful fallbacks (durable `24h` Pub/Sub retry queue, downloadable signed `BSA Sec 63` offline pre-auth PDF, and `160-byte` 2G GSM SMS / offline `rakshak-pwa` ATLS operation).
   - Customer-managed edge RTSP camera power/fiber cuts at third-party highway poles (CHAKADOLA alerts the concessionaire within `5 minutes` of RTSP stream drop and seamlessly relies on `AIS-140` + smartphone `IMU+Acoustic` triggers for that chainage).
