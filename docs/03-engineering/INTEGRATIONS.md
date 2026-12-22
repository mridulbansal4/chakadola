# INTEGRATIONS - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal DPI Protocol & External Integrations Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../MAP.md) · [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](./ARCHITECTURE.md) · [TECH_STACK](./TECH_STACK.md) · [API_SPEC](./API_SPEC.md) · [OpenAPI 3.1](../../api/openapi.yaml) · [COST](../05-ops/COST.md) · [ADR-0004](./adr/ADR-0004-hybrid-opus-sarvam-bhashini-voice.md)

---

## 1. Integration Philosophy & Live-vs-Sandbox Toggle Strategy (`R-10`, CoERS Rule 03)

**CHAKADOLA (`ଚକାଡୋଳା`)** integrates with **12 real Indian Digital Public Infrastructure (DPI), CoERS, transport, and sovereign AI rails**. Because government production networks (`NICSI eDAR`, `NHA TMS 2.0`, `Odisha STA VLTD`, `112 NERS`) sit behind restricted NIC/MPLS whitelists while cloud AI (`Vertex AI Gemini 2.5 Flash`, `Sarvam AI`, `MeitY Bhashini`) and `OSRM` are publicly callable today, every external adapter implements a strict **`ProtocolAdapter` trait/interface** controlled via `.env`:

| Mode Flag | Active During | Exact Behavior |
| :--- | :--- | :--- |
| `DPI_ADAPTER_MODE=sandbox_local` *(Default in `just demo`)* | Offline Judge Laptop Evaluation (**CoERS Rule 03**) & Deterministic CI (`hurl`) | Routes restricted government webhooks (`eDAR`, `TMS 2.0`, `e-RaktKosh` UHI, `VAHAN`, `112 CAD`, `ATCS`) to local wire-compatible mock containers seeded with real NH-16 Odisha facilities, while verifying exact cryptographic signatures (`Ed25519` Beckn headers, mTLS certs, RFC 6962 proofs). |
| `DPI_ADAPTER_MODE=hybrid_live_ai` *(Live Pitch & Video)* | Hackathon Live Demo & 2-Min Demo Video | Uses **100% live** Google Vertex AI (`Gemini 2.5 Flash` `asia-south1`), **live Sarvam AI (`Saaras v3` / `Bulbul v2`)**, **live MeitY `Bhashini` (`dhruva-api.bhashini.gov.in`)**, **live `OSRM` NH-16 routing**, and **live `YOLO11s` RTSP inference**, paired with wire-accurate local sandboxes for NIC-restricted government write APIs. |
| `DPI_ADAPTER_MODE=production_nic` *(Post-Hackathon Pilot)* | Odisha Health & Transport Dept NH-16 Pilot (`Rule 04`) | Connects via NIC/NHA mTLS certificates and whitelisted GCP `asia-south1` Cloud NAT static IPs to `eDAR`, `NHA TMS 2.0`, `ABDM UHI Gateway`, and `vltd.odishatransport.gov.in`. |

---

## 2. Master External Integrations Matrix

