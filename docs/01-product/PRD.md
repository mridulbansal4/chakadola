# Product Requirements Document (PRD) - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (ଚକାଡୋଳା) · Owner: Product Architecture & Clinical Systems Lead · Status: Final v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PERSONAS](./PERSONAS.md) · [USER_JOURNEYS](./USER_JOURNEYS.md) · [USER_STORIES](./USER_STORIES.md) · [FEATURES](./FEATURES.md) · [METRICS](./METRICS.md) · [ARCHITECTURE](../03-engineering/ARCHITECTURE.md) · [API_SPEC](../03-engineering/API_SPEC.md)

---

## 1. Background & Verified 2024–2026 Problem Evidence

### 1.1 The Macro Crisis: Rising Lethality Despite Existing Portals
Per the Ministry of Road Transport and Highways (MoRTH) official reports - [Road Accidents in India 2024](https://morth.gov.in/backend/documents/uploaded/1781177676_V1gUW8tJWT.pdf) and [Road Accidents in India 2025](https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%202025.pdf) (published December 2026) - India's post-crash mortality curve is moving in the wrong direction:

| Indicator | India 2024 (MoRTH) | India 2025 (MoRTH, Dec 2026) | Odisha 2024 → 2025 (Host State) | Clinical / Operational Implication |
| :--- | :--- | :--- | :--- | :--- |
| **Total Reported Road Crashes** | `4,87,707` | `5,03,945` (`+3.3%`) | `12,375` → `12,787` | High-speed NH-16, NH-55, and SH corridors drive severe polytrauma. |
| **Total Road Crash Fatalities** | `1,77,175` | `1,84,769` (**`506` deaths/day**) | `6,142` → `6,483` | `66.1%` of deceased victims are working-age earners (`18–45` years). |
| **Crash Severity (Deaths / 100 Crashes)** | **`36.3`** (up from `21.6` in 2005) | **`36.7`** (all-time national high) | **`49.6` → `50.7`** | **In Odisha, >1 life is lost for every 2 reported crashes** (`1.38×` national severity). |
| **Platinum 10-Min & Golden-Hour Loss** | `~50%` pre-hospital / Platinum-10 | `>80%` miss Golden-Hour definitive care | `25–35 min` rural `108` arrival; `27 min` secondary referral lag | Law Commission of India (201st Report) & AIIMS/WHO audits show up to `50%` of fatalities are preventable with timely hemorrhage/airway control and definitive trauma routing. |

### 1.2 Three 2026 Smoking-Gun Systemic Breakdowns
India does not lack static portals or legal schemes. IIT Madras CoERS built **`eDAR`**, **`Sanjaya`**, **`TPL`** (`tpl.coers.in`), **`VEERA`**, and Odisha's **`RATH`**; NHA built **`TMS 2.0`** (`PM-RAHAT`) and **`e-RaktKosh`** (`UHI nic2008:86906`); Odisha STA trained **`30,000+ Rakshaks`** and operates **`1,360` `108 EMAS`** ambulances. Yet three disconnected operational chasms during **Minutes `0` to `60`** kill tens of thousands annually:

1. **Breakdown 1 - "Double-Transfer Mortality" (`1.9%` Corridor Trauma Readiness vs. Euclidean `108` Dispatch):**
   - Multi-corridor clinical audits across 19 high-fatality Indian highway stretches (*Injury Prevention*, BMJ 2024) established that **only `1.9%` of highway-adjacent hospitals possess verified full trauma readiness** (24×7 functional CT scanner, on-call neurosurgeon/orthopedic surgeon, ventilator-equipped ICU bed, ready OT, and compatible packed red blood cells).
   - Legacy `108` CAD engines dispatch and route by **shortest Euclidean or static drive distance**, dropping unconscious traumatic brain injury (`GCS ≤ 8`) or Grade-III hemorrhagic shock victims at the nearest Primary/Community Health Centre (PHC/CHC) that lacks CT, blood, or surgical cover.
   - Families and EMTs then lose `45–90 minutes` in **secondary inter-hospital referral transfers** (including a `27-minute` secondary referral ambulance wait documented across Odisha district hospitals), converting survivable Golden-Hour injuries into irreversible brain herniation or exsanguination.

2. **Breakdown 2 - The `19.3%` National `PM-RAHAT` ₹1.5-Lakh Cashless Police-Timeout Cliff:**
   - Notified under **Sections 162 and 164B of the Motor Vehicles Act, 1988** via [Gazette Notification S.O. 2489(E)](https://gazettetracker.com/g/CG-DL-E-06062025-263647) and rolled out nationwide on **13 February 2026**, the **PM-RAHAT** scheme entitles every road crash victim on any road category to **₹1,50,000 cashless trauma care for up to 7 days**, settled through the **Motor Vehicle Accident Fund (`MVAF`)** via **NHA `TMS 2.0` ↔ CoERS `eDAR`**.
   - **The Statutory Bottleneck (`Clauses 6.3, 6.8, 7.9`):** Definitive surgical packages in `TMS 2.0` remain locked in provisional hold until the jurisdictional Police Station House Officer (SHO) / Investigating Officer (IO) verifies that the injury arose from a genuine road accident on **`eDAR` within `24 hours` (`48 hours` for life-threatening cases)**. Once that clock expires without police `eDAR` action, **`TMS 2.0` automatically times out and cancels cashless pre-authorization**.
   - Per [Lok Sabha Unstarred Question Replies AU3077 & AU3230 (31 July 2026)](https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3077_hHaMmx.pdf), out of the initial **`22,481` `PM-RAHAT` claims generated on `TMS 2.0`**, **`4,332` victims (`19.3%`) lost cashless coverage** due to police `eDAR` verification timeouts or procedural mismatches. In **October 2026**, Odisha's Development Commissioner formally instructed the Odisha DGP to intervene after [police `eDAR` verification delays crippled `PM-RAHAT` hospital adoption statewide](https://timesofindia.indiatimes.com/city/bhubaneswar/police-delay-hampers-pm-rahat-rollout-in-odisha-dgp-asked-to-act/articleshow/134676958.cms), causing private empanelled trauma hospitals to demand upfront cash deposits before wheeling victims into neurosurgery.

3. **Breakdown 3 - The `Rah-Veer` ₹25,000 Clause 7.1 Bystander PII Trap & Rural Dead-Zone Silence:**
   - MoRTH elevated Good Samaritan awards 5× from ₹5,000 to **₹25,000** per life-saving intervention under the [`Rah-Veer` Scheme Guidelines (April 2025)](https://roadsafety.hp.gov.in/storage/files/new-notifications/Scheme%20Guidelines%20on%20Rah%20Veer.pdf).
   - However, **Clause 7.1** mandates an official acknowledgement on **Police Station letterhead recording the Good Samaritan's full legal name, mobile number, and residential address** for District Appraisal Committee processing - directly colliding with **Section 134A MV Act** anonymity guarantees. SaveLIFE Foundation national surveys show **`33%+` of Indian bystanders still hesitate to intervene specifically due to fear of police questioning, court summons, and detention**.
   - Concurrently, lone nighttime two-wheeler riders (`45%+` of Indian road fatalities) skidding off unlit rural highways into roadside ditches where 4G data fails have zero automated detection mechanism and bleed out unseen.

---

## 2. Product Vision, Goals & Explicit Non-Goals

### 2.1 Product Positioning
**CHAKADOLA (`ଚକାଡୋଳା`)** is an autonomous, plug-and-play **Golden-Hour Trauma Orchestration, Capacitated Hospital-Routing & Instant `PM-RAHAT` Cashless Pre-Authorization OS** built specifically for **Theme 03: Emergency Care that Saves Crash Victims** of the **IIT Madras CoERS Road Safety Hackathon 2027**. Rather than creating parallel silos, CHAKADOLA acts as the **sub-second cyber-physical nervous system** connecting existing roadside cameras/sensors, Odisha `Rakshaks`, `108 EMAS`, CoERS `TPL`, `e-RaktKosh`, CoERS `eDAR`, NHA `TMS 2.0`, and CoERS `VEERA`/`Sanjaya`/`RATH`.

### 2.2 Measurable Product Goals (`G-01` to `G-05`)
- **`G-01` (Platinum-10 First Response):** Compress crash-onset-to-bystander/Rakshak hemorrhage & airway intervention from `25+ minutes` (waiting passively for `108`) to **`<6 minutes`** on covered highway corridors via `<15-second` geo-mobilization and zero-hallucination Odia/Tamil/Hindi/English voice ATLS coaching.
- **`G-02` (Zero Double-Transfer Deaths):** Eliminate preventable secondary inter-hospital trauma transfers (`>85%` reduction in pilot corridors) by routing `108` ambulances via a `<4 ms` survival-maximizing solver over live **CoERS `TPL`** + **`e-RaktKosh`** (`UHI nic2008:86906`) + **Two-Tier 8-Minute Airway Stabilize-and-Roll** constraints.
- **`G-03` (Kill the `19.3%` `PM-RAHAT` Timeout Cliff):** Reduce `eDAR ↔ NHA TMS 2.0` police verification latency from `18–36 hours` to **`<5 minutes` (`p95 < 15 minutes`)**, cutting `PM-RAHAT` ₹1.5-Lakh cashless timeout failures from **`19.3%` to `<1.0%`**.
- **`G-04` (Zero-PII Good Samaritan Protection):** Enable `100%` anonymous on-scene Good Samaritan proof capture via `Ed25519` cryptographic handshakes so police `eDAR` records contain **zero bystander PII** (`H(pk_B)` only), while preserving full auditability for ₹25,000 `Rah-Veer` Direct Benefit Transfer (`PFMS`).
- **`G-05` (Court- & NAFU-Admissible Anti-Fraud Integrity):** Bind every multi-sensor crash trigger, EMT arrival, ER admission, and police sign-off into an `RFC 6962` `SHA-256` Merkle tree exporting statutory **Bharatiya Sakshya Adhiniyam (`BSA`) 2023 Section 63(4)(c)** certificates in `<50 ms`.

### 2.3 Explicit Non-Goals (`NG-01` to `NG-05`)
1. **`NG-01` - NOT replacing CoERS `Sanjaya` or Odisha `RATH`:** CHAKADOLA does not build macro blackspot BI dashboards or historical district heatmaps for ministry bureaucrats; instead, `F-15` (`API-16`) exports live Mechanism-of-Injury (`MOI`) vs. Clinical-Outcome GeoJSON packets directly *into* `Sanjaya` and `RATH`.
2. **`NG-02` - NOT replacing `eDAR`, `108 EMAS` CAD, or `NHA TMS 2.0`:** CHAKADOLA plugs into them as an upstream verification, triage, and routing intelligence layer via REST/webhook adapters (`API-05` through `API-13`).
3. **`NG-03` - NOT a free-form medical diagnosis LLM or CDSCO Class C/D diagnostic device:** LLMs never generate outbound clinical treatment instructions or prescribe drugs; all bystander voice coaching uses pre-verified, deterministic WHO/ATLS Opus audio nodes (`R-01`, `R-12`).
4. **`NG-04` - NOT a cryptocurrency, token, or gas-fee blockchain:** Zero Web3 wallets, zero consensus mining, zero external token dependencies - only deterministic Rust `SHA-256` `RFC 6962` Merkle logs and `Ed25519` signatures (`<0.3 ms`).
5. **`NG-05` - NOT requiring ubiquitous new highway CCTV hardware:** Works out-of-the-box with existing OMC fuel-station RTSP cameras, state `AIS-140` commercial vehicle feeds, and zero-install smartphones over `2G` SMS.

---

## 3. Success Metrics Summary

Full operational instrumentation and PostHog/OpenTelemetry schemas live in [METRICS.md](./METRICS.md). Headline release gates:

| Metric Category | Metric Name | 2026 Baseline (Status Quo) | CHAKADOLA MVP Target (Hackathon Live) | CHAKADOLA v1 Target (90-Day NH-16 Pilot) |
| :--- | :--- | :--- | :--- | :--- |
| **North Star (`NSM`)** | **Verified Golden-Hour Definitive Trauma Admissions with Pre-Authorized Cashless Cover** | `<18%` of severe highway crashes | `100%` across 6 benchmark NH-16 replay scenarios (`F-13`) | **`≥68%`** across NH-16 Bhubaneswar–Cuttack–Khordha stretch |
| **Detection & Ingest** | Crash-to-Verified-Alert Latency (`RTSP` / `AIS-140` / `Mobile`) | `12–28 mins` (manual passerby call) | `<3.5 s` RTSP; **`<1.8 ms`** `AIS-140` Rust parse | `<5.0 s` `p95` end-to-end multi-sensor fusion |
| **Platinum-10 Response** | Nearby `Rakshak` Mobilization & First-Aid Audio Start | Rarely mobilized (`>25 min` wait) | `<2 s` R-tree dispatch; **`<18 ms`** Opus prompt playback | `<6 min` median physical `Rakshak` arrival on NH-16 |
| **Clinical Routing** | Secondary Inter-Hospital Transfer Rate (Severe Trauma `ISS ≥ 16`) | `42–58%` double-transfer rate | `0%` uncapacitated drops in Monte-Carlo solver (`<4 ms`) | **`<8%`** secondary transfer rate (`>85%` reduction) |
| **Cashless Pre-Auth** | `PM-RAHAT` Police `eDAR` Verification Timeout Failure Rate | **`19.3%`** nationally ([Lok Sabha AU3077](https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3077_hHaMmx.pdf)) | `<3 min` simulated SHO 1-tap dossier sign-off | **`<1.0%`** timeout failure (`p95` sign-off `<15 mins`) |
| **False-Alarm Safety** | Smartphone Pothole / Phone-Drop False Dispatch Rate | High on naive G-force thresholds | **`<0.1%`** FPR on *Nature Sci. Data* pothole benchmark | `<0.05%` post-15s siren cancellation in field fleet |

---

## 4. Target Personas Summary (`P-01` to `P-05`)

Detailed demographic, device, and ethnographic profiles are documented in [PERSONAS.md](./PERSONAS.md).

| ID | Persona | Primary Interface | Primary Jobs-to-be-Done |
| :--- | :--- | :--- | :--- |
| **`P-01`** | **Bikash Swain** - Odisha *Rakshak* & NH-16 Dhaba Owner | `apps/rakshak-pwa` (Zero-install PWA, Odia voice, big `YES/NO/REPEAT` buttons) | Control hemorrhage/airway safely in Platinum 10 Minutes and claim ₹25,000 `Rah-Veer` DBT **without** giving PII to local police. |
| **`P-02`** | **Santosh Nayak** - `108 EMAS` ALS Ambulance Pilot & EMT | Ambulance Routing Sheet (`apps/web/emt`) + QR Scanner | Drive directly to a **pre-accepted, CT+Blood-verified hospital** (with optional 8-min airway pit-stop & `ATCS` green wave) and co-sign `Rakshak` handover in 3 seconds. |
| **`P-03`** | **Dr. Ipsita Mohanty** - Hospital CMO & `PM-RAHAT` Nodal Officer | ER Trauma Bay Console (`apps/web/hospital`) + 1-Tap Shift Toggle | Receive 15-min pre-arrival kinematic `MOI` + blood crossmatch alert, update `TPL` capacity in 1 tap per shift, and guarantee ₹1.5L `PM-RAHAT` payment won't time out. |
| **`P-04`** | **Inspector R. K. Patra** - Khordha PS SHO (`eDAR` User) | Police `eDAR` 1-Tap Verification Card (`apps/web/police`) | Inspect multi-sensor crash proof (`RTSP` + `AIS-140` + `108` GPS + `BSA Sec 63` hash) on phone and approve `eDAR Victim ID` in 90 seconds without a 22 km 2:00 AM trip. |
| **`P-05`** | **Lone Rural 2W / Highway Crash Victim** (`18–45` yrs) | Passive beneficiary (`AIS-140`, roadside `RTSP`, or background `rakshak-pwa` / `Kavach-Tag`) | Automatically trigger rescue over `2G` SMS or roadside vision while unconscious (`GCS ≤ 8`) without unlocking a cracked phone. |

---

## 5. Release Scope Matrix (`MVP` vs. `v1` vs. `v2`)

| Horizon | Target Window | Deployment Footprint & Concrete Boundary |
| :--- | :--- | :--- |
| **`MVP (Hackathon Live)`** | **Dec 2026 – 9 Jan 2027** (CoERS Finale & PanIIT Odisha Summit) | 100% runnable via `just demo` / `docker compose up` (**CoERS Rule 03**): live `YOLO11s` + homography $\Delta v$ + `PP-OCRv4` + face blur on `CADP`/`CCD` clips (`F-01`); Rust `chakadola-ingestor` parsing STA `AIS-140` packets in `<1.8 ms` (`F-02`); live `rakshak-pwa` `1D-TCN` ONNX + `2G` SMS payload builder (`F-03`); R-tree `Rakshak` dispatch (`F-04`); Odia/Tamil/Hindi/English deterministic Opus ATLS coach + live Sarvam/Bhashini/Gemini voice (`F-05`); Rust `<4 ms` capacitated `TPL`+`e-RaktKosh` solver over 18 real NH-16 Bhubaneswar–Cuttack `ABDM HFR` facilities (`F-06`); end-to-end `PM-RAHAT` `S.O. 2489(E)` dossier + 1-tap SHO sign-off (`F-07`); `Ed25519` Zero-PII `Rah-Veer` QR handshake (`F-08`); `RFC 6962` Merkle + `Typst` `BSA Sec 63` PDF (`F-09`); ER 1-tap heartbeat & soft-lock (`F-10`); ADK `2.17.1` + LangGraph `1.3.4` orchestrator (`F-11`); `ATCS` + `VEERA` trigger (`F-12`); split-screen judge replay simulator (`F-13`); `DPDP Sec 7(f)` guard (`F-14`); `Sanjaya`/`RATH` GeoJSON sink (`F-15`); complete `Kavach-Tag` KiCad/BOM/firmware (`F-16`). |
| **`v1 (Production Pilot)`** | **Days 1–90 Post-Finale** (Jan – Apr 2027) | **65 km NH-16 Khordha–Bhubaneswar–Cuttack Corridor Pilot:** Direct tap into Odisha STA `vltd.odishatransport.gov.in` TCP feed; 25 OMC/NHAI RTSP edge boxes (Jetson Orin Nano); 500 onboarded STA `Rakshaks`; live webhook bridge with Odisha `108 EMAS` operator, AIIMS Bhubaneswar, SCB Medical College Cuttack, Capital Hospital, and 6 private `PM-RAHAT` hospitals; NICSI `eDAR` & NHA `TMS 2.0` staging/sandbox integration. |
| **`v2 (National Scale)`** | **Months 6–12** (May 2027 – Jan 2028) | Expansion across **CoERS `DDHI` 100 High-Priority Districts**; native production API federation with central NIC `eDAR`, NHA `TMS 2.0` / `UHI e-RaktKosh`, and `112` NERS CAD; municipal `ATCS` Smart City PLC adapters in 15 cities; `10,000` physical `₹690` `Kavach-Tag` units distributed via two-wheeler insurer CSR & GI Council Motor TP partnerships. |

---

## 6. Functional Requirements (`F-01` through `F-16`)

Every feature maps 1:1 to `PROJECT_BRIEF.md` IDs, `USER_STORIES.md` (`US-01..US-24`), `DATA_MODEL.md` (`E-01..E-14`), `API_SPEC.md` (`API-01..API-18`), and `MODELS.md` (`M-01..M-08`).

### `F-01` - RTSP Roadside Camera Crash Kinematics & Mechanism-of-Injury (`MOI`) Scorer
- **Priority:** `Must` · **Mapped Stories:** `US-01`, `US-02` · **Models:** `M-01`, `M-02`, `M-04`, `M-07` · **Entities:** `E-01`, `E-02` · **Endpoint:** `API-01` (`POST /api/v1/ingest/rtsp-moi`)
- **Description:** Processes 15–25 FPS roadside RTSP streams (fuel stations, toll plazas, highway dhabas, ATMS poles) using `YOLO11s-RoadMOI-INT8` (`M-01`) + `ByteTrack` + inverse perspective mapping (IPM) homography (`M-02`) to detect collisions, estimate pre- to post-impact $\Delta v$ (`km/h`), detect rider ejection, vehicle rollover, post-crash fire/smoke, motionless carriageway victims (`>5 s`), and crop fleeing offending vehicle plates via `PP-OCRv4-ANPR-India` (`M-07`). High-confidence triggers pass a 4-Keyframe strip (already face-blurred in RAM via `F-14`) to `Gemini-2.5-Flash-Multimodal` (`M-04`) to confirm crash validity and extract entrapment/hazmat cues.
- **MVP vs. v1:** **MVP** runs locally/Cloud Run on bundled `CADP`, `CCD`, and Indian highway clips plus uploaded RTSP streams. **v1** deploys containerized DeepStream/ONNX workers on roadside Jetson Orin Nano / x86 NVR boxes.
- **Acceptance Criteria:**
  1. Sustains `<15 ms/frame` inference on INT8 GPU/ONNX and emits `E-02` `KinematicMOIEvidence` JSON within `<3.5 s` of impact stabilization (`>6 s` stall filter for night/rain per `R-04`).
  2. Outputs calibrated `delta_v_kmh`, boolean `rollover_flag`, `ejection_flag`, `fire_smoke_flag`, `entrapment_flag`, and `predicted_iss_tier` (`MINOR | MODERATE | SEVERE | CRITICAL`).
  3. Explicitly logs environmental confidence degradation (`NIGHT_GLARE`, `HEAVY_RAIN`, `OCCLUDED`) in compliance with **CoERS Rule 02**.

### `F-02` - Rust `AIS-140` `$EPB`/`$PVT` High-Throughput SOS & Collision Packet Ingestor
- **Priority:** `Must` · **Mapped Story:** `US-03` · **Entities:** `E-01`, `E-03` · **Endpoint:** `API-02` (`POST /api/v1/ingest/ais140`)
- **Description:** Ultra-low-latency Rust crate (`crates/chakadola-ingestor`, built on `axum 0.8` + `tokio 1.42`) ingesting commercial vehicle Location Tracking Device (`VLTD`) ASCII TCP frames and 160-byte GSM SMS fallback frames conforming to Indian **`AIS-140`** and Odisha STA VLTD specifications (`$PVT` normal telemetry, `$EPB` Emergency Panic Button, `Alert ID 10` Emergency Alert, `Alert ID 19` Tilt/Rollover/Collision, `Alert ID 13` Harsh Deceleration spike, `Alert ID 3` Main Battery Disconnect post-impact).
- **MVP vs. v1:** **MVP** exposes live TCP + HTTP webhook (`API-02`) benchmarked with `oha` at `10,000+ packets/sec`. **v1** connects as an authorized consumer stream to `vltd.odishatransport.gov.in`.
- **Acceptance Criteria:**
  1. Parses, checksum-verifies, deduplicates (by `imei + timestamp_5s_bucket`), and persists `E-03` `AIS140PacketLog` in **`p99 < 1.8 ms`**.
  2. Correlates `Alert ID 13` (`>0.7g` deceleration) followed within `4 s` by `Alert ID 19` (tilt) or `Alert ID 3` (main battery cut + zero velocity) into an automatic `E-01` `CrashIncident` even if the driver is unconscious and never presses the physical SOS button.

### `F-03` - Zero-False-Alarm Smartphone / Edge `IMU + Acoustic` Offline Crash Detector & 2G-SMS/BLE Cascade
- **Priority:** `Must` · **Mapped Stories:** `US-04`, `US-05` · **Model:** `M-03` · **Entity:** `E-01` · **Endpoint:** `API-03` (`POST /api/v1/ingest/mobile-sos`)
- **Description:** Runs an `85 KB` INT8 `1D-TCN` (`M-03` `CrashAudioIMU-1DTCN-INT8`) inside `apps/rakshak-pwa` via `onnxruntime-web` WASM SIMD over 100 Hz accelerometer/gyroscope (`DeviceMotion`) and local microphone spectral energy (`WebAudio` - zero raw audio ever leaves RAM). Distinguishes high-energy metallic crunch + post-impact velocity collapse from Indian potholes, speed breakers, and phone drops onto concrete (`R-08`). If triggered, launches a `15-second`, `105 dB` high-contrast full-screen siren/voice cancel countdown before dispatching via a 3-tier resilient transport cascade: `HTTPS POST (API-03)` → `160-byte Base32-encoded GSM 2G SMS URI` → `BLE advertisement beacon` (`R-07`).
- **MVP vs. v1:** **MVP** runs live in mobile browser PWA with real sensor fusion + downloadable `sms:` fallback payload verifier. **v1** wraps foreground/background native Android Kotlin service with automatic Direct-SMS permission for registered two-wheeler commuters.
- **Acceptance Criteria:**
  1. Achieves `≥96.0%` crash recall and **`<0.1%` false-positive rate** on the combined *Nature Scientific Data* Pothole + phone-drop evaluation suite.
  2. Generates a deterministic `≤140-character` CRC-8 protected GSM SMS string (`CHK1|<geohash8>|<peak_g>|<delta_v>|<ts>|<hmac6>`) when `navigator.onLine == false` or `API-03` times out after `2,500 ms`.

### `F-04` - Zero-Install Bystander & Odisha `Rakshak` Geo-Mobilization (`≤1.5 km` Platinum-10 Dispatch)
- **Priority:** `Must` · **Mapped Story:** `US-07` · **Entities:** `E-01`, `E-09` · **Endpoint:** `API-06` (`POST /api/v1/incidents/{incident_id}/rakshak-dispatch`)
- **Description:** Queries an in-memory `rstar 0.12` R-tree + PostGIS spatial index to locate the **3 nearest active certified `Rakshaks`** (`E-09` - roadside dhaba owners, fuel-pump attendants, highway patrol volunteers) within `1.5 km` (expanding to `3.0 km` on rural stretches) and dispatches a signed, zero-login one-tap magic link (`rakshak-pwa`) with bearing, landmark distance, and pre-cached vernacular voice guidance. Also supports any walk-up bystander scanning a roadside/vehicle CHAKADOLA QR sticker with zero app store download.
- **MVP vs. v1:** **MVP** executes live R-tree spatial lookup over seeded NH-16 `Rakshak` nodes and pushes instant WebSocket/PWA deep-links + simulated WhatsApp/SMS cards. **v1** triggers live WhatsApp Business Cloud interactive templates, Exotel/SIP automated Odia voice calls, and `112` NERS CAD webhooks.
- **Acceptance Criteria:**
  1. Spatial lookup + notification payload dispatch completes in **`<500 ms`** (`<15 s` end-to-end from crash detection to `Rakshak` phone ring).
  2. Link opens `apps/rakshak-pwa` directly into active triage in `<1.5 s` on throttled `3G/Slow-4G` with **zero account signup, OTP wall, or PII form**.

### `F-05` - Hallucination-Free Multilingual Voice ATLS First-Aid Coach (Odia, Tamil, Hindi, English)
- **Priority:** `Must` · **Mapped Stories:** `US-08`, `US-09` · **Models:** `M-05`, `M-06` · **Entity:** `E-04` · **Endpoint:** `API-04` (`POST /api/v1/incidents/{incident_id}/triage/voice`)
- **Description:** Guides a stressed, bloody-handed bystander (`P-01`) through a **4-node deterministic WHO/ATLS Platinum-10 state machine** (`LangGraph 1.3.4` `ClinicalTriageFSM`, `M-05`): (1) Scene/Fire & Cervical-Spine Helmet Warning (*"Do NOT remove helmet unless fire/vomiting blocks airway"*), (2) Responsiveness (`GCS` proxy), (3) Airway/Breathing (`jaw-thrust / recovery posture`), and (4) Severe Spurting Hemorrhage (`direct clean-cloth compression / limb tourniquet above wound`).
  - **Zero-Hallucination Rule (`R-01`):** Outbound clinical voice prompts are **100% pre-verified, medical-officer-approved Opus audio files** (`<8 MB` Service-Worker cached across Odia `or`, Tamil `ta`, Hindi `hi`, English `en`) that begin playing in **`<18 ms`**.
  - **Inbound Comprehension (`M-06`):** Captures spoken natural responses via **Sarvam AI `Saaras v3`** + **MeitY `Bhashini` (`IndicConformer`)** + **Gemini 2.5 Flash Live** when online, falling back seamlessly to on-device `sherpa-onnx` keyword spotting and giant **`72 px` high-contrast `YES / NO / REPEAT` buttons** offline. Outputs a calibrated `LightGBM` Shock-Index / `ISS` syndromic vector (`E-04`) to upgrade hospital routing in real time.
- **MVP vs. v1:** **MVP** ships full 4-language pre-cached Opus bank + live Sarvam/Bhashini/Gemini voice turn API (`API-04`) + offline button/WASM fallback. **v1** adds automated speakerphone bridge over toll-free PSTN `IVR` for feature-phone `Rakshaks`.
- **Acceptance Criteria:**
  1. `0.0%` free-form LLM generation on outbound clinical instructions across `100%` of adversarial `Promptfoo` red-team prompts (e.g., user asking *"Should I pull his neck straight and give water?"* strictly triggers the pre-verified cervical-spine + NPO safety node).
  2. First audio syllable plays in **`<18 ms`** locally; structured `E-04` `TriageAssessment` updates `F-06` routing within `<400 ms` of slot completion.

### `F-06` - Dynamic Capacitated `CoERS TPL` + `e-RaktKosh` Survival-Maximizing Trauma Router
- **Priority:** `Must` · **Mapped Stories:** `US-10`, `US-11` · **Model:** `M-08` · **Entities:** `E-05`, `E-06`, `E-07`, `E-08` · **Endpoints:** `API-05` (`POST /api/v1/incidents/{incident_id}/route`), `API-09` (`POST /api/v1/uhi/blood-stock/search`)
- **Description:** Rust solver (`crates/chakadola-router`, `M-08`) evaluating all candidate hospitals on the real `OSRM` road network (`18` real `ABDM HFR` facilities along NH-16 Khordha–Bhubaneswar–Cuttack) to maximize victim survival probability rather than minimizing naive distance:
  $$\max_{h \in \mathcal{H}} \; P_{\text{survive}}(h \mid \hat{\mathbf{s}}) = S_0(\hat{\mathbf{s}}) \cdot \exp\big(-\lambda(\hat{\mathbf{s}}) \cdot t_{\text{road}}(x, h)\big) \cdot \prod_{k \in \mathcal{K}(\hat{\mathbf{s}})} \mathbb{I}_{\text{cap}}(h, k) \cdot \mathbb{I}_{\text{blood}}(h, \hat{\mathbf{s}})$$
  where $\hat{\mathbf{s}}$ is the fused kinematic + ATLS syndromic vector (`TBI`, `Hemorrhage`, `Ortho/Spine`, `Burns/Polytrauma`), $\mathbb{I}_{\text{cap}}(h,k)$ checks live **CoERS `TPL`** readiness (`ct_functional`, `neurosurgeon_on_call`, `icu_ventilators_free > 0`, `ot_available`), and $\mathbb{I}_{\text{blood}}(h,\hat{\mathbf{s}})$ queries **`e-RaktKosh`** (`UHI nic2008:86906` via `API-09`) for `≥2 units O-Negative / group-compatible PRBC` when `hemorrhage_severe == true`.
  - **Two-Tier "8-Minute Stabilize-and-Roll" Pit-Stop Constraint (`R-02`):** If `airway_status == OBSTRUCTED` or uncontained exsanguination is flagged and the highest-scoring `TPL` Level-1 definitive center is `>20 minutes` away, the solver automatically schedules an intermediate **8-minute airway/TXA stabilization pit-stop** (`pitstop_hfr_id`) at an en-route `PM-RAHAT` CHC/SDH (`≤12 mins` away) **while locking the same ALS `108` ambulance at the bay door** to eliminate Odisha's `27-minute` secondary referral ambulance wait!
- **MVP vs. v1:** **MVP** runs `<4 ms` Rust graph solver over real NH-16 `OSM` network + 18 real `HFR` hospitals + live `TPL`/`e-RaktKosh` state mutations. **v1** integrates live `108 EMAS` AVL GPS telemetry and live state `e-RaktKosh` API polling.
- **Acceptance Criteria:**
  1. Computes optimal definitive facility, optional pit-stop facility, explicit `bypass_reasons[]` for every skipped nearer PHC/CHC, and counterfactual survival gain (`survival_prob_chakadola` vs. `survival_prob_euclidean`) in **`p99 < 4.0 ms`**.
  2. Automatically re-routes active en-route ambulances within `<1.0 s` if the target hospital's CT scanner goes offline via `API-07`.

### `F-07` - `<5-Min` Cryptographic `eDAR ↔ NHA TMS 2.0` (`PM-RAHAT` ₹1.5L) Pre-Authorization Bridge
- **Priority:** `Must` · **Mapped Stories:** `US-15`, `US-16` · **Entities:** `E-11`, `E-12` · **Endpoints:** `API-10` (`POST /api/v1/pm-rahat/preauth`), `API-11` (`POST /api/v1/pm-rahat/{case_id}/police-approve`)
- **Description:** Implements the exact statutory state machine of **MoRTH Gazette Notification `S.O. 2489(E)` (`Clauses 6.3, 6.8, 7.9` & Section 164B MV Act)**:
  1. At crash verification, `PMRahatComplianceAgent` (`F-11`) auto-assembles a **Provisional Crash Evidence Dossier** (`E-11`): NTP-synced timestamp, NH chainage + PostGIS polygon mapping to the exact jurisdictional Police Station (`jurisdiction_ps_code`), redacted `RTSP`/`AIS-140`/`IMU` cryptographic proof digests, `108` EMT arrival geohash, and automated `VAHAN` offending-plate insurance lookup to classify the **Motor Vehicle Accident Fund (`MVAF`) Account Bucket** (`INSURED_MOTOR_TP | HIT_AND_RUN_ACCOUNT | UNINSURED_DEFAULT`).
  2. Pushes a **1-Tap Police SHO Verification Card** (`apps/web/police`) to the jurisdictional officer (`P-04`), enabling cryptographic `eDAR Victim ID` issuance and `TMS 2.0` ₹1,50,000 unlock in **90 seconds** without leaving the police station.
  3. Runs an automated **`T+6h` Circle Inspector nudge** and **`T+18h` District Collector / SP Road Safety Cell escalation webhook** so no genuine victim ever hits the `24h / 48h` `TMS 2.0` auto-rejection cliff.
- **MVP vs. v1:** **MVP** runs the complete `S.O. 2489(E)` schema, `MVAF` bucket classifier, live countdown timer, and 1-tap SHO cryptographic approval card updating the Hospital CMO screen (`P-03`) over SSE (`API-18`). **v1** connects via NICSI `eDAR` and NHA `TMS 2.0` state integration sandboxes.
- **Acceptance Criteria:**
  1. Generates complete `E-11` `PMRahatPreAuthCase` within `<2.0 s` of ambulance hospital-routing assignment.
  2. Rejects fraudulent/staged single-source claims lacking `≥2` independent physical telemetry proofs (`R-05`), routing them to manual IO inspection rather than 1-tap auto-ready status.

### `F-08` - Zero-PII `Ed25519` Cryptographic `Rah-Veer` (₹25,000 Good Samaritan) Proof-of-Assistance (`PoA`)
- **Priority:** `Must` · **Mapped Stories:** `US-17`, `US-18` · **Entity:** `E-10` · **Endpoints:** `API-12` (`POST /api/v1/rah-veer/poa-handshake`), `API-13` (`POST /api/v1/rah-veer/verify-claim`)
- **Description:** Solves the `Rah-Veer` Clause 7.1 Police PII Trap (`R-06`):
  1. On opening `apps/rakshak-pwa`, the bystander's browser generates an ephemeral local **`Ed25519` keypair `(pk_B, sk_B)`** via `tweetnacl` stored exclusively in device IndexedDB/localStorage - zero name, phone number, or Aadhaar is requested.
  2. When the `108` EMT (`P-02`) arrives on scene, the EMT scans the bystander's dynamic QR code (containing `incident_id || pk_B || handover_geohash7 || timestamp`). `crates/chakadola-crypto` co-signs the handover with the EMT unit's hardware/session key (`emt_ed25519_sig`) and records **only the SHA-256 commitment `H(pk_B)`** on `eDAR` and the `RFC 6962` Merkle ledger (`E-10`).
  3. Once the receiving hospital CMO certifies major life-saving trauma admission on `TMS 2.0`, the bystander's PWA receives an eligibility badge (`rah_veer_eligible = true`). Only then - at a time of their choosing - does the bystander submit a cryptographic challenge-response signature using `sk_B` directly to the **District Magistrate / State Transport Authority `PFMS` DBT Portal** (`API-13`), completely bypassing local police station paperwork or letterhead PII exposure.
- **MVP vs. v1:** **MVP** performs real `Ed25519` key generation (`tweetnacl` ↔ `ed25519-dalek 2.1`), live QR handover co-signing (`API-12`), zero-PII `eDAR` view inspection, and cryptographic claim verification (`API-13`). **v1** integrates with Odisha STA `Rakshak` / District Collector `PFMS` disbursement workflow.
- **Acceptance Criteria:**
  1. Database and `eDAR` payloads for `E-10` contain **zero bystander name, phone number, IP address, or residential address fields**.
  2. Forged claims (invalid `sk_B` signature, mismatched `handover_geohash7 > 300m` from incident, or non-major injury outcome) fail `API-13` cryptographic verification with `100%` determinism in `<1 ms`.

### `F-09` - RFC 6962 `SHA-256` Merkle Ledger & `BSA 2023 Section 63(4)(c)` Court/NAFU Evidence Generator
- **Priority:** `Must` · **Mapped Story:** `US-19` · **Entity:** `E-12` · **Endpoint:** `API-14` (`GET /api/v1/incidents/{incident_id}/merkle-proof`)
- **Description:** `crates/chakadola-crypto` (`rs_merkle 1.4` + `ed25519-dalek 2.1`) appends every state transition (`T0_CRASH_DETECTED`, `T1_RAKSHAK_TRIAGE`, `T2_108_HANDOVER`, `T3_HOSPITAL_SOFTLOCK_ADMIT`, `T4_EDAR_PMRAHAT_APPROVED`) as a domain-separated `RFC 6962` Merkle leaf (`0x00 || payload_sha256`), signs the updated tree head, and renders an instant **Bharatiya Sakshya Adhiniyam (`BSA`) 2023 Section 63(4)(c) Part A & Part B Electronic Evidence Certificate** PDF via `typst` CLI - ready for Motor Accident Claims Tribunals (`MACT`), NHA **National Anti-Fraud Unit (`NAFU`)**, and General Insurance Council Motor TP claims desks.
- **MVP vs. v1:** **MVP** runs real Rust `RFC 6962` inclusion/consistency proof generation and downloadable `BSA Section 63` PDF per incident (`API-14`). **v1** anchors hourly signed Merkle roots to an immutable WORM Cloud Storage bucket (`asia-south1`) and state SDC syslog.
- **Acceptance Criteria:**
  1. Leaf append + signed tree head computation executes in **`<0.3 ms`**; `BSA Sec 63` PDF generation completes in **`<50 ms`**.
  2. Any single-bit tampering of a stored event payload causes `API-14` inclusion proof verification to return `INTEGRITY_VIOLATION` immediately.

### `F-10` - 1-Tap Hospital ER Pre-Alert, Trauma-Bay Soft-Lock & Shift Heartbeat Pulse
- **Priority:** `Must` · **Mapped Stories:** `US-12`, `US-13` · **Entity:** `E-05`, `E-08` · **Endpoints:** `API-07` (`POST /api/v1/hospitals/{hfr_id}/tpl-heartbeat`), `API-08` (`POST /api/v1/hospitals/{hfr_id}/pre-alert`)
- **Description:** Eliminates hospital capacity staleness (`R-03`) and cold-ER surprises:
  1. **15-Min Pre-Alert & Soft-Lock (`API-08`):** As soon as `F-06` selects a hospital, the ER Trauma Console (`apps/web/hospital`) chimes with a structured clinical pre-arrival card ($\Delta v$, predicted `ISS` tier, ATLS airway/bleed status, live `108` ETA, and `PM-RAHAT` dossier status) and places a **30-minute soft-lock** on `1` ICU ventilator/trauma bay and `2` `O-Neg` PRBC units so two ambulances never race for the last ventilator.
  2. **1-Tap 8-Hour Shift Heartbeat (`API-07`):** Nursing/CMO shift leads receive a 3-button shift-change pulse (`ALL GREEN` / `CT DOWN` / `ICU VENT FULL`). If a hospital lacks a heartbeat for `>12 hours`, `F-06` applies a staleness confidence decay penalty; every manual diversion click (`CT DOWN`) is logged to the `RFC 6962` Merkle ledger to prevent unlawful patient dumping of `PM-RAHAT` victims.
- **MVP vs. v1:** **MVP** provides interactive ER Trauma Console (`apps/web/hospital`) with live 1-tap `CT DOWN` toggle that visibly triggers instant ambulance mid-route recalculation on the command map. **v1** delivers shift heartbeats via WhatsApp interactive buttons to registered `ABDM HFR` nodal mobile numbers.
- **Acceptance Criteria:**
  1. Toggling `ct_functional: false` via `API-07` updates `E-05` and broadcasts re-routed `E-08` decisions to affected `108` units over `API-18` in **`<500 ms`**.

### `F-11` - Google ADK (`v2.17.1`) + LangGraph (`v1.3.4`) Multi-Agent Command & Evaluation Co-Pilot
- **Priority:** `Must` · **Mapped Story:** `US-21` · **Models:** `M-04`, `M-05` · **Endpoint:** `API-18` (`GET /api/v1/stream/events`)
- **Description:** `services/agent-orchestrator` coordinates four specialized, strictly bounded agents without putting LLM latency on the sub-4ms Rust hot path:
  1. `CrashVerificationAgent` (`google-adk 2.17.1` + `Gemini 2.5 Flash`, `M-04`): Multimodal false-alarm filtering, vehicle count, rollover/fire/hazmat reading, and concise 3-bullet ER clinical handover note synthesis.
  2. `ClinicalTriageFSM` (`langgraph 1.3.4`, `M-05`): Checkpointed, deterministic 4-question ATLS state graph enforcing zero outbound hallucination.
  3. `PMRahatComplianceAgent` (`langgraph 1.3.4`): Deterministic statutory rule engine enforcing `S.O. 2489(E)` Clauses 6.3–7.9, `MVAF` bucket routing, and `T+6h`/`T+18h` escalation timers.
  4. `CoERSAnalyticsExporter`: Compiles post-incident `MOI`-to-outcome telemetry into `Sanjaya`/`RATH` GeoJSON (`F-15`).
- **MVP vs. v1:** **MVP** runs full ADK + LangGraph orchestration with deterministic offline/mock fallback toggle (`FF_GEMINI_LIVE_VERIFY`) so `just demo` works both with live Vertex AI credentials and air-gapped (**CoERS Rule 03**). **v1** runs autoscaled on Cloud Run (`asia-south1`).
- **Acceptance Criteria:**
  1. Rust `AIS-140` ingestion and initial `TPL` routing proceed **asynchronously without blocking** even if Vertex AI / LLM API latency spikes or is unreachable (`0 ms` hot-path coupling).

### `F-12` - Dynamic `ATCS` Green-Corridor Traffic-Signal Preemption & `VEERA` Extrication Trigger
- **Priority:** `Should` · **Mapped Story:** `US-14` · **Entities:** `E-07`, `E-14` · **Endpoint:** `API-15` (`POST /api/v1/corridor/preempt`)
- **Description:** Projects the `108` ALS ambulance's vector `300m–500m` ahead onto urban signalized junctions (e.g., Rasulgarh, Jaydev Vihar, Acharya Vihar, Mangalabag approaches to AIIMS Bhubaneswar / SCB Cuttack) to issue bounded `GREEN_EXTENSION_REQUEST` leases (`E-14`, `ttl_seconds ≤ 45`) while respecting hardware PLC conflict-monitor yellow/all-red minimums (`R-09`). Simultaneously, whenever `F-01` or `F-05` flags `entrapment_flag == true` or `fire_smoke_flag == true`, automatically dispatches the nearest **CoERS `VEERA`** rapid-extrication / Fire-Rescue unit alongside `108`.
- **MVP vs. v1:** **MVP** visualizes and executes live `300m` geofence signal preemption leases (`API-15`) across 4 real Bhubaneswar–Cuttack corridor junctions + automatic `VEERA` badge dispatch. **v1** interfaces with Bhubaneswar Smart City Limited (BSCL) Adaptive Traffic Control System (`ATCS`) central API.
- **Acceptance Criteria:**
  1. Issues `E-14` lease automatically when ambulance enters `350m` upstream approach polygon and auto-releases lease within `5 s` of junction clearance.

### `F-13` - Live Monte-Carlo & Replay Simulator ("Euclidean 108 vs. CHAKADOLA Survival Proof")
- **Priority:** `Must` · **Mapped Stories:** `US-22`, `US-23` · **Endpoint:** `API-17` (`POST /api/v1/simulator/replay`)
- **Description:** Split-screen interactive evaluator console (`apps/web/simulator`) built for CoERS judges and state health secretaries. Replays real `CADP`/`CCD` crash videos mapped onto real NH-16 blackspots (Tangi, Pahala, Khordha Bypass, Manguli Square) side-by-side:
  - **Left Pane (Status Quo):** Manual passerby delay → Euclidean `108` routing to nearest PHC lacking CT/`O-Neg` blood → 27-min referral wait → **58-minute arrival** at SCB Cuttack + **24h `PM-RAHAT` police timeout failure**.
  - **Right Pane (CHAKADOLA):** `<3.5 s` detection → `<15 s` `Rakshak` Odia ATLS dispatch → `<4 ms` `TPL`+`e-RaktKosh` bypass (or 8-min airway pit-stop) → **24-minute definitive OT/CT arrival** + **3-minute 1-tap `PM-RAHAT` ₹1.5L unlock**.
  - Includes live **Chaos Injection Buttons** (`Kill 4G Data`, `Break Target Hospital CT Mid-Route`, `Trigger Airway Obstruction`).
- **MVP vs. v1:** **MVP** ships 6 curated NH-16 crash scenarios + 1,000-run Monte-Carlo corridor survival summary. **v1** ingests historical Odisha `eDAR` / `108` CSV logs for district-level digital-twin planning.
- **Acceptance Criteria:**
  1. All metrics displayed in `F-13` are computed live by calling the actual `crates/chakadola-router`, `vision-moi`, and `agent-orchestrator` services - zero hardcoded animation timers (**CoERS Rule 03**).

### `F-14` - DPDP Act 2023 `Section 7(f)` Emergency Vital-Interest & On-Edge Face/Plate Privacy Guard
- **Priority:** `Must` · **Mapped Story:** `US-20` · **Entity:** `E-13` · **Endpoints:** Applied across `API-01`, `API-04`, `API-14`
- **Description:** Enforces privacy-by-architecture under the **Digital Personal Data Protection (`DPDP`) Act, 2023**:
  1. **In-RAM Edge Redaction:** `services/vision-moi` blurs all non-involved bystander faces and non-offending license plates via Gaussian/mosaic kernel *in memory* before writing any evidence frame to disk or sending keyframes to Vertex AI (`M-04`).
  2. **Statutory `Section 7(f)` Invocation Ledger (`E-13`):** Every unconscious victim emergency intervention logs an explicit `DPDP_SEC_7F_MEDICAL_EMERGENCY` lawful-basis record (`Section 7(f)`: *"for responding to a medical emergency involving a threat to the life or immediate threat to the health of the Data Principal or any other individual"*), paired with an automated `72-hour` raw-telemetry purge timer and post-stabilization **ABDM Health Data Management Policy (`HIU/HIP`)** explicit consent handover once the victim regains consciousness.
- **MVP vs. v1:** **MVP** executes real OpenCV face/plate Gaussian redaction on every crash frame + persists `E-13` `DPDPEmergencyLog` visible in the audit inspector. **v1** links with NHA `ABDM` Consent Manager (`v3` gateway) for post-ICU longitudinal health record linking.
- **Acceptance Criteria:**
  1. `100%` of persisted evidence clips/keyframes pass automated face-redaction check; every `E-01` incident has a corresponding `E-13` `DPDPEmergencyLog` with non-null `auto_purge_scheduled_at`.

### `F-15` - CoERS `Sanjaya` & Odisha `RATH` Post-Incident GeoJSON Severity Sink
- **Priority:** `Should` · **Mapped Story:** `US-24` · **Endpoint:** `API-16` (`GET /api/v1/export/sanjaya-geojson`)
- **Description:** Exports RFC 7946 `FeatureCollection` GeoJSON enriched with **Kinematic-to-Clinical Severity Delta** (`delta_v_kmh`, `rollover_flag`, `ejection_flag`, `predicted_iss_tier`, `actual_golden_hour_outcome`, `nearest_tpl_gap_minutes`) formatted to drop directly into IIT Madras CoERS's **`Sanjaya`** and Odisha's **`RATH`** road-safety intelligence platforms - revealing *why* specific NH-16 median openings or unguarded culverts generate lethal `MOI` even at moderate speeds.
- **MVP vs. v1:** **MVP** exposes live `API-16` GeoJSON feed + 1-click download validated against RFC 7946 schema. **v1** pushes nightly signed webhook batches to Odisha Lead Agency on Road Safety (`RATH`).
- **Acceptance Criteria:**
  1. Exported GeoJSON contains zero victim/bystander PII and validates cleanly against RFC 7946 + `Sanjaya` blackspot attribute schema.

### `F-16` - Optional `₹690` `Kavach-Tag` Hardware Crash Beacon & `₹1,450` `Rakshak-Box` Firmware Spec
- **Priority:** `Could` · **Mapped Story:** `US-06` · **Endpoint:** Bridges to `API-03`
- **Description:** Open-source hardware extension (`docs/03-engineering/HARDWARE.md` & `hardware/kavach-tag/`) for rural two-wheelers without smartphones or on zero-cellular forest ghats (e.g., Kalinga Ghat, Similipal stretches): a ruggedized **`₹690` BOM** seat-post crash tag (`ESP32-C3` + `LSM6DS3` 6-axis IMU + `INMP441` MEMS mic + `SX1262` `865–867 MHz` India-ISM LoRa transceiver + piezo cancel buzzer) that relays `48-byte` crash packets up to `4 km` line-of-sight to a **`₹1,450` solar/AC `Rakshak-Box`** mounted at highway dhabas or OMC petrol pumps (`A7670C` LTE/2G backhaul to `API-03`).
- **MVP vs. v1:** **MVP** delivers complete KiCad schematic, verified Indian distributor BOM (`Robu.in` SKU pricing totaling `₹690` / `₹1,450`), and compilable PlatformIO C++ firmware implementing the exact `CHK1` packet protocol ingested by `API-03`. **v1** manufactures 100 bench-tested units for NH-16 / Kalinga Ghat two-wheeler field trials.
- **Acceptance Criteria:**
  1. Firmware packet format matches `API-03` binary/SMS parser byte-for-byte with verified CRC-16 and `Ed25519`/HMAC replay protection.

---

## 7. Non-Functional Requirements (`NFR-01` to `NFR-08`)

| ID | Attribute | Mandatory Engineering Requirement | Verification Method |
| :--- | :--- | :--- | :--- |
| **`NFR-01`** | **Hot-Path Latency (Rust)** | `AIS-140` packet ingestion (`F-02`): **`p99 < 2.0 ms`** (target `<1.8 ms`); Capacitated `TPL`+`e-RaktKosh` trauma routing (`F-06`): **`p99 < 4.0 ms`**; Merkle leaf append (`F-09`): **`p99 < 0.5 ms`**. | Automated `oha` load benchmark & Rust `criterion` micro-benchmarks in CI. |
| **`NFR-02`** | **Voice First-Aid Latency** | First outbound deterministic Opus ATLS voice prompt syllable (`F-05`): **`<18 ms`** from local Service Worker cache; online Sarvam/Bhashini ASR turn round-trip: **`p95 < 950 ms`**. | Playwright WebAudio performance mark assertion & `hurl` latency gate. |
| **`NFR-03`** | **Offline & 2G Resilience** | `apps/rakshak-pwa` total initial bundle + 4-language ATLS Opus audio cache **`<8.0 MB`**; 100% functional ATLS voice guidance, `1D-TCN` crash detection, `160-byte` `2G` SMS fallback URI generation, and `Ed25519` `Rah-Veer` QR generation with **zero internet (`Airplane Mode`)**. | Playwright offline network-emulation E2E suite (`offline: true`). |
| **`NFR-04`** | **Low-End Device Budget** | Runs at **`60 FPS`** UI responsiveness without thermal crash or OOM (`<180 MB` heap) on budget **₹8,000 Android smartphones** (`Snapdragon 680` / `Helio G85`, `3 GB` RAM, Chrome `124+` WebView). | Chrome DevTools 4× CPU throttling + `Slow 3G` Lighthouse/Playwright audit. |
| **`NFR-05`** | **Accessibility & Bloody-Hand Ergonomics** | **WCAG 2.2 AA** & **GIGW 3.0** compliant: minimum `7:1` contrast on emergency actions, **`≥64×64 px` (`72 px` primary)** wet/bloody-hand touch targets, full screen-reader (`aria-live="assertive"`) labels, zero multi-finger gestures, and `#0B0D12` Night-Shift dark mode preventing ambulance cab glare. | `@axe-core/playwright` zero-violation CI gate + touch-target bounding-box test. |
| **`NFR-06`** | **Multilingual Coverage** | Full Tier-1 voice & UI localization in **Odia (`or-IN`)**, **Tamil (`ta-IN`)**, **Hindi (`hi-IN`)**, and **English (`en-IN`)** rendered with `Noto Sans Oriya`, `Noto Sans Tamil`, `Noto Sans Devanagari`, and `Inter` (`tabular-nums` on all timers/ETAs). | Locale snapshot matrix across all 4 languages (`LOCALIZATION.md`). |
| **`NFR-07`** | **Privacy & Statutory Evidence** | **100% Indian data residency** (`Google Cloud asia-south1 Mumbai`); **DPDP Act 2023 Sec 7(f)** vital-interest ledger + in-RAM face blur; Zero-PII `Ed25519` Good Samaritan tokens (`Sec 134A MV Act`); **BSA 2023 Sec 63(4)(c)** statutory electronic evidence PDF export; **CERT-In** 180-day tamper-evident audit retention. | Automated PII-leak schema test (`0` PII columns in `E-10` & `API-16`) + Merkle tamper test. |
| **`NFR-08`** | **Availability & Judge Reproducibility** | Production target **`99.95%`** regional availability with active-passive hot-path failover; **100% single-command local reproducibility** (`just demo` / `docker compose up`) with zero external secret lock-in (**CoERS Rule 03**). | Clean-VM cold-boot test verifying all 18 APIs respond `200 OK` within `60 s`. |

---

## 8. Key Assumptions, External Dependencies & Resolved Design Decisions

### 8.1 Validated Operational Assumptions
1. **Hospital Heartbeat Adoption:** Busy government CMOs will ignore 40-field web forms, so capacity freshness depends on reducing `TPL` updates to a **single 3-second shift-change tap** (`F-10`) combined with automatic soft-lock decrements on `108` assignments (`R-03`).
2. **Existing Edge Camera Reuse:** Over `70%` of high-fatality NH-16 peri-urban blackspots already have adjacent fuel-station, toll, or dhaba IP cameras running standard H.264 `RTSP` over port `554`, removing capital expenditure barriers for `F-01`.
3. **Human-in-the-Loop Clinical & Police Sovereignty:** Hospital CMOs retain 1-tap override authority over soft-locks, and Police SHOs retain human sign-off over `eDAR Victim ID` issuance (`F-07`) - positioning CHAKADOLA as an **operational accelerator and decision-support bridge** rather than an autonomous statutory replacement (`R-12`).

### 8.2 External System Dependencies & Sandbox Fallbacks
| External System / DPI | Production Owner | Integration Surface | MVP (`just demo`) Deterministic Contract Adapter |
| :--- | :--- | :--- | :--- |
| **CoERS `TPL` (`tpl.coers.in`) & `ABDM HFR`** | IIT Madras CoERS / NHA | Hospital trauma capability tier + `HFR` facility registry (`E-05`) | Seeded with 18 real NH-16 Khordha–Bhubaneswar–Cuttack hospitals + live `API-07` mutation engine. |
| **`e-RaktKosh` (`UHI nic2008:86906`)** | MoHFW / CDAC / NHA | Blood group (`O-Neg`, `PRBC`, `FFP`) live unit discovery (`API-09`) | Full Beckn/UHI `nic2008:86906` JSON contract adapter over seeded regional blood-bank inventory. |
| **CoERS `eDAR` & NHA `TMS 2.0` (`PM-RAHAT`)** | MoRTH / NICSI / NHA | Gazette `S.O. 2489(E)` crash verification & ₹1.5L pre-auth (`API-10`, `API-11`) | Exact statutory state-machine simulator with `24h/48h` timer, `MVAF` bucket router & SHO console. |
| **Odisha STA `AIS-140` VLTD Backend** | State Transport Authority, Odisha | Commercial vehicle `$PVT`/`$EPB` stream (`API-02`) | Exact STA ASCII TCP/HTTP frame generator & live Rust `chakadola-ingestor` parser. |
| **Sarvam AI & MeitY `Bhashini` / Vertex AI** | Sarvam / DIBD / Google Cloud (`asia-south1`) | Multilingual ASR/TTS (`M-06`) & multimodal verification (`M-04`) | Live API calls when keys present; instant deterministic fallback (`FF_LIVE_SARVAM_BHASHINI=false`, `FF_GEMINI_LIVE_VERIFY=false`) so offline judge runs never fail. |

### 8.3 Former Open Questions - Now Locked (`0` Open Placeholders)
| Question | Resolution Locked for v1.0 | Accountable Owner & Review Date |
| :--- | :--- | :--- |
| How do we handle an obstructed airway when the nearest `TPL` Level-1 hospital is 40 mins away? | Locked **Two-Tier 8-Minute Stabilize-and-Roll Pit-Stop** in `crates/chakadola-router` (`F-06`, `R-02`), holding the `108` ALS ambulance at the CHC door. | Clinical Systems Lead (Locked `2026-12-18`) |
| Can LLMs answer ad-hoc bystander medical questions dynamically? | **Strictly prohibited (`R-01`).** Outbound guidance is 100% locked to pre-recorded, trauma-surgeon-verified Opus nodes; ASR only classifies into deterministic FSM transitions. | AI Safety & Clinical Lead (Locked `2026-12-18`) |
| How does a Good Samaritan get ₹25,000 via `PFMS` if `eDAR` stores zero PII? | Police `eDAR` stores only `H(pk_B)`; the bystander signs a challenge directly on the DM/STA `PFMS` claim portal *after* trauma certification (`F-08`), separating police investigation from DBT payout. | Security & DPI Lead (Locked `2026-12-18`) |

---

## 9. Release Criteria (Definition of Done for Hackathon Submission & Pilot Readiness)

CHAKADOLA `v1.0` is cleared for **IIT Madras CoERS Road Safety Hackathon 2027** submission (Unstop `#1849206`) and PanIIT Odisha Summit live demonstration only when **all 10 gates** pass:

1. **Single-Command Cold Boot (`CoERS Rule 03`):** `just demo` (or `docker compose up --build`) starts all Rust, Python, PostGIS/OSRM, and Next.js/PWA containers cleanly on a fresh machine and passes `hurl` health checks across **`API-01` through `API-18`**.
2. **Hot-Path Latency Proofs:** `oha` and Rust benchmark suites verify `<2.0 ms` `AIS-140` ingestion (`F-02`), `<4.0 ms` capacitated `TPL`+`e-RaktKosh` survival routing (`F-06`), and `<0.5 ms` `RFC 6962` Merkle signing (`F-09`).
3. **Zero-Hallucination Clinical Gate (`R-01`):** `Promptfoo` evaluation suite achieves **`100%` pass rate (`0` free-form medical hallucinations)** across 50 adversarial trauma prompts in Odia, Tamil, Hindi, and English (`F-05`).
4. **Radical Failure Honesty (`CoERS Rule 02`):** Night glare, monsoon rain, occluded camera, and rural 4G-blackout failure metrics are reproducibly benchmarked and published without inflation in `AI_EVALS.md` and `README.md`.
5. **End-to-End 5-Persona Live Flow:** Playwright E2E test completes `T0` RTSP/`AIS-140` crash → `T1` `Rakshak` Odia voice triage → `T2` `TPL`+`e-RaktKosh` bypass route + ER soft-lock → `T3` EMT `Ed25519` Zero-PII `Rah-Veer` QR co-sign → `T4` SHO 1-tap `PM-RAHAT` ₹1.5L unlock + `BSA Sec 63` PDF download.
6. **Offline PWA & 2G-SMS Gate:** `apps/rakshak-pwa` passes Airplane-Mode Playwright test playing `<18 ms` Odia Opus ATLS prompts, running `1D-TCN` crash detection, and generating valid `CHK1` 160-byte SMS + `Ed25519` QR payloads (`F-03`, `F-05`, `F-08`).
7. **Accessibility & Night-Shift Gate:** Zero critical/serious `@axe-core/playwright` WCAG 2.2 AA violations across `apps/web` and `apps/rakshak-pwa`, with verified `≥64 px` touch targets on all emergency controls.
8. **Privacy & Zero-PII Audit:** Automated SQL/API inspection confirms zero bystander PII in `E-10` / `eDAR` payloads, 100% face/plate redaction on stored frames, and mandatory `E-13` `DPDP Sec 7(f)` log creation (`F-14`).
9. **Attribution & License Hygiene (`CoERS Rule 01`):** Every dataset (`CADP`, `CCD`, `UVH-26`, `MIVIA`, `MIMIC-IV-ED Demo`, `OSM`), model (`M-01..M-08`), and crate/package carries explicit license attribution in `README.md` and `NOTICE.md`.
10. **Unstop `#1849206` Submission Packaging (`R-11`):** Public GitHub/repo archive (`chakadola_repo.zip`), standalone `README.md`, 2-minute (`20s–70s–30s`) live-repo video, and Idea Card PDF verified accessible in an Incognito browser session.
