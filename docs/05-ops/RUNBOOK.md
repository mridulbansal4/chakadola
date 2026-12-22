# MISSION-CRITICAL INCIDENT RUNBOOK, CERT-IN/DPDP SOPS & FINALE PLAN - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal Mission-Critical Reliability & Emergency Response SRE · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [OBSERVABILITY](./OBSERVABILITY.md) · [INFRASTRUCTURE](./INFRASTRUCTURE.md) · [DEPLOYMENT](./DEPLOYMENT.md) · [SLA](./SLA.md)

---

## 1. On-Call Doctrine & Incident Severity Tiers (`SEV-1` to `SEV-4`)

Because **CHAKADOLA (`ଚକାଡୋଳା`)** sits inside the **0–60 minute Golden-Hour survival loop**, our overarching reliability law is:
> **Law #1 (Deterministic Survival Fallback):** *No external LLM, cloud ASR/TTS, or DPI sandbox outage may ever delay `108` ambulance routing, `Rakshak` mobilization, or ATLS first-aid voice delivery by more than `900 ms`. Every AI/cloud hop degrades gracefully to deterministic Rust + pre-cached Opus audio.*

| Tier | Classification | Concrete Examples | Initial Ack SLA | Mitigation / Rollback Target | Escalation Path |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`SEV-1`** | **Life-Safety Dispatch Path Impaired OR Clinical Safety / Data Breach** | `API-02` (`AIS-140`) or `API-05` (`TPL` Router) down; `R-01` free-gen medical guardrail triggered; active PII/security breach; Mumbai regional blackout | **`<= 2 min`** (24×7 Automated Phone + SMS) | **`< 60 seconds`** automated failover / `< 5 min` human verification | Primary SRE + Clinical Safety Lead + CTO + Odisha `EMAS-108` NOC Liaison |
| **`SEV-2`** | **Degraded Enrichment or Statutory Timer Risk (Dispatch Intact)** | Vertex AI / Sarvam / Bhashini outage (circuit-breaker active); `PM-RAHAT` `T+18h` unverified police queue spike; NTP drift `> 50 ms`; Firestore degraded | **`<= 10 min`** (PagerDuty + WhatsApp) | **`< 30 minutes`** | Primary SRE + AI/DPI Integration Engineer |
| **`SEV-3`** | **Single-Facility / Edge Sensor Staleness** | One hospital `TPL` shift heartbeat overdue `> 8.5h`; single OMC RTSP camera offline; elevated pothole cancel rate on one NH-16 segment | **`<= 30 min`** | **`< 4 hours`** | Field Ops Engineer + Hospital Nodal Desk |
| **`SEV-4`** | **Non-Urgent Analytics / Cosmetics** | Post-incident `Sanjaya`/`RATH` GeoJSON batch export lag (`API-16`); minor console UI chart glitch | **`<= 4 hours`** (Next business window) | **`< 24 hours`** | Owning Component Engineer |

---

## 2. Top 10 Failure Remediation Playbooks

### Playbook `PB-01`: Vertex AI (`Gemini 2.5 Flash`), Sarvam AI, or MeitY `Bhashini` Timeout / `5xx`
- **Detection:** `ALT-03` fires (`p95 > 900 ms` or `5xx > 5%` on `M-04` / `M-06`).
- **Automatic System Behavior (`0 ms` Human Wait):**
  1. `services/agent-orchestrator` `TenacityCircuitBreaker` trips open after `3` consecutive timeouts (`> 900 ms`).
  2. Voice triage (`API-04`) immediately serves `< 18 ms` pre-verified **Tier-1 Opus ATLS prompts** + local `sherpa-onnx` `IndicConformer-600M` INT8 CPU ASR + `64px` bloody-hand `YES / NO / REPEAT` tap buttons (`ADR-0004`).
  3. Trauma routing (`API-05`) runs `100%` in Rust (`chakadola-router`) using deterministic `YOLO11s` + homography kinematics (`M-01` + `M-02`) without waiting for `Gemini 2.5 Flash` prose commentary.
- **Operator Remediation:**
  ```bash
  # Force clean deterministic local-AI mode across all Cloud Run instances until upstream recovers
  gcloud run services update chakadola-agent-orchestrator \
    --region=asia-south1 \
    --update-env-vars="CHAKADOLA_CLOUD_AI_MODE=local_deterministic"
  ```
- **Recovery Check:** Probe upstream `/health` from staging; re-enable `live_hybrid` only after `15 minutes` of `p95 < 500 ms`.