| # | External Rail | Mapped Feature | Protocol & Auth | MVP Status | Latency Budget | Unit Cost (₹) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **CoERS `eDAR` / `iRAD`** | `F-07`, `F-08`, `F-09` | REST JSON over mTLS + Officer JWT | Wire-exact Sandbox (`v1`: NICSI API) | `<450 ms` | ₹0 (Gov DPI) |
| **2** | **CoERS `TPL` (`tpl.coers.in`)** | `F-06`, `F-10` | JSON Sync + ER Shift 1-Tap Webhook | Real Schema + 18 NH-16 Hospitals | `<50 ms` (cached) | ₹0 (CoERS Rail) |
| **3** | **CoERS `Sanjaya` & Odisha `RATH`** | `F-15` | `RFC 7946` GeoJSON FeatureCollection | Live Export (`API-16`) | Batch / `<120 ms` | ₹0 (CoERS Rail) |
| **4** | **NHA `TMS 2.0` (`PM-RAHAT` `S.O. 2489(E)`)** | `F-07` | REST JSON + JWS (`RS256`) + mTLS | Statutory `S.O. 2489(E)` State Sandbox | `<600 ms` | ₹0 (NHA DPI) |
| **5** | **`ABDM HFR` & `e-RaktKosh` UHI (`nic2008:86906`)** | `F-06`, `F-10`, `F-14` | ABDM Gateway OAuth2 + Beckn `Ed25519` | ABDM Sandbox + UHI Beckn Signer | `<800 ms` / 15m cache | ₹0 (ABDM DPI) |
| **6** | **Odisha STA `AIS-140` VLTD Stream** | `F-02` | Raw TCP ASCII / HTTP `$PVT` & `$EPB` | Live Rust Parser (`:8081`) | `<1.8 ms` | ₹0 (State Tap) |
| **7** | **MoRTH `VAHAN` Policy / `MVAF` Lookup** | `F-07` | API Setu / NIC REST (`X-API-Key` + mTLS) | Wire-exact MVAF Bucket Sandbox | `<500 ms` | ₹0–₹0.25/lookup |
| **8** | **Sarvam AI (`Saaras v3` STT / `Bulbul v2` TTS)** | `F-05` (`M-06`) | HTTPS / WSS (`api-subscription-key`) | **Live API** (with Opus/ONNX fallback) | `240–420 ms` | ~₹0.50/min audio |
| **9** | **MeitY `Bhashini` (`IndicConformer` + `IITM/TTS`)** | `F-05` (`M-06`) | ULCA Config -> Dhruva Compute API | **Live ULCA/Dhruva API** | `290–510 ms` | ₹0 / Bhashini Grant |
| **10** | **Google Cloud Vertex AI (`Gemini 2.5 Flash` & Live)** | `F-11` (`M-04`) | `google-adk 2.17.1` / Workload IAM (`asia-south1`) | **Live GCP `asia-south1`** | `480–850 ms` | ~₹0.14/incident |
| **11** | **`OSRM` Odisha NH-16 Road Graph** | `F-06` (`M-08`), `F-13` | Local HTTP C++ MLD Table API (`:5000`) | **Live Real OSM NH-16 Graph** | `<1.2 ms` | ₹0 (Self-Hosted) |
| **12** | **`112/108 CAD`, `ATCS`, `2G SMS` & WhatsApp Cloud** | `F-03`, `F-04`, `F-12` | Webhook + Meta Cloud API + DLT SMS | Live PWA/SMS URI + Sandbox CAD | `<1.5 s` | ₹0.14/SMS · ₹0.35/WA |

---

## 3. Detailed Specification per Integration

### 3.1 CoERS `eDAR` (electronic Detailed Accident Report - MoRTH / NIC / IITM CoERS)
- **Purpose:** Pre-populates a cryptographically verified provisional Accident & Victim Dossier within seconds of crash detection (`F-07`) so the jurisdictional Police SHO (`P-04`) signs off an **`eDAR Victim ID` in `<5 minutes`** instead of timing out past 24 hours (`19.3%` national failure rate), and logs the Good Samaritan's Zero-PII `SHA-256(pk_B)` (`F-08`).
- **Portal & Reference:** `https://edashboard.nic.in/` · MoRTH Gazette `S.O. 2489(E)` (`PM-RAHAT` `eDAR ↔ TMS 2.0` linkage).
- **Auth:** Mutual TLS (`TLS 1.3` client certificate issued via NICSI) + Police SHO OAuth2 Bearer token on `API-11` (`police-approve`).
- **Data Exchanged:**
  - *Outbound (`CHAKADOLA -> eDAR`):* `incident_id`, NTP-synced UTC timestamp, WGS84 coordinates, NH chainage, `MOI` summary (`delta_v_kmh`, `ejection_flag`, `rollover_flag`), encrypted offending `VRN` (if hit-and-run ANPR captured), `good_samaritan_pubkey_hash` (`E-10`), `merkle_root_hash`, and `bsa_sec63_cert_uri` (`E-12`).
  - *Inbound (`eDAR -> CHAKADOLA`):* `edar_accident_id`, `edar_victim_id` (e.g., `EDAR-OD-2026-88412-V1`), `jurisdiction_ps_code` (`OD_KHD_014`), verifying officer rank/badge digest.
