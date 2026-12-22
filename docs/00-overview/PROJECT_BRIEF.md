# PROJECT BRIEF - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Competition: **IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027** (Unstop `#1849206`, Theme 03) · Owner: Core Founding Team · Status: Locked Single Source of Truth v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../MAP.md) · [DESIGN.md](../../DESIGN.md) · [PRD](../01-product/PRD.md) · [ARCHITECTURE](../03-engineering/ARCHITECTURE.md) · [BENCHMARKS](../../BENCHMARKS.md) · [HACKATHON PLAN](./HACKATHON_PLAN.md)

---

## 1. Identity, Cultural Anchor & One-Liner

- **Product Name:** **`CHAKADOLA`** (`ଚକାଡୋଳା` - Odia epithet of **Mahaprabhu Shree Jagannath**: *"The Lord of the Round, Eyelid-Less Eyes Who Never Blinks and Never Sleeps, Watching Over Every Soul on the Grand Road"*).
  - *Why This Name Hits Instant Jury Goosebumps:* Winners of the **IIT Madras CoERS Road Safety Hackathon 2027** are felicitated live on **Saturday, 9 January 2027** at the **PanIIT Odisha Summit 2027 (Mayfair Sanctuary, Bhubaneswar)** before **Chief Guest Shri Mohan Charan Majhi (Hon'ble CM of Odisha)**, **Dr. P. K. Mishra (Principal Secretary to the PM)**, **Dr. Mukesh Mahaling (Odisha Cabinet Minister for BOTH Health & Family Welfare AND Electronics & IT)**, **Shri R. P. Koche, IPS (DGP, Odisha)**, and **Prof. Venkatesh Balasubramanian (Head, CoERS & RBG Labs, IIT Madras)**. Note: We deliberately avoided `RATH`, `SANJAYA`, `VEERA`, `THINNAI`, and `NILADRI` because CoERS / prior teams already own those names.
- **One-Liner:** **CHAKADOLA** is an autonomous, plug-and-play **Golden-Hour Trauma Orchestration, Capacitated Hospital-Routing & Instant `PM-RAHAT` Cashless Pre-Authorization OS** that fuses roadside RTSP cameras, `AIS-140` vehicle SOS packets, and offline smartphone/bystander signals to mobilize nearby trained responders (`Rakshaks`) in `<15 seconds`, route `108` ambulances to the **first hospital with verified live `CoERS TPL` trauma + `e-RaktKosh` blood capacity** (eliminating double-transfer deaths), and cryptographically verify `eDAR` in `<5 minutes` to kill India's **19.3% `PM-RAHAT` ₹1.5-Lakh cashless timeout failure** - while protecting Good Samaritans (`Rah-Veer` ₹25,000 reward) with **Zero-PII Ed25519 cryptographic proofs**.
- **Hackathon & Exact Theme:** **IIT Madras CoERS Road Safety Hackathon 2027** (`https://coers.iitm.ac.in/road-safety-hackathon-2027/` | Unstop `#1849206`) - **Theme 03: Emergency Care that Saves Crash Victims**.

---

## 2. Verified Problem Statement & Three 2026 Smoking-Gun Failures

Per MoRTH's [Road Accidents in India 2024](https://morth.gov.in/backend/documents/uploaded/1781177676_V1gUW8tJWT.pdf) (cited in the PS) and newly published [Road Accidents in India 2025](https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%202025.pdf) (Dec 2026):
- India's crash severity surged from **`21.6` (2005)** to **`36.3` deaths per 100 accidents in 2024** (`4,87,707` crashes; `1,77,175` deaths) and an all-time high **`36.7` in 2025** (`5,03,945` crashes; `1,84,769` deaths = **506 deaths/day**). In host-state **Odisha**, crash severity is **`49.6` (2024) → `50.7` deaths per 100 crashes (2025)** (`6,483` deaths - more than 1 death for every 2 reported crashes!).
- `~50%` of crash deaths occur in the **Platinum 10 Minutes** (airway obstruction, exsanguinating hemorrhage), and **`>80%` fail to receive definitive trauma surgery within the 60-minute Golden Hour**.

**CHAKADOLA solves three verified, catastrophic post-crash system breakdowns that no existing app, chatbot, or dashboard touches:**
1. **Breakdown 1 - "Double-Transfer Mortality" (`1.9%` Trauma Readiness vs. Euclidean `108` Routing):** Audits across 19 high-fatality Indian highway corridors (*Injury Prevention* 2024) prove rural ambulances take `25–35 mins` to arrive and **only `1.9%` of corridor hospitals meet full trauma readiness**. Because `108` CAD routes by **shortest Euclidean/drive distance** rather than dynamic clinical capability, severe TBI (`GCS ≤ 8`) and hemorrhagic shock victims are dropped at the nearest PHC/CHC lacking a working CT scanner, neurosurgeon, ventilator, or `O-Negative` blood - and **die in transit during the secondary inter-hospital transfer** (`27 min` referral ambulance lag in Odisha!).
2. **Breakdown 2 - The `19.3%` National `PM-RAHAT` ₹1.5-Lakh Cashless Police-Timeout Cliff (and Odisha's Oct 2026 Crisis!):** Launched nationwide on 13 Feb 2026 under **Section 162 & 164B MV Act** ([Gazette S.O. 2489(E)](https://gazettetracker.com/g/CG-DL-E-06062025-263647)), **`PM-RAHAT`** links NHA **`TMS 2.0` ↔ CoERS `eDAR`** to fund ₹1.5 Lakh cashless care for 7 days. **The Fatal Bug (`Clauses 6.3, 6.8, 7.9`):** Standard surgical packages remain locked until the jurisdictional Police Station verifies the crash on `eDAR` within **24h (48h life-threatening)** - after which **`TMS 2.0` automatically times out and strips the victim of cashless cover!** Per [Lok Sabha Replies AU3077/AU3230 (31 July 2026)](https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3077_hHaMmx.pdf), **`4,332` out of `22,481` victims (`19.3%`) lost coverage due to police `eDAR` timeouts/rejections**, and in **October 2026**, Odisha's Development Commissioner had to [order the Odisha DGP to act because `eDAR` police delays paralyzed `PM-RAHAT` across Odisha](https://timesofindia.indiatimes.com/city/bhubaneswar/police-delay-hampers-pm-rahat-rollout-in-odisha-dgp-asked-to-act/articleshow/134676958.cms)!
3. **Breakdown 3 - The `Rah-Veer` ₹25,000 Clause 7.1 Bystander PII Trap & Rural Dead-Zone Silence:** MoRTH upgraded Good Samaritan rewards 5× to **₹25,000** under [`Rah-Veer` (Apr 2025)](https://roadsafety.hp.gov.in/storage/files/new-notifications/Scheme%20Guidelines%20on%20Rah%20Veer.pdf), **yet Clause 7.1 requires local police letterhead recording the bystander's full name, phone number, and residential address** - deterring `33%` of bystanders who fear police harassment/implication despite Section 134A MV Act. Meanwhile, lone nighttime rural 2W riders skidding into ditches where 4G is dead bleed out undiscovered.

---

## 3. Target Personas (`P-01` to `P-05`)

| ID | Persona Name & Role | Device & Network Reality | Core Pain Solved by CHAKADOLA |
| :--- | :--- | :--- | :--- |
| **`P-01`** | **Bikash Swain** - Certified Odisha *Rakshak* (Roadside Dhaba Owner, NH-16 Tangi–Khordha) / Good Samaritan Bystander | ₹8,000 Android (`Snapdragon 680`, patchy 4G/2G, noisy highway, bloody/wet hands) | Wants to stop bleeding in the Platinum 10 Minutes & claim ₹25,000 `Rah-Veer` reward **without** police station harassment or complex medical jargon. |
| **`P-02`** | **Santosh Nayak** - `108 EMAS` ALS Ambulance Pilot & EMT Paramedic | Rugged cab Android tablet + `AIS-140` VLT box (`4G/2G` corridor handoffs) | Wastes 40 mins in "hospital rejection roulette" & intersection gridlock; needs 1-tap routing to a **pre-accepted, CT+Blood-verified trauma bay** + green-corridor preemption. |
| **`P-03`** | **Dr. Ipsita Mohanty** - Casualty Medical Officer (CMO) & `PM-RAHAT` Nodal Desk (SCB Medical College / Private Empanelled Hospital) | ER workstation + nursing shift WhatsApp/PWA (`Wi-Fi/Fiber`) | Receives unannounced polytrauma victims with no pre-warmed OT/blood, and private hospital management fears the **19.3% `PM-RAHAT` 24h police timeout** leaving ₹1.5L ICU bills unpaid. |
| **`P-04`** | **Inspector R. K. Patra** - Jurisdictional Police SHO / Beat IO (`eDAR` App User, Khordha PS) | Police Android phone (`eDAR` app, overloaded shift) | Cannot drive 22 km at 2:00 AM within deadline to verify every hospital-walk-in crash claim; needs **cryptographic multi-sensor crash proof** for a **90-second 1-tap `eDAR Victim ID` sign-off**. |
| **`P-05`** | **Lone Rural Two-Wheeler / Commercial Vehicle Crash Victim** (Ages 18–45, `66.1%` of deaths) | Budget phone in pocket (screen cracked, `2G-only` or dead zone) OR truck `AIS-140` box / fuel-station CCTV view | Unconscious (`GCS ≤ 8`) after run-off-road or rear-end crash at night; cannot unlock phone or dial `112`. |

---

## 4. Idea Type & Monopoly Secret (Peter Thiel `0 → 1` + CoERS Ecosystem Plug-In)

- **Category:** **Closed-Loop Cyber-Physical Emergency Trauma Mesh & DPI Protocol Bridge** (Strictly **NOT** a passive crash-analytics dashboard - CoERS already owns `Sanjaya` and Odisha's `RATH`!).
- **The Unfair Secret:** CoERS built the **static organs** (`eDAR`, `TPL` hospital assessment `tpl.coers.in`, `VEERA` extrication, `RATH`), NHA built `TMS 2.0` (`PM-RAHAT`) and `e-RaktKosh` (`UHI nic2008:86906`), and Odisha trained `12,865+ Rakshaks` (toward a `30,000` target) + `1,360` `108` ambulances - **but zero real-time nervous system connects them during Minutes 0 to 60!** CHAKADOLA is the **plug-and-play Rust + Agentic AI nervous system** binding existing cameras/sensors → Platinum-10 vernacular voice triage → survival-maximizing `TPL`+`e-RaktKosh` routing → `<5-min` cryptographic `eDAR/PM-RAHAT` pre-auth → Zero-PII `Rah-Veer` settlement.

---

## 5. Canonical Feature Matrix (`F-01` to `F-16` with MoSCoW)

| ID | Feature Name | MoSCoW | MVP (Hackathon Live) vs. v1 (Production Pilot) |
| :--- | :--- | :--- | :--- |
| **`F-01`** | **RTSP Roadside Camera Crash Kinematics & Mechanism-of-Injury (`MOI`) Scorer** | **Must** | **MVP:** Live video/dashcam inference (`YOLO11n` ONNX + `M-02b DashcamCrashNet` 5-fold OOF optical-flow kinematics, rider ejection, rollover, fire/smoke, motionless-victim & `RapidOCR` `PP-OCRv4` hit-and-run ANPR) benchmarked out-of-fold on `58` real `Australian_Roads_Dashcam_Driving` (`CC BY-NC 4.0`) clips + optional Gemini 2.5 Flash scene verifier. **v1:** Multi-stream DeepStream/Jetson edge container retrained on `CC BY 4.0` `UVH-26`/NHAI CCTV at OMC petrol pumps & NHAI ATMS poles. |
| **`F-02`** | **Rust `AIS-140` `$EPB`/`$PVT` High-Throughput SOS & Collision Packet Ingestor** | **Must** | **MVP:** `crates/chakadola-ingestor` (`Axum`/`Tokio`, `:8081` + TCP `:9140`) parsing exact Odisha STA `AIS-140` ASCII TCP & 160-byte GSM SMS packets (`Alert ID 10 EA`, `19 Tilt/Collision`, `13 Harsh Brake`, `3 Battery Cut`) in `p99 = 1.89 ms` (`p50 = 0.80 ms`, `~3–4 µs` parse). **v1:** Direct state VLTD backend tap (`vltd.odishatransport.gov.in`). |
| **`F-03`** | **Zero-False-Alarm Smartphone / Edge `IMU + Acoustic` Offline Crash Detector & 2G-SMS/BLE Cascade** | **Must** | **MVP:** Mobile PWA (`apps/rakshak-pwa`, `:3001`) running WebAudio + DeviceMotion `22.6 KB` INT8 `1D-TCN` ONNX gate (`0/797` real `STRIDE` + `warstad11` negative FPR + 15s voice/siren cancel) with `HTTPS -> 8-field CHK1| 160B GSM SMS URI -> BLE/LoRa` fallback. **v1:** Background native Android service + optional `₹690` `Kavach-Tag` MCU. |
| **`F-04`** | **Zero-Install Bystander & Odisha `Rakshak` Geo-Mobilization (`≤1.5 km` Platinum-10 Dispatch)** | **Must** | **MVP:** Instant spatial R*-tree lookup of 3 nearest certified `Rakshaks` + 1-tap QR/WhatsApp/PWA link opening live scene guidance with zero login. **v1:** Automated outbound SIP/PSTN + WhatsApp Business Cloud + `112` NERS CAD webhook. |
| **`F-05`** | **Hallucination-Free Multilingual Voice ATLS First-Aid Coach (Odia, Tamil, Hindi, English)** | **Must** | **MVP:** Deterministic 4-question ATLS/START clinical state machine (`LangGraph` guardrailed) playing `<18 ms` pre-verified 8 kHz WAV audio prompts (`64` files, `4.89 MB`, `0%` LLM medical text) + optional **Sarvam AI (`Saaras v3` / `Bulbul v2`) + MeitY `Bhashini` + Gemini Live** / offline Web Speech slot capture (`YES / NO / REPEAT` `64×64px` bloody-hand buttons). |
| **`F-06`** | **Dynamic Capacitated `CoERS TPL` + `e-RaktKosh` Survival-Maximizing Trauma Router** | **Must** | **MVP:** `crates/chakadola-router` (`~4 µs` mean, `<4 ms` SLA across `18` seeded `ABDM HFR` hospitals on the `96 km` NH-16 corridor) matching Injury Severity Vector $\hat{\mathbf{s}}$ (`TBI`, `Hemorrhage`, `Spine/Ortho`, `Entrapment`) against live `TPL` (`CT UP`, `Neuro On-Call`, `Ventilator`, `OT`) + `e-RaktKosh` UHI `O-Neg/PRBC` stock - **including the Two-Tier "8-Min Airway Stabilize-and-Roll" Pit-Stop rule**! |
| **`F-07`** | **`<5-Min` Cryptographic `eDAR ↔ NHA TMS 2.0` (`PM-RAHAT` ₹1.5L) Pre-Authorization Bridge** | **Must** | **MVP:** Implements exact Gazette `S.O. 2489(E)` Clauses 6.3–7.9 state machine: auto-bundles multi-sensor crash proof + `VAHAN` insurer MVAF lookup into a 1-tap Police SHO `eDAR Victim ID` approval card + `T+18h` DC escalation timer. **v1:** NICSI `eDAR` & NHA `TMS 2.0` sandbox APIs. |
| **`F-08`** | **Zero-PII `Ed25519` Cryptographic `Rah-Veer` (₹25,000 Good Samaritan) Proof-of-Assistance (`PoA`)** | **Must** | **MVP:** `crates/chakadola-crypto` generating local bystander `Ed25519` keypair `(pk_B, sk_B)` + dynamic QR/BLE handshake signed by arriving `108` EMT (`H(pk_B)` logged to `eDAR` with zero phone/address exposed to police; selective signature claim to DM/PFMS portal once hospital certifies serious trauma!). |
| **`F-09`** | **RFC 6962 `SHA-256` Merkle Ledger & `BSA 2023 Section 63(4)(c)` Court/NAFU Evidence Generator** | **Must** | **MVP:** Append-only Rust Merkle tree hashing `T0 Crash -> T1 Rakshak -> T2 108 -> T3 ER Admission -> T4 eDAR Sign-off` + zero-dependency in-process Rust PDF 1.4 (`114 µs`) generation of statutory **Bharatiya Sakshya Adhiniyam (BSA) 2023 Section 63 Part A & B Certificate** (defeating staged-accident `PM-RAHAT` & `MACT` fraud). |
| **`F-10`** | **1-Tap Hospital ER Pre-Alert, Trauma-Bay Soft-Lock & Shift Heartbeat Pulse** | **Must** | **MVP:** Live ER Trauma Desk view receiving 15-min-ahead kinematic `MOI` brief, patient acuity, blood pre-crossmatch alert, and 1-tap 8-hour shift `TPL` status toggle (`All Green / CT Down / ICU Full` - with SHA-audited diversion logging). |
| **`F-11`** | **Google ADK (`v2.17.1`) + LangGraph (`v1.3.4`) Multi-Agent Command & Evaluation Co-Pilot** | **Must** | **MVP:** Coordinated `CrashVerificationAgent` (ADK + Gemini 2.5 Flash multimodal), `ClinicalTriageFSM` (LangGraph deterministic ATLS), `PMRahatComplianceAgent` (LangGraph statutory `S.O. 2489(E)` verifier), and `CoERSAnalyticsExporter` (`Sanjaya`/`RATH` GeoJSON sink). |
| **`F-12`** | **Dynamic `ATCS` Green-Corridor Traffic-Signal Preemption & `VEERA` Extrication Trigger** | **Should** | **MVP:** `300m` lookahead ambulance corridor simulation across 8 NH-16 intersections into SCB Cuttack / AIIMS Bhubaneswar + automatic CoERS `VEERA` hydraulic extrication dispatch when `entrapment_flag` or `fire_flag == true`. |
| **`F-13`** | **Live Split-Screen Replay Simulator ("Euclidean 108 vs. CHAKADOLA Survival Proof")** | **Must** | **MVP:** Interactive split-screen judge simulator replaying real `Australian_Roads_Dashcam_Driving` clips (`Clip A..F`) + NH-16 blackspots side-by-side (`Clip A: 98.6m → 59.2m` direct AIIMS; `Clip B: 150.5m → 120.5m` w/ 8-min CHC Tangi airway pit-stop; `Clip C: 79.3m → 38.3m` direct KIMS; `0` false dispatches on `Clips E/F`). |
| **`F-14`** | **DPDP Act 2023 `Section 7(f)` Emergency Vital-Interest & On-Edge Face/Plate Privacy Guard** | **Must** | **MVP:** Automatic in-RAM Gaussian redaction of non-involved faces/plates (`0` `/tmp` disk spills) + immutable `Sec 7(f)` emergency invocation & post-stabilization `ABDM` consent transition log. |
| **`F-15`** | **CoERS `Sanjaya` & Odisha `RATH` Post-Incident GeoJSON Severity Sink** | **Should** | **MVP:** Auto-exports Mechanism-of-Injury (`MOI`) vs. Clinical-Outcome delta packets in `Sanjaya`/`RATH`-compatible RFC 7946 GeoJSON to identify high-lethality barrier/culvert defects. |
| **`F-16`** | **Optional `₹690` `Kavach-Tag` Hardware Crash Beacon & `₹1,450` `Rakshak-Box` Reference Spec** | **Could** | **MVP (Software-Track PoC Companion):** KiCad pinout netlist (`kicad_pinout_netlist.json`), ASCII circuit diagram, Robu.in BOM (`ESP32-C3 + LSM6DS3TR-C + INMP441 + A7670C + SX1262 865MHz LoRa`), and host-bench-tested C++17 firmware ready for Phase-2 CSR ghat trials. |

---

## 6. Core Data Entities (`E-01` to `E-14`)

- **`E-01` `CrashIncident`:** Master lifecycle record (`incident_id`, `detected_at_utc`, `ntp_synced`, `geom_point`, `chainage_nh`, `trigger_sources[]`, `moi_vector`, `predicted_iss_tier`, `status`, `merkle_root_hash`).
- **`E-02` `KinematicMOIEvidence`:** Vision/sensor telemetry (`delta_v_kmh`, `peak_g`, `rollover_flag`, `ejection_flag`, `fire_smoke_flag`, `entrapment_flag`, `offending_vrn_anpr`, `redacted_clip_gcs_uri`, `sha256_digest`).
- **`E-03` `AIS140PacketLog`:** Parsed commercial VLT frame (`imei`, `vrn`, `packet_type`, `alert_id`, `lat`, `lon`, `speed_kmh`, `cell_id`, `lac`, `raw_frame_hash`).
- **`E-04` `TriageAssessment`:** ATLS/START clinical state (`triage_id`, `incident_id`, `airway_status`, `hemorrhage_severe`, `gcs_proxy_unconscious`, `entrapped`, `shock_index_est`, `syndromic_vector`, `language_code`, `transcript_redacted`).
- **`E-05` `HospitalFacilityTPL`:** Static `ABDM HFR` + dynamic `CoERS TPL` state (`hfr_id`, `name`, `district`, `pm_rahat_empanelled`, `tpl_tier`, `ct_functional`, `neurosurgeon_on_call`, `ortho_on_call`, `icu_ventilators_free`, `ot_available`, `last_heartbeat_at`).
- **`E-06` `BloodStockSnapshot`:** `e-RaktKosh` UHI `nic2008:86906` cache (`facility_id`, `o_neg_prbc_units`, `a_pos_prbc`, `b_pos_prbc`, `ffp_units`, `synced_at`).
- **`E-07` `AmbulanceUnit`:** `108 EMAS` / `VEERA` asset (`unit_id`, `unit_class` [`BLS|ALS|VEERA`], `current_geom`, `status`, `assigned_incident_id`, `target_hfr_id`, `pitstop_hfr_id`, `eta_seconds`).
- **`E-08` `RoutingDecision`:** Auditable solver output (`decision_id`, `incident_id`, `euclidean_nearest_hfr`, `selected_optimal_hfr`, `stabilize_pitstop_hfr`, `survival_prob_euclidean`, `survival_prob_chakadola`, `bypass_reasons[]`, `soft_lock_expires_at`).
- **`E-09` `RakshakResponder`:** Certified community responder (`rakshak_id`, `district`, `base_geom`, `languages[]`, `active_status`, `completed_assists_count` - minimal PII encrypted).
- **`E-10` `GoodSamaritanPoAToken`:** Zero-PII cryptographic proof (`poa_token_id`, `incident_id`, `ephemeral_pubkey_hash`, `emt_unit_id`, `handover_geohash7`, `emt_ed25519_sig`, `rah_veer_eligible`, `claimed_via_pfms`).
- **`E-11` `PMRahatPreAuthCase`:** `S.O. 2489(E)` bridge record (`case_id`, `incident_id`, `tms_patient_reg_id`, `edar_victim_id`, `jurisdiction_ps_code`, `mvaf_account_bucket` [`INSURED|HIT_AND_RUN|UNINSURED`], `vahan_insurer_code`, `deadline_24h_48h_utc`, `police_verified_at`, `cap_inr` [`150000`]).
- **`E-12` `MerkleAuditLeaf`:** RFC 6962 immutable event (`leaf_index`, `incident_id`, `event_type`, `payload_sha256`, `prev_root_hash`, `new_root_hash`, `ed25519_node_sig`, `bsa_sec63_cert_uri`).
- **`E-13` `DPDPEmergencyLog`:** Statutory privacy record (`log_id`, `incident_id`, `legal_basis` [`DPDP_SEC_7F_MEDICAL_EMERGENCY`], `invoked_at`, `abdm_consent_artefact_id`, `auto_purge_scheduled_at`).
- **`E-14` `GreenCorridorSignalLease`:** `ATCS` intersection preemption (`lease_id`, `ambulance_id`, `junction_id`, `phase_requested`, `granted_at`, `ttl_seconds`).

---

## 7. Canonical API Surface (`API-01` to `API-18` - OpenAPI 3.1 in `api/openapi.yaml`)

- `API-01` `POST /api/v1/ingest/rtsp-moi` - Submit edge/CCTV crash kinematics & redacted evidence clip (`F-01`).
- `API-02` `POST /api/v1/ingest/ais140` - High-speed Rust `AIS-140` `$EPB`/`$PVT` TCP/HTTP/SMS webhook (`F-02`).
- `API-03` `POST /api/v1/ingest/mobile-sos` - Offline/PWA `IMU + Acoustic` or 2G-SMS gateway crash trigger (`F-03`).
- `API-04` `POST /api/v1/incidents/{incident_id}/triage/voice` - Streaming/turn-based multilingual ATLS voice triage (`F-05`).
- `API-05` `POST /api/v1/incidents/{incident_id}/route` - Execute Rust `TPL` + `e-RaktKosh` capacitated trauma solver (`F-06`).
- `API-06` `POST /api/v1/incidents/{incident_id}/rakshak-dispatch` - Mobilize nearest 3 `Rakshaks` & issue session link (`F-04`).
- `API-07` `POST /api/v1/hospitals/{hfr_id}/tpl-heartbeat` - 1-tap 8-hour ER shift `TPL` capability update (`F-10`).
- `API-08` `POST /api/v1/hospitals/{hfr_id}/pre-alert` - Place 30-min Trauma-Bay + `e-RaktKosh` blood soft-lock (`F-10`).
- `API-09` `POST /api/v1/uhi/blood-stock/search` - ABDM UHI `nic2008:86906` `e-RaktKosh` blood discovery (`F-06`).
- `API-10` `POST /api/v1/pm-rahat/preauth` - Auto-draft provisional Crash Evidence Dossier for `eDAR ↔ TMS 2.0` (`F-07`).
- `API-11` `POST /api/v1/pm-rahat/{case_id}/police-approve` - 1-tap Police SHO `eDAR Victim ID` cryptographic approval (`F-07`).
- `API-12` `POST /api/v1/rah-veer/poa-handshake` - Mint `Ed25519` Zero-PII EMT-to-Bystander Proof-of-Assistance token (`F-08`).
- `API-13` `POST /api/v1/rah-veer/verify-claim` - Zero-PII cryptographic claim verification for DM / PFMS ₹25,000 DBT (`F-08`).
- `API-14` `GET /api/v1/incidents/{incident_id}/merkle-proof` - Fetch RFC 6962 inclusion proof & **BSA Section 63 PDF** (`F-09`).
- `API-15` `POST /api/v1/corridor/preempt` - Request `300m` lookahead `ATCS` traffic-signal green wave (`F-12`).
- `API-16` `GET /api/v1/export/sanjaya-geojson` - Export `Sanjaya` & Odisha `RATH` compatible `MOI` GeoJSON (`F-15`).
- `API-17` `POST /api/v1/simulator/replay` - Trigger live judge replay (`CADP` clip + Euclidean vs CHAKADOLA comparison) (`F-13`).
- `API-18` `GET /api/v1/stream/events` - Rust SSE / WebSocket real-time operational command bus (`<5 ms` fan-out).

---

## 8. Locked Tech Stack & Exact Verified Versions (Dec 2026)

| Layer | Technology & Pin Version | Role & Why Chosen |
| :--- | :--- | :--- |
| **Frontend Web & Command Console (`apps/web`)** | **Next.js `15.5` (App Router, React `19`) + TypeScript `5.7` + Tailwind CSS `4.0` + `shadcn/ui` + `Motion` (`12.x`) + `MapLibre GL JS` (`4.7`)** | Implements the **Sarvam AI × Google Gemini × Apple Fluid `DESIGN.md`** v2.0 system (`#FAF9F9` Day Civic / `#090B10` Night Command), zero-API-key vector maps over Odisha `PMTiles`/OSM, `60 FPS` spring sheets. |
| **Bystander / `Rakshak` Offline PWA (`apps/rakshak-pwa`)** | **Vite `6.0` + React `19` PWA + Workbox Service Worker + `onnxruntime-web` (WASM SIMD) + WebAudio / DeviceMotion + `tweetnacl` (`Ed25519`)** | Works with **zero install and zero internet** after cache (`5.69 MB` precache `< 12 MB` budget): local `22.6 KB` INT8 `1D-TCN` crash IMU+Audio inference, pre-cached `4.89 MB` 64-WAV Odia/Tamil/Hindi/English ATLS audio prompts, 8-field `CHK1` `sms:112` fallback, and offline Zero-PII `Rah-Veer` QR generation on ₹8,000 phones. |
| **Rust Hot-Path Micro-Crates (`crates/*` via `Rustyard 0.18.0`)** | **Rust `1.88+` · `axum 0.8` · `tokio 1.42` · `ed25519-dalek 2.1` · `sha2 0.10` · `rstar 0.12` · zero-dep in-process PDF 1.4 writer** | `<1.89 ms` p99 `AIS-140` TCP/SMS ingestion (`chakadola-ingestor`), `<4 ms` (`~4 µs` mean) capacitated `TPL`+`e-RaktKosh` survival graph solver (`chakadola-router`), and `<1 ms` (`114 µs`) RFC 6962 Merkle + `BSA Sec 63` PDF 1.4 signing (`chakadola-crypto`). |
| **Agentic & Clinical AI Orchestrator (`services/agent-orchestrator`)** | **Python `3.12` (managed by `uv`) · `FastAPI 0.115` · `google-adk 2.17.1` · `google-genai 3.11.1` · `langgraph 1.3.4` · `langchain 1.7.0` · `pydantic 2.10`** | Combines **Google ADK `2.17.1`** (`ClassifierNode`, Gemini 2.5 Flash multimodal video verification, Gemini Live voice/ER copilot, MCP/A2A server) with **LangGraph `1.3.4`** deterministic check-pointed state machines for zero-hallucination ATLS triage & `PM-RAHAT` `S.O. 2489(E)` compliance. |
| **Computer Vision & Kinematics (`services/vision-moi`)** | **`onnxruntime` (`yolo11n.onnx` + `M-02b dashcam_crash_net.onnx`) + `ByteTrackLite` + `OpenCV` Dense Optical-Flow / Homography + `rapidocr-onnxruntime` (`PP-OCRv4` ANPR) + In-RAM Face/Plate Blur** | Extracts pre/post-impact kinematics, rider ejection, rollover, fire/smoke, motionless victim, and hit-and-run VRN while blurring faces/plates in volatile RAM (`0` `/tmp` spills, `DPDP Act 2023 Sec 7(f)`). |
| **Multilingual Voice AI (Odia `or`, Tamil `ta`, Hindi `hi`, English `en`)** | **Tier 1 (Outbound Life-Critical):** Pre-cached `64` 8 kHz WAV ATLS prompts (`4.89 MB`, `<18 ms`, `0%` LLM medical text) · **Tier 2 (Online Optional):** **Sarvam AI (`Saaras v3` / `Bulbul v2`)** + **MeitY `Bhashini`** + **Gemini 2.5 Flash** · **Tier 3 (Offline):** Browser Web Speech / `64×64px` 2-tap fallback | Best-of-all-worlds Indic speech: zero medical hallucination on life-saving instructions, regional code-mixed slot capture online, and 100% rural dead-zone resilience offline. |
| **Data, Geospatial & Cloud Hosting (Google Cloud `asia-south1` Mumbai)** | **Cloud Run (Services) · Cloud SQL for PostgreSQL `16` + `PostGIS 3.4` · Firestore (Live Realtime State) · Cloud Storage (WORM Evidence Bucket) · Vertex AI · Secret Manager** | 100% Indian data residency (`asia-south1` Mumbai for CERT-In & DPDP compliance), scale-to-zero cost efficiency, plus 7-container local `docker compose up` parity (`postgis :5432`, `ingestor :8081/:9140`, `router :8082`, `vision :8083`, `orchestrator :8080`, `web :3000`, `rakshak-pwa :3001` in `DPI_ADAPTER_MODE=sandbox_local`) for 1-command judge reproducibility (**CoERS Rule 03**!). |
| **Oxidized Dev, Test & Eval Toolchain** | **`uv`, `ruff`, `just`, `oha` (load test), `pytest` (18-endpoint OpenAPI 3.1 contract + `186`-case clinical/statutory/PII red-team suite), `Vitest`, `Playwright` (offline SW E2E)** | Fast builds, deterministic CI gates, and verifiable latency & safety histograms. |

---

## 9. Canonical AI Model Registry (`M-01` to `M-10`)

- **`M-01` `YOLO11s-RoadMOI-INT8` (`yolo11n.onnx` bundled in MVP):** Real-time Indian vehicle/rider/pedestrian + fire/rollover detection (`UVH-26` + `CADP` + `CCD`), `5.1–14.7 ms` edge / `<8 ms` GPU.
- **`M-02` `KinematicHomography-Kalman` & `M-02b` `DashcamCrashNet` (`dashcam_crash_net.onnx`):** Deterministic physics + ego-compensated optical-flow $\Delta v$, ejection distance, and `MOI` severity regressor (`47.1%` `8/17` 5-fold OOF recall on `58` real `Australian_Roads_Dashcam_Driving` clips).
- **`M-03` `CrashAudioIMU-1DTCN-INT8` (`22.6 KB` / `22,604 B` `crash_imu_tcn.onnx`):** Multi-modal smartphone/beacon crash vs. South-Asian pothole/drop classifier (`STRIDE` + `warstad11/pothole` + physics-synthetic crashes), **`0/797` (`0.0%`) unique real negative FPR**, `97.8%` synthetic crash recall (real-world crash IMU recall unmeasured).
- **`M-04` `Gemini-2.5-Flash-Multimodal` (via `google-adk 2.17.1` & `google-genai 3.11.1` on Vertex AI `asia-south1`):** Secondary multi-frame crash verification, obscured scene reasoning (entrapment/hazmat placard reading), and structured ER pre-arrival summary generation.
- **`M-05` `ATLS-Clinical-FSM + TraumaAcuity-Calibrated-GBM`:** Deterministic LangGraph ATLS triage state machine + Shock-Index / `ISS` tier probability scorer (`heuristic_v0` closed-form in MVP; `MIMIC-IV-ED v2.2` LightGBM in Phase-2).
- **`M-06` `Sarvam-Saaras-Bulbul + Bhashini-IITM-Voice`:** Low-latency Odia, Tamil, and Hindi ASR/TTS (`Bhashini/IITM/TTS` + Sarvam `Bulbul v2`), backed by `4.89 MB` 64-WAV deterministic ATLS prompt bank (`0.0%` LLM medical text generation).
- **`M-07` `PP-OCRv4-ANPR-India` (`RapidOCR` ONNX + Indian RTO FSM):** Cropped license-plate recognizer for hit-and-run `VAHAN` / `MVAF` insurance bucket lookup (`<15 ms`).
- **`M-08` `CapacitatedSurvivalSolver-Rust`:** Deterministic constrained non-linear survival-probability maximizer over corridor travel-time + live `CoERS TPL` + `e-RaktKosh` capacity (`<4 ms` budget, `~4 µs` mean).
- **`M-09` `CompetingRisksTraumaHazardEngine`:** Closed-form competing-risks Golden-Hour survival curve (`0..90 min`: airway hypoxia, hemorrhage, TBI herniation) + Shock-Index / MTP telemetry (`POST /api/v1/ml/survival-curve`).
- **`M-10` `HawkesCorridorStagingEngine`:** Spatiotemporal Hawkes-process crash intensity + `p`-median greedy `108` ambulance staging optimizer across the `96 km` NH-16 corridor (`POST /api/v1/ml/corridor-staging`).

---

## 10. Top Risks & Pre-Mortem Mitigations (`R-01` to `R-12`)

- **`R-01` (Clinical Safety):** LLM hallucinates dangerous trauma advice (e.g., *"remove motorcycle helmet"* on cervical spine injury) → *Mitigation:* Outbound first-aid instructions are **100% locked to pre-verified deterministic ATLS Opus audio/text nodes**; LLMs NEVER free-generate medical instructions.
- **`R-02` (Clinical Routing):** Nearest `TPL` Level-1 centre is 50 mins away while victim has immediate airway obstruction → *Mitigation:* Hard **Two-Tier "8-Min Stabilize-and-Roll" Constraint** routes airway/exsanguination emergencies to a 10-min `PM-RAHAT` stabilization CHC *while holding the ALS ambulance at the bay door*.
- **`R-03` (Operational Staleness):** Hospitals forget to update live bed/CT availability → *Mitigation:* Zero manual portals; 1-tap 8-hour nursing shift WhatsApp/PWA heartbeat + automatic capacity decrement on `108` drop-offs & SHA-audited diversion clicks.
- **`R-04` (Vision Failure - Rule 02 Honesty):** Night high-beam glare, dense monsoon rain, or zero-CCTV rural stretches degrade vision recall → *Mitigation:* Multi-cue temporal persistence (`>6s` post-impact carriageway stall), automatic fallback to `AIS-140` / smartphone `IMU+Acoustic` / 2G-SMS triggers, and full transparent failure-envelope reporting in `README.md`.
- **`R-05` (Fraud / Abuse):** Colluding actors stage fake crashes for ₹1.5L `PM-RAHAT` + ₹25k `Rah-Veer` → *Mitigation:* Requires $\ge 2$ orthogonal physical entropy proofs (`RTSP/AIS-140/IMU + 112 Cell-LAC + 108 geo-signed arrival`) + hospital surgeon major-trauma `TMS 2.0` sign-off in RFC 6962 Merkle chain.
- **`R-06` (Privacy / DPDP):** Bystander fears police tracking or victim video leaks → *Mitigation:* On-edge in-RAM face/plate redaction, `DPDP Sec 7(f)` emergency log with auto-purge, and `Ed25519` Zero-PII `Rah-Veer` tokens where police `eDAR` only sees `H(pk_B)`.
- **`R-07` (Connectivity):** Rural highway 4G blackout at 2:00 AM → *Mitigation:* Service-Worker offline PWA + 160-byte GSM 2G SMS payload + BLE/LoRa store-carry-forward relay.
- **`R-08` (False Alarms):** Potholes or dropped phones spam `112` → *Mitigation:* Pre-impact kinetic ride-harmonic filter + velocity-collapse check + 15-second `105 dB` local voice/tap cancel window (`<0.1%` FPR).
- **`R-09` (Signal Safety):** AI traffic preemption causes cross-traffic collision → *Mitigation:* Sends bounded `GREEN_EXTENSION_REQUEST` to municipal `ATCS` PLC controller, which enforces hardware conflict-monitor yellow/all-red interlocks.
- **`R-10` (Judge Reproducibility - Rule 03):** Judge lacks GCP credentials or live highway RTSP camera → *Mitigation:* Single-command `just demo` / `docker compose up --build -d` boots the complete local stack (`DPI_ADAPTER_MODE=sandbox_local`) with 6 bundled real `Australian_Roads_Dashcam_Driving` clips, NH-16 Balugaon–Cuttack `OSM` corridor seed (`18` `HFR` hospitals, `12` ambulances, `30` `Rakshaks`), and zero API keys required!
- **`R-11` (Unstop Submission Gate):** Locked Google Drive link or missing Idea Card disqualifies entry → *Mitigation:* All 4 Unstop `#1849206` deliverables verified in Incognito window (`Anyone with link -> Viewer`), loose `README.md` placed alongside `chakadola_repo.zip`.
- **`R-12` (Regulatory SaMD):** CDSCO Medical Device classification risk → *Mitigation:* Positioned as operational EMS dispatch & WHO/ATLS standard-protocol communication aid with mandatory CMO/EMT human-in-the-loop authority (`MEDICAL_DEVICE.md`).

---

## 11. Explicit Non-Goals (Scope Discipline)

1. **NOT a historical accident-analytics heatmap dashboard** for ministry bureaucrats - CoERS's `Sanjaya` and Odisha's `RATH` already own post-mortem crash visualization; CHAKADOLA feeds them from the live `0–60 minute` operational loop.
2. **NOT an ungrounded medical diagnosis chatbot** - zero free-form LLM diagnostic prescriptions.
3. **NOT a cryptocurrency or gas-fee blockchain** - uses zero-cost, sub-millisecond Rust `RFC 6962` `SHA-256` Merkle trees and `Ed25519` cryptographic signatures compliant with Indian `BSA 2023 Section 63`.

---

## 12. CoERS Road Safety Hackathon 2027 Rule Compliance Summary (Permitted vs. Forbidden)

| Rule / FAQ | Official CoERS Requirement | CHAKADOLA Compliance Status |
| :--- | :--- | :--- |
| **FAQ #10 & #15 (Permitted Tech & Datasets)** | *"Free to use suitable programming languages, frameworks, AI/ML models, open-source tools, and hardware technologies... publicly available datasets, open-source libraries, and pre-trained models, provided proper credits and licences are maintained."* (Google Cloud, Vertex AI, Gemini, ADK, LangGraph, Rust, Sarvam/Bhashini are **100% PERMITTED**!) | **100% Compliant:** Every bundled dataset (`Australian_Roads_Dashcam_Driving`, `STRIDE`, `warstad11/pothole`, `OSM`), Phase-2 reference dataset (`CADP`, `CCD`, `UVH-26`, `MIMIC-IV-ED`), & model (`YOLO11n`, `M-02b DashcamCrashNet`, `M-03 1D-TCN`, `PP-OCRv4`, `Gemini 2.5 Flash`) credited with exact license in `NOTICE.md`, `README.md` & `DATASETS_AND_CLIPS_MANIFEST.md`. |
| **Rule 01 (Originality & Attribution)** | Build original work and credit every dataset, model, library, and source. | **100% Compliant:** Original Rust + ADK + LangGraph architecture; automated `NOTICE.md` & bibliography. |
| **Rule 02 (Radical Failure Honesty)** | *"State your accuracy and where it fails, including at night, in rain and on rural roads. Do not inflate or invent results."* | **100% Compliant:** Dedicated Night / Monsoon Rain / Fog / Rural Dead-Zone benchmark & failure-mode matrix baked into `AI_EVALS.md`, `README.md` Section 6, and Pitch Slide 5. |
| **Rule 03 (100% Repo Demonstrability)** | *"Everything shown in your video must run from your repository."* | **100% Compliant:** Zero Figma mockups; `just demo` runs the exact live RTSP kinematics, voice triage, `TPL` router, and `PM-RAHAT` Merkle flow recorded in the 2-min (`20s-70s-30s`) video. |
| **Rule 04 & 05 (Real-World Pilot & Theme Fit)** | Show who deploys/runs it post-pilot; state exact theme & protected road users. | **100% Compliant:** Named buyers (Odisha Health & IT Dept / `EMAS-108` / STA `Rakshak` / MoRTH `PM-RAHAT` / Motor TP Insurers), Theme 03, protecting all crash victims (especially rural 2W/highway trauma). |