### Playbook `PB-02`: Cloud SQL PostGIS Mumbai Zone Outage or Primary Failover
- **Detection:** `ALT-01` SQL connection errors or `cloudsql.googleapis.com/database/up == 0`.
- **Automatic System Behavior:**
  1. **Intra-Mumbai Zone Failure:** Cloud SQL `REGIONAL` HA automatically promotes the synchronous standby in `asia-south1-b` in **`30–45 seconds`**. During those `30s`, `chakadola-router` continues solving routes from its **in-memory `DashMap` + `rstar` R*-tree L1 cache** (refreshed every `5s`) and buffers Merkle writes in memory/PubSub!
- **Operator Remediation (Full `asia-south1` Mumbai Regional Outage → `asia-south2` Delhi DR):**
  ```bash
  # Promote Delhi cross-region PostGIS replica to standalone primary (<45s)
  gcloud sql instances promote-replica chakadola-pg16-del-dr --quiet
  # Point Global Load Balancer backend service to warm asia-south2 Cloud Run group (<15s)
  gcloud compute backend-services update chakadola-global-backend \
    --global --enable-cdn --protocol=HTTPS
  ```

### Playbook `PB-03`: Hospital `CoERS TPL` Shift Heartbeat Stale (`> 8.5 Hours`, `R-03`)
- **Detection:** `ALT-05` flags facility `hfr_id` with `now() - last_heartbeat_at > 8.5h`.
- **Automatic System Behavior:**
  1. Sends 1-tap WhatsApp/SMS shift-confirm link to ER CMO (`P-03`) & Nursing Supervisor.
  2. At `> 12h` silence, `chakadola-router` downgrades dynamic resource confidence (`icu_ventilators_free` discounted by `50%`, requires automated IVR/108 desk voice confirmation while ambulance rolls) without blindly blacklisting a Level-1 government medical college (`SCB` / `AIIMS`).
- **Operator Remediation:** Trigger manual shift verification call via `108 EMAS` Hospital Desk and submit verified `API-07` (`tpl-heartbeat`) with `audit_source="EMAS_NOC_VERIFIED"`.

### Playbook `PB-04`: `PM-RAHAT` Police `eDAR` Verification Approaching 24-Hour Timeout Cliff (`T + 18h`)
- **Detection:** `ALT-04` triggers when `PMRahatPreAuthCase` (`E-11`) hits `T + 18h` (`6 hours` remaining before NHA `TMS 2.0` auto-rejects ₹1.5L cashless cover under `S.O. 2489(E)` Clause 6.8).
- **Automatic System Behavior:**
  1. Escalates signed multi-sensor Merkle dossier (`BSA Sec 63` PDF + CCTV/AIS-140 hash + ER admission stamp) from Beat IO → SDPO (`T+6h`) → SP Traffic (`T+12h`) → **District Collector / DRSC Emergency Verification Queue (`T+18h`)**.
- **Operator Remediation:** Alert District Road Safety Committee (`DRSC`) helpline with pre-minted 1-tap `API-11` approval link so the victim's ₹1.5 Lakh surgical package unlocks before hour `24`.

### Playbook `PB-05`: Pothole / Festival Firecracker False-Alarm Flood on `API-03` (`R-08`)
- **Detection:** `ALT-07` detects localized surge of `mobile-sos` triggers cancelled during the `15s` siren window or lacking velocity collapse.
- **Automatic System Behavior:** Single-source smartphone triggers without `AIS-140` or `RTSP` corroboration require the `15s` local cancel window to expire and route to `Rakshak` visual check first before preempting scarce ALS `108` ambulances.
- **Operator Remediation:** Tighten geohash-scoped kinetic threshold (`MIN_PEAK_G=4.2 -> 5.0`) via runtime flag `FF_M03_GEOHASH_STRICT` for the affected construction/festival geohash6 cell.

### Playbook `PB-06`: NICSI `eDAR` or NHA `TMS 2.0` Government API Downtime
- **Detection:** Outbound `API-10` webhook receives `502/503/504` from external government gateway.
- **Automatic System Behavior:**
  1. Incident Merkle leaf (`E-12`) and `BSA 2023 Sec 63` PDF are **still minted and timestamped immediately at `T0..T3`** (`samay1.nic.in` NTP proof proves exact Golden-Hour occurrence!).
  2. Payload enters durable Cloud Pub/Sub exponential-backoff retry queue (`max_delivery_attempts = 50`, `24h` retention) + generates downloadable offline **Signed Emergency Pre-Auth PDF + QR** for hospital `PM-RAHAT` desk upload once NICSI recovers.

### Playbook `PB-07`: NIC / NPL India NTP Clock Drift (`> 50 ms`, `ALT-06`)
- **Detection:** `abs(ntp_offset_ms) > 50` against `samay1.nic.in`, `samay2.nic.in`, and `time.nplindia.org`.
- **Remediation:**
  1. Verify UDP port `123` egress on Cloud NAT / edge gateway firewall.
  2. Switch primary NTP pool order to `time.nplindia.org` + Google TrueTime (`metadata.google.internal`), force `chronyc makestep` on edge OMC boxes, and record `ntp_resync_event` leaf in `E-12`.