- **Failure Handling:** Exponential backoff outbox queue in PostgreSQL (`max_attempts=12`); if NIC endpoint is unreachable, hospital ER retains immediate `S.O. 2489(E)` stabilization pre-auth and local `BSA Sec 63` PDF can be uploaded via QR into the SHO's offline `eDAR` mobile app.

### 3.2 CoERS `TPL` (`tpl.coers.in` - Trauma Care Facility Assessment)
- **Purpose:** Provides baseline trauma-tier classification (`LEVEL_1` to `LEVEL_4_CHC`) across highway hospitals, augmented by CHAKADOLA's live 8-hour shift heartbeat (`API-07`, `F-10`).
- **Reference:** `https://tpl.coers.in/` (CoERS Trauma System Capability Registry).
- **Data Exchanged:** `hfr_id`, `tpl_tier`, baseline CT/OT/Blood-Bank presence, dynamically overlaid with `ct_functional`, `neurosurgeon_on_call`, `icu_ventilators_free`, and `ot_available` (`E-05`).
- **Failure Handling:** If `last_heartbeat_at > 8 hours`, `M-08` applies a `0.75×` staleness discount rather than blindly trusting stale availability (`R-03`).

### 3.3 CoERS `Sanjaya` & Odisha `RATH` Post-Incident GeoJSON Sink (`F-15`)
- **Purpose:** Exports a standardized `RFC 7946` GeoJSON `FeatureCollection` via `API-16` comparing **predicted kinematic `MOI` vs. actual ER clinical survival outcome**, allowing CoERS `Sanjaya` (`https://sanjaya.coers.in/`) and Odisha's `RATH` cell to pinpoint forgiving-roadside barrier defects (e.g., exposed concrete culvert headwalls turning `40 km/h` run-offs into fatal `ISS ≥ 25` TBI).
- **Privacy Guarantee:** Zero victim/bystander identifiers; coordinates snapped to `10 m` highway chainage markers.

### 3.4 NHA `TMS 2.0` (`PM-RAHAT` ₹1.5-Lakh Cashless Scheme - Gazette `S.O. 2489(E)`)
- **Purpose:** Unlocks the statutory **₹1,50,000 cashless trauma care package (up to 7 days)** by bridging `eDAR Victim ID` + `VAHAN` Motor Vehicle Accident Fund (`MVAF`, Section 164B MV Act) bucket classification directly into NHA Transaction Management System `2.0` (`F-07`).
- **Statutory Reference:** MoRTH Notification `S.O. 2489(E)` (`Clauses 6.3, 6.8, 7.9`) & Lok Sabha Replies `AU3077/AU3230` (31 July 2026).
- **MVAF Sub-Account Routing Logic (`E-11`):**
  - `INSURED`: Offending `VRN` has active Motor Third-Party policy in `VAHAN` → settled against insurer contribution pool.
  - `HIT_AND_RUN`: Unidentified fleeing vehicle (`ANPR` occluded) → routed to Hit-and-Run Motor Accident Sub-Account.
  - `UNINSURED`: Identified `VRN` with lapsed TP policy → routed to Uninsured Vehicle MVAF Sub-Account + insurer recovery flag.
- **Timeout Prevention:** Hard watchdog fires at `T+2h`, `T+12h`, and `T+18h` (escalating to District Collector / Grievance Officer 6 hours before the 24h statutory lock!).

### 3.5 `ABDM HFR` & `e-RaktKosh` UHI Blood Bank Discovery (`nic2008:86906`)
- **Purpose:** Validates empanelled hospital facility IDs (`ABDM HFR`), discovers live `O-Negative`, type-specific `PRBC`, and `FFP` units across nearby blood centres (`F-06`, `API-09`), and transitions `DPDP Sec 7(f)` emergency records to standard `ABDM` Health Information User (`HIU`) consent post-stabilization (`F-14`).
- **Sandbox & Endpoints:**
  - ABDM Sandbox Portal: `https://sandbox.abdm.gov.in/` (`https://dev.abdm.gov.in/gateway/v0.5/sessions`)
  - UHI / Beckn Blood Discovery Domain: `nic2008:86906` (`e-RaktKosh` `https://eraktkosh.mohfw.gov.in/`)
- **Cryptographic Beckn Header (`Ed25519` + `BLAKE-512`):** `services/agent-orchestrator` signs every `/search` payload per the Beckn `1.1.0` specification:

```http
POST /uhi/v1/search HTTP/1.1
Host: uhi-gateway-sandbox.abdm.gov.in
Content-Type: application/json
Authorization: Signature keyId="chakadola.odisha.gov.in|uk-ed25519-01|ed25519",algorithm="ed25519",created="1797606000",expires="1797606300",headers="(created) (expires) digest",signature="base64_ed25519_sig..."
Digest: BLAKE-512=base64_blake512_body_digest...
```

- **Failure Handling:** `chakadola-router` maintains a local PostgreSQL `blood_stock_snapshots` (`E-06`) cache refreshed every 15 minutes; if live UHI search exceeds `600 ms`, the solver uses the cached snapshot so ambulance routing never stalls beyond `<4 ms`.

### 3.6 Odisha STA `AIS-140` Commercial Vehicle Telemetry (`$PVT` & `$EPB`)
- **Purpose:** Sub-2ms ingestion of commercial truck/bus Emergency Panic Button (`$EPB`) and Collision/Tilt (`$PVT` / `$ALT`) packets from `AIS-140` certified VLTD boxes (`F-02`, `API-02`).
- **Standard:** MoRTH `AIS-140` (`CDAC / ARAI` ASCII comma-delimited framing, e.g., Odisha VLTD `vltd.odishatransport.gov.in`).
- **Wire Frame Example Parsed by `crates/chakadola-ingestor`:**

```text
$,EPB,ODSTA140,1.0,EMR,864209051128491,OD05AW7721,1,18122026,145812,20.048112,N,85.471204,E,78.4,19,404,73,4182,29110,1*67
```
*(Fields: Header `$`, Packet `EPB`, Vendor, FW, Emergency `EMR`, `15-digit IMEI`, `VRN`, GPS Fix `1`, Date, UTC Time, Lat/N, Lon/E, Pre-impact Speed `78.4 km/h`, `Alert ID 19` = Collision/Rollover, MCC `404`, MNC `73`, LAC `4182`, CellID `29110`, Ignition, `*CRC-16`).*

### 3.7 Sarvam AI (`Saaras v3` STT & `Bulbul v2` TTS) - Online Indic Speech (`M-06`)
- **Purpose:** High-accuracy noisy highway speech-to-text for **Odia (`or-IN`), Tamil (`ta-IN`), Hindi (`hi-IN`), and Indian English (`en-IN`)** code-mixed bystander responses (`F-05`), plus natural regional TTS for non-clinical status updates (e.g., *"108 ambulance is 4 minutes away near Tangi petrol pump"*).
- **Endpoints & Docs:** `https://docs.sarvam.ai/`
  - Speech-to-Text (`Saaras v3`): `POST https://api.sarvam.ai/speech-to-text` (`model: "saaras:v3"`, `language_code: "od-IN"` / `"ta-IN"` / `"hi-IN"`)
  - Text-to-Speech (`Bulbul v2`): `POST https://api.sarvam.ai/text-to-speech` (`model: "bulbul:v2"`, `target_language_code: "od-IN"`)
- **Auth:** Header `api-subscription-key: ${SARVAM_API_KEY}`.
- **Safety Boundary (`R-01`):** `Bulbul v2` is **never** used to synthesize unverified clinical instructions; medical instructions always play from Tier-1 pre-verified Opus files (`<18 ms`).
- **Cost:** ~₹30/hour audio (`~₹0.50` per 60-second triage session); covered by Sarvam startup/developer credits.