### Playbook `PB-08`: Bad Deployment / Latency Regression (`API-02 > 2 ms` or `API-05 > 5 ms`)
- **Detection:** `ALT-01` fires within `15 minutes` of a `deploy-gcp.yml` rollout.
- **Remediation (`< 30 Seconds`):**
  ```bash
  PREV=$(gcloud run revisions list --service=chakadola-router --region=asia-south1 \
    --format="value(metadata.name)" --sort-by="~metadata.creationTimestamp" | sed -n '2p')
  gcloud run services update-traffic chakadola-router --region=asia-south1 --to-revisions="${PREV}=100"
  ```

### Playbook `PB-09`: Rural Telecom 4G Blackout Along Highway Corridor (`R-07`)
- **Detection:** Drop in HTTPS `API-03` telemetry paired with incoming `CHK1:` `160-byte` 2G GSM SMS webhooks from corridor cell towers.
- **System Behavior & Action:** Confirm `FF_SMS_2G_INGEST_ENABLED=true` and verify inbound SMSC SMPP/webhook health (`API-03`); notify `108` dispatchers via console banner that corridor telemetry is operating over 2G-SMS / `AIS-140` VHF/GSM fallback (`1.1m` GPS coordinate accuracy preserved in `98-byte` `CHK1:` frame!).

### Playbook `PB-10`: Malicious API Flood / Staged-Crash Fraud Attempt (`R-05`)
- **Detection:** Cloud Armor rate-limit spike OR `PMRahatComplianceAgent` flags single-sensor claim lacking orthogonal physical entropy (`no CCTV + no AIS-140 + no 108 geo-signed arrival + stationary pre-crash GPS`).
- **Remediation:**
  1. Cloud Armor automatically throttles abusive IP/ASN (`HTTP 429`) while exempting signed `AIS-140` mTLS trunks and SMSC gateways.
  2. Flagged `PM-RAHAT` case is marked `MANUAL_SHO_AND_NAFU_REVIEW_REQUIRED` (never auto-approved; preserves cashless fast-track for genuine multi-sensor crashes).

---

## 3. Statutory CERT-In 6-Hour Cyber Incident Reporting SOP

Per **CERT-In Directions dated 28 April 2022 (`No. 20(3)/2022-CERT-In`)**, any covered cyber security incident (unauthorized access to health/police APIs, targeted DDoS on emergency dispatch, ransomware, data leak, or cryptographic key compromise) **MUST be reported to CERT-In within `6 hours` of noticing or being brought to notice**:

| Timeline | Owner | Mandatory Action |
| :--- | :--- | :--- |
| **`T + 0 to 15m`** | On-Call SRE & Security Lead | Declare `SEV-1 Security`, isolate compromised token/SA (`gcloud iam service-accounts disable`), preserve volatile memory & lock Cloud Logging WORM sink (`gs://...-certin-audit-logs-mum`). |
| **`T + 15m to 60m`** | Forensics & Infra Lead | Run `./scripts/ops/export_certin_6h_bundle.sh --from "<T-24h>"` to extract NPL/NIC NTP-synced logs, Cloud Armor attack signatures, affected endpoints, and blast-radius assessment. |
| **`T + 1h to 3h`** | CISO / Founding Security Lead | Draft **CERT-In Incident Reporting Form** (Organization details, affected IP/URL in `asia-south1`, attack vector, root cause, indicators of compromise, containment applied). |
| **`T + 3h to 5h`** (**Hard Ceiling `< 6h`**) | CISO & Legal Officer | Transmit signed report + SHA-256 log manifest to **`incident@cert-in.org.in`** (and via `https://www.cert-in.org.in` portal / helpline `+91-1800-11-4949`), copying State Nodal Officer (Odisha OCAC / Electronics & IT Dept). |

---

## 4. Statutory DPDP Act 2023 Breach Notification SOP (Data Protection Board of India)

Per **Section 8(6) of the Digital Personal Data Protection (DPDP) Act, 2023** & Draft DPDP Rules:
1. **Structural Blast-Radius Minimization by Design:** Because CHAKADOLA stores **zero Good Samaritan PII** (`Rah-Veer` uses `H(pk_B)` only) and blurs bystander faces/plates **in volatile RAM prior to disk/GCS write**, a storage breach exposes minimal personal data.
2. **Immediate Intimation (`< 12 Hours`) & Detailed Filing (`<= 72 Hours`):**
   - **Step 1 (`<= 12h`):** Notify the **Data Protection Board of India (`DPBI`)** and Odisha State Health / `ABDM` CISO with preliminary nature, timestamp, and containment status of any unauthorized personal data exposure (`E-04` triage or `E-09` encrypted `Rakshak` directory).
   - **Step 2 (`<= 72h`):** File full statutory breach report to `DPBI` detailing exact data categories affected, root-cause remediation, and forensic audit proof, AND dispatch plain-language **Odia / Hindi / English** notices + Data Protection Officer (`dpo@chakadola.in`) helpline details to every affected Data Principal.