### 3.8 MeitY `Bhashini` (`ulcacontrib.org` → `dhruva-api.bhashini.gov.in`, `Bhashini/IITM/TTS`)
- **Purpose:** Sovereign Government-of-India Indic ASR (`IndicConformer`) and **IIT Madras Speech Lab TTS (`Bhashini/IITM/TTS`)** co-primary/failover rail (`M-06`, `ADR-0004`).
- **Two-Step ULCA → Dhruva Handshake:**
  1. **Pipeline Config Lookup (cached 24h):** `POST https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline` with headers `userID: ${BHASHINI_USER_ID}` and `ulcaApiKey: ${BHASHINI_ULCA_API_KEY}` (Pipeline ID `64392f96daac500b55c543cd` MeitY standard).
  2. **Inference Call:** `POST https://dhruva-api.bhashini.gov.in/services/inference/pipeline` with header `Authorization: ${BHASHINI_INFERENCE_API_KEY}` requesting `asr` (`ai4bharat/conformer-multilingual-indo_aryan-gpu--t4` for `or`/`hi` or `dravidian` for `ta`) and `tts` (`Bhashini/IITM/TTS`).
- **Failure Handling:** Automatic `1,800 ms` timeout failover between Sarvam AI and Bhashini Dhruva, and offline fallback to local `sherpa-onnx` (`IndicConformer-600M` INT8 CPU).

### 3.9 Google Cloud Vertex AI - Gemini 2.5 Flash & Gemini Live (`asia-south1` Mumbai)
- **Purpose:** Powers `google-adk 2.17.1` `CrashVerificationAgent` (multi-frame confirmation of rider ejection, fire/hazmat placards, ditch entrapment) and `ERPreArrivalSummarizer` (`M-04`, `F-11`).
- **SDK & Endpoint:** `google-genai==3.11.1` + `google-adk==2.17.1` configured with `GOOGLE_GENAI_USE_VERTEXAI=true`, `GOOGLE_CLOUD_LOCATION=asia-south1` (`https://asia-south1-aiplatform.googleapis.com`).
- **Auth:** GCP Workload Identity Service Account (zero long-lived JSON keys in production; `GOOGLE_API_KEY` supported for quick judge local runs).
- **Cost:** ~`2,200` input tokens (4 keyframes + telemetry JSON) + `180` structured output tokens per crash = **`~₹0.14` per verified incident**.

### 3.10 Self-Hosted `OSRM` NH-16 Road Graph (`:5000`) & Offline `PMTiles`
- **Purpose:** Computes real-road `$1 \times 18$` drive-time matrices across Odisha's NH-16 medians, flyovers, and U-turn gaps in `<1.2 ms` (`F-06`, `F-13`).
- **Data Source:** Geofabrik India / Odisha OpenStreetMap extract (`odisha-latest.osm.pbf`, ODbL license credited per **CoERS Rule 01**), pre-processed via `osrm-extract -p car.lua` + `osrm-partition` + `osrm-customize`.
- **Endpoint:** `GET http://osrm:5000/table/v1/driving/{lon,lat};{h1_lon,h1_lat};...?sources=0&annotations=duration,distance`.
- **Cost:** **₹0** (100% self-hosted, zero Google/Mapbox per-matrix billing, works completely offline).

### 3.11 `112/108 CAD`, Municipal `ATCS`, `2G GSM SMS` & WhatsApp Business Cloud
- **112 NERS / 108 EMAS CAD & CoERS `VEERA` (`F-04`, `F-12`):** Outbound signed JSON webhooks (`X-Chakadola-Signature: Ed25519=...`) dispatching ALS ambulance + automatic `VEERA` hydraulic extrication van whenever `entrapment_flag || fire_smoke_flag == true`.
- **Municipal `ATCS` Signal Preemption (`F-12`, `R-09`):** Sends bounded `45s` `GREEN_EXTENSION_REQUEST` (`API-15`) at `300m` ambulance lookahead; intersection PLC hardware conflict-monitor retains absolute veto over minimum pedestrian clearance and yellow/all-red intervals.
- **2G GSM SMS & WhatsApp Mobilization (`F-03`, `F-04`):**
  - *Offline Victim/Bystander (`apps/rakshak-pwa`):* Invokes native `sms:112?body=$CHKD,1,...` compact 142-byte Base45+CRC16 payload over 2G GSM control channel when 4G data is dead (`R-07`).
  - *Rakshak & ER Nursing Pulse:* Meta WhatsApp Business Cloud API (`v21.0`, utility template `chakadola_rakshak_alert_or` & `tpl_shift_pulse`, ~₹0.35/conversation) + TRAI DLT emergency transactional SMS fallback (~₹0.14/SMS).