---

## 5. Disaster Recovery Summary (`RPO` & `RTO`)

| Failure Scope | Recovery Point Objective (`RPO`) | Recovery Time Objective (`RTO`) | Mechanism |
| :--- | :--- | :--- | :--- |
| **Single Container / Process Crash** | **`0 seconds`** | **`0 seconds`** (`min-instances=1` warm pool) | Cloud Run health check + stateless DB/Firestore backing |
| **Single Availability Zone Failure (`asia-south1-a`)** | **`0 seconds`** | **`< 45 seconds`** | Cloud SQL synchronous `REGIONAL` HA + multi-zone Cloud Run & GCS |
| **Full Mumbai Region Disaster (`asia-south1` → `asia-south2` Delhi)** | **`0 seconds`** on WORM Merkle proofs · **`< 1 second`** on PostGIS WAL | **`< 60 seconds`** | `promote-replica` in `asia-south2` (Delhi) + Anycast GLB cutover |

---

## 6. Live Finale Stage Emergency Plan (Saturday, 9 January 2027 - Mayfair Sanctuary, Bhubaneswar)

At the **PanIIT Odisha Summit 2027 Grand Finale (Mayfair Sanctuary, Bhubaneswar)**, `1,500+` delegates sharing conference Wi-Fi and cellular towers regularly saturate `2.4/5 GHz` spectrum and hotel WAN uplinks right during live stage demos. **CHAKADOLA cannot and will not fail on stage before the Hon'ble Chief Minister, Health & IT Minister, DGP, and CoERS Jury:**

### 6.1 Three-Ring Stage Redundancy Architecture

| Ring | Network & Compute Path | Cutover Time | What Runs |
| :--- | :--- | :--- | :--- |
| **Ring 1 (Primary Live Cloud Hybrid)** | Dedicated **Dual-SIM 5G USB-C Tethered Router** (`Jio 5G` + `Airtel 5G` bonded, **NEVER** venue Wi-Fi!) → GCP `asia-south1` Mumbai (`min-instances=2` pre-warmed 30 mins before stage slot) | `0s` (Active) | Full GCP Mumbai Cloud Run + live Vertex AI `Gemini 2.5 Flash` + live Sarvam/Bhashini + real mobile QR scan on judge's phone. |
| **Ring 2 (Zero-WAN Local Hotspot Mesh - Instant Failover!)** | Presenter Laptop (`localhost` `docker compose` already warm in background!) + **dedicated local Wi-Fi 6 travel router (`GL.iNet Beryl AX`, no WAN cable needed)** linking Presenter Laptop `192.168.8.10` ↔ Demo Android `Rakshak` Phone `192.168.8.21` | **`< 3 seconds`** (Browser Tab 2 already open at `http://chakadola.local:3000`) | **100% live code execution** (`YOLO11s` INT8 kinematics + Rust `<2 ms` `AIS-140` + `<4 ms` `TPL` solver + `<18 ms` Odia/Tamil Opus ATLS voice + `Ed25519` QR handshake between phone & laptop + `Typst` `BSA Sec 63` PDF) with **zero internet**! |
| **Ring 3 (Hardware/OS Catastrophe Backup)** | Second mirrored teammate laptop warm at podium side + local `1080p 60fps` timestamped real-run capture ready | **`< 8 seconds`** (HDMI swap) | Zero dead air under any conceivable hardware failure. |

### 6.2 Pre-Stage T-30 Minute Checklist
1. `T-30m`: Run `just preflight-stage` - verifies Docker containers `Healthy`, pre-warms GCP Mumbai `min-instances=2`, verifies laptop battery `100%` + AC adapter plugged, disables macOS/Windows notifications & OS auto-sleep.
2. `T-15m`: Verify `rakshak-pwa` on the stage Android phone has cached the `9.4 MB` Service Worker bundle (test Airplane Mode → Odia ATLS audio plays in `<18 ms`).
3. `T-5m`: Reset demo database cleanly (`just reset-demo-seed`) so NH-16 Tangi replay, Khordha CHC `CT_DOWN` shift toggle, and Police SHO `PM-RAHAT` 1-tap approval start from pristine deterministic state.
