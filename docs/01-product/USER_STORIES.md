# User Stories & Gherkin Acceptance Backlog (`US-01` to `US-24`) - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (ଚକାଡୋଳା) · Owner: Product Management & QA Engineering Lead · Status: Final v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PRD](./PRD.md) · [PERSONAS](./PERSONAS.md) · [USER_JOURNEYS](./USER_JOURNEYS.md) · [FEATURES](./FEATURES.md) · [TESTING](../03-engineering/TESTING.md) · [BACKLOG](../08-project/BACKLOG.md)

---

## 1. Epic-to-Story-to-Feature Traceability Matrix

Every user story (`US-01` through `US-24`) maps 1:1 to canonical features (`F-01` through `F-16`), personas (`P-01` through `P-05`), API endpoints (`API-01` through `API-18`), and data entities (`E-01` through `E-14`) defined in [PROJECT_BRIEF.md](../00-overview/PROJECT_BRIEF.md).

- **Sizing Scale:** `S` (`≤4` engineering hours) · `M` (`5–10` engineering hours) · `L` (`11–18` engineering hours).

| Epic ID & Name | Story ID | Story Title | Feature | Persona | MoSCoW | Size | Release |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`EP-01` Multi-Sensor Crash Detection** | **`US-01`** | RTSP Crash Kinematics, $\Delta v$ Homography & Hit-and-Run ANPR | `F-01` | `P-05`, `P-03` | Must | `L` | MVP |
| **`EP-01` Multi-Sensor Crash Detection** | **`US-02`** | Multimodal Scene Verification for Entrapment, Fire & False-Alarm Filtering | `F-01` | `P-03`, `P-02` | Must | `M` | MVP |
| **`EP-01` Multi-Sensor Crash Detection** | **`US-03`** | Sub-2ms Rust `AIS-140` `$EPB`/`$PVT` Collision & SOS Packet Ingestion | `F-02` | `P-05`, `P-02` | Must | `M` | MVP |
| **`EP-01` Multi-Sensor Crash Detection** | **`US-04`** | On-Device `1D-TCN` `IMU + Acoustic` Crash Detection with Pothole Rejection | `F-03` | `P-05` | Must | `M` | MVP |
| **`EP-01` Multi-Sensor Crash Detection** | **`US-05`** | Dead-Zone `160-Byte` `2G` GSM SMS & BLE Store-Carry-Forward Cascade | `F-03` | `P-05` | Must | `M` | MVP |
| **`EP-01` Multi-Sensor Crash Detection** | **`US-06`** | `₹690` `Kavach-Tag` 2W Crash Beacon & `₹1,450` `Rakshak-Box` LoRa Relay | `F-16` | `P-05` | Could | `M` | MVP Spec / v1 HW |
| **`EP-02` Platinum-10 Triage & Coaching** | **`US-07`** | `<15s` R-Tree Geo-Mobilization of 3 Nearest Odisha `Rakshaks` (`≤1.5 km`) | `F-04` | `P-01` | Must | `M` | MVP |
| **`EP-02` Platinum-10 Triage & Coaching** | **`US-08`** | `<18ms` Deterministic Opus ATLS Voice First-Aid Coach (Zero Hallucination) | `F-05` | `P-01` | Must | `L` | MVP |
| **`EP-02` Platinum-10 Triage & Coaching** | **`US-09`** | Multilingual Voice Slot Capture & Bloody-Hand `YES/NO/REPEAT` Acuity Scoring | `F-05` | `P-01`, `P-03` | Must | `L` | MVP |
| **`EP-03` Capacitated Golden-Hour Routing** | **`US-10`** | `<4ms` `CoERS TPL` + `e-RaktKosh` Survival-Maximizing Hospital Routing | `F-06` | `P-02`, `P-05` | Must | `L` | MVP |
| **`EP-03` Capacitated Golden-Hour Routing** | **`US-11`** | Two-Tier "8-Minute Airway Stabilize-and-Roll" CHC Pit-Stop Constraint | `F-06` | `P-02`, `P-05` | Must | `M` | MVP |
| **`EP-03` Capacitated Golden-Hour Routing** | **`US-12`** | 15-Minute ER Kinematic Pre-Alert & 30-Minute Trauma-Bay + Blood Soft-Lock | `F-10` | `P-03` | Must | `M` | MVP |
| **`EP-03` Capacitated Golden-Hour Routing** | **`US-13`** | 1-Tap 8-Hour Nursing Shift `TPL` Heartbeat & Instant Mid-Route Re-Routing | `F-10` | `P-03`, `P-02` | Must | `S` | MVP |
| **`EP-03` Capacitated Golden-Hour Routing** | **`US-14`** | `300m` `ATCS` Green-Corridor Preemption & CoERS `VEERA` Extrication Trigger | `F-12` | `P-02` | Should | `M` | MVP |
| **`EP-04` Cashless, Zero-PII & Legal Trust** | **`US-15`** | Auto-Drafted `S.O. 2489(E)` `PM-RAHAT` Dossier & `VAHAN` `MVAF` Bucket Routing | `F-07` | `P-03`, `P-05` | Must | `L` | MVP |
| **`EP-04` Cashless, Zero-PII & Legal Trust** | **`US-16`** | 90-Second 1-Tap Police SHO `eDAR Victim ID` Sign-Off & `T+18h` Escalation | `F-07` | `P-04` | Must | `M` | MVP |
| **`EP-04` Cashless, Zero-PII & Legal Trust** | **`US-17`** | Offline `Ed25519` EMT-to-Bystander `Rah-Veer` QR Handshake with Zero `eDAR` PII | `F-08` | `P-01`, `P-02` | Must | `M` | MVP |
| **`EP-04` Cashless, Zero-PII & Legal Trust** | **`US-18`** | Selective Cryptographic `Rah-Veer` ₹25,000 Claim Verification for DM / `PFMS` | `F-08` | `P-01` | Must | `S` | MVP |
| **`EP-04` Cashless, Zero-PII & Legal Trust** | **`US-19`** | `RFC 6962` `SHA-256` Merkle Audit Chain & `BSA 2023 Sec 63(4)(c)` PDF Export | `F-09` | `P-04`, `P-03` | Must | `M` | MVP |
| **`EP-04` Cashless, Zero-PII & Legal Trust** | **`US-20`** | In-RAM Face/Plate Privacy Blur & `DPDP Act 2023 Sec 7(f)` Vital-Interest Ledger | `F-14` | `P-05`, `P-01` | Must | `M` | MVP |
| **`EP-05` Agentic Command & CoERS Ecosystem** | **`US-21`** | Coordinated Google ADK + LangGraph Multi-Agent Command Co-Pilot over SSE | `F-11` | `P-03`, `P-04` | Must | `L` | MVP |
| **`EP-05` Agentic Command & CoERS Ecosystem** | **`US-22`** | Split-Screen Live Judge Replay ("Euclidean 58m vs. CHAKADOLA 24m Proof") | `F-13` | Judge / Ops | Must | `L` | MVP |
| **`EP-05` Agentic Command & CoERS Ecosystem** | **`US-23`** | Interactive Chaos Fault Injection (4G Cut, CT Breakdown, Airway Arrest) | `F-13` | Judge / Ops | Must | `M` | MVP |
| **`EP-05` Agentic Command & CoERS Ecosystem** | **`US-24`** | Post-Incident `MOI`-to-Outcome GeoJSON Sink for CoERS `Sanjaya` & Odisha `RATH` | `F-15` | CoERS / STA | Should | `S` | MVP |

---

## 2. Detailed User Stories & Gherkin Acceptance Criteria

### Epic 1 (`EP-01`): Multi-Sensor Zero-Blindspot Crash Detection (`F-01`, `F-02`, `F-03`, `F-16`)

#### `US-01` - RTSP Crash Kinematics, $\Delta v$ Homography & Hit-and-Run ANPR
- **Mapped Feature:** `F-01` · **Models:** `M-01`, `M-02`, `M-07` · **Endpoint:** `API-01` · **Entities:** `E-01`, `E-02` · **Priority:** `Must` · **Estimate:** `L`
- **Story:** *As an unconscious highway crash victim (`P-05`) and receiving trauma CMO (`P-03`), I want nearby fuel-station or highway RTSP cameras to automatically detect vehicle collisions, compute impact $\Delta v$ and rider ejection kinematics, and capture fleeing offending license plates so that rescue begins within seconds and ER teams know the exact Mechanism of Injury (`MOI`).*
```gherkin
Feature: F-01 RTSP Crash Kinematics and MOI Extraction
  Scenario: High-energy motorcycle-truck collision detected on roadside RTSP stream
    Given an active H.264 RTSP or CADP benchmark video stream ingested by services/vision-moi
    When YOLO11s-RoadMOI-INT8 (M-01) and ByteTrack detect a sudden trajectory intersection with IPM homography delta_v_kmh >= 25.0 followed by >5 seconds of carriageway stall
    Then the pipeline blurs all bystander faces in RAM before disk write
    And extracts offending_vrn_anpr via PP-OCRv4-ANPR-India (M-07) if visible
    And POSTs an E-02 KinematicMOIEvidence payload to /api/v1/ingest/rtsp-moi (API-01) within 3.5 seconds
    And sets predicted_iss_tier to "SEVERE" or "CRITICAL" based on delta_v_kmh, ejection_flag, and rollover_flag
```

#### `US-02` - Multimodal Scene Verification for Entrapment, Fire & False-Alarm Filtering
- **Mapped Feature:** `F-01` (`+ F-11`) · **Model:** `M-04` · **Endpoint:** `API-01` · **Priority:** `Must` · **Estimate:** `M`
- **Story:** *As an `108` EMT (`P-02`) and ER CMO (`P-03`), I want a secondary multimodal AI verifier (`Gemini 2.5 Flash`) to inspect redacted pre/post-impact keyframes for cabin entrapment, fire/smoke, or non-crash false positives (e.g., parked broken-down lorry) so that hydraulic extrication (`VEERA`) is only mobilized for genuine crashes.*
```gherkin
Feature: F-01 Secondary Multimodal Crash Verification
  Scenario: Multimodal verifier confirms vehicle rollover and cabin entrapment
    Given an E-02 candidate crash trigger with 4 face-redacted pre/post-impact keyframes
    When CrashVerificationAgent invokes Gemini-2.5-Flash-Multimodal (M-04) on Vertex AI asia-south1 (or deterministic local verifier when FF_GEMINI_LIVE_VERIFY=false)
    Then it returns structured JSON confirming is_genuine_crash=true, entrapment_flag=true, fire_smoke_flag, and a 3-bullet clinical MOI summary within 2.2 seconds
    And suppresses dispatch if the frames depict a voluntary roadside stop with zero impact deformation
```

#### `US-03` - Sub-2ms Rust `AIS-140` `$EPB`/`$PVT` Collision & SOS Packet Ingestion
- **Mapped Feature:** `F-02` · **Endpoint:** `API-02` · **Entities:** `E-01`, `E-03` · **Priority:** `Must` · **Estimate:** `M`
- **Story:** *As a commercial vehicle occupant or highway victim struck by an `AIS-140`-equipped truck (`P-05`), I want CHAKADOLA's Rust ingestor to parse Odisha STA `AIS-140` emergency, tilt/collision, and harsh-deceleration + battery-cut packets in under 2 milliseconds so that severe crashes trigger emergency response even when the driver is knocked unconscious.*
```gherkin
Feature: F-02 Rust AIS-140 High-Throughput Collision Ingestion
  Scenario: Harsh deceleration followed by tilt or main battery disconnect triggers automatic crash incident
    Given crates/chakadola-ingestor is listening on /api/v1/ingest/ais140 (API-02)
    When a valid Odisha STA AIS-140 packet arrives with Alert ID 10 ($EPB) OR Alert ID 13 (harsh brake) followed within 4 seconds by Alert ID 19 (rollover/tilt) or Alert ID 3 (battery disconnect at speed=0)
    Then the packet is parsed, checksum-validated, deduplicated, and stored as E-03 AIS140PacketLog in p99 < 1.8 milliseconds
    And an E-01 CrashIncident is created or merged with co-located RTSP triggers within a 150-meter, 30-second spatiotemporal window
```

#### `US-04` - On-Device `1D-TCN` `IMU + Acoustic` Crash Detection with Pothole Rejection
- **Mapped Feature:** `F-03` · **Model:** `M-03` · **Endpoint:** `API-03` · **Priority:** `Must` · **Estimate:** `M`
- **Story:** *As a lone two-wheeler commuter (`P-05`), I want my phone's zero-install PWA to fuse accelerometer/gyroscope kinematics and crash acoustics locally in WASM while rejecting Indian potholes and accidental phone drops - and give me a 15-second loud siren cancel window - so `112`/`108` is alerted only when I am genuinely incapacitated.*
```gherkin
Feature: F-03 On-Device IMU + Acoustic Crash Detection and Pothole Filter
  Scenario: Indian pothole spike while riding continues is rejected without false alarm
    Given apps/rakshak-pwa is running CrashAudioIMU-1DTCN-INT8 (M-03) over DeviceMotion and WebAudio spectral features
    When the phone experiences a 6.5g vertical pothole impulse followed by continued >15 km/h vehicular vibration harmonics
    Then M-03 classifies crash_probability < 0.15 and emits zero emergency alerts

  Scenario: Genuine high-G impact with acoustic crunch and post-impact stillness triggers 15s countdown
    Given M-03 detects peak_g >= 8.0g coupled with metallic acoustic impulse and 4 seconds of velocity collapse
    When the 15-second 105 dB high-contrast cancel overlay is NOT dismissed by tap or voice "CANCEL"
    Then apps/rakshak-pwa dispatches an E-01 trigger payload to /api/v1/ingest/mobile-sos (API-03)
```

#### `US-05` - Dead-Zone `160-Byte` `2G` GSM SMS & BLE Store-Carry-Forward Cascade
- **Mapped Feature:** `F-03` · **Endpoint:** `API-03` · **Risk:** `R-07` · **Priority:** `Must` · **Estimate:** `M`
- **Story:** *As a rural two-wheeler rider lying in a `4G`-dead highway ditch (`P-05`), I want my phone to automatically degrade from HTTPS to a compact `160-byte` `2G` GSM SMS and BLE beacon when mobile data fails so that my GPS coordinates and crash severity still reach CHAKADOLA.*
```gherkin
Feature: F-03 Offline 2G-SMS and BLE Transport Cascade
  Scenario: HTTPS POST fails in rural 4G dead zone and falls back to compact 2G SMS payload
    Given an uncancelled mobile crash trigger in apps/rakshak-pwa
    When navigator.onLine is false OR POST /api/v1/ingest/mobile-sos times out after 2500 milliseconds
    Then the PWA encodes a <=140-character CRC-protected CHK1|<geohash8>|<peak_g>|<delta_v>|<ts>|<hmac6> GSM SMS payload
    And invokes the sms: emergency gateway URI plus local BLE emergency advertisement packet
```

#### `US-06` - `₹690` `Kavach-Tag` 2W Crash Beacon & `₹1,450` `Rakshak-Box` LoRa Relay
- **Mapped Feature:** `F-16` · **Endpoint:** `API-03` · **Priority:** `Could` · **Estimate:** `M`
- **Story:** *As a rural motorcyclist riding without a smartphone or through zero-cellular forest ghats (`P-05`), I want an ultra-low-cost `₹690` `ESP32-C3 + SX1262 865 MHz LoRa` crash beacon on my bike that relays crash alerts up to `4 km` to a dhaba/petrol-pump `Rakshak-Box` so no dead zone leaves me stranded.*
```gherkin
Feature: F-16 Kavach-Tag LoRa Hardware Spec and Protocol Compatibility
  Scenario: LoRa crash frame received by Rakshak-Box parses cleanly on API-03
    Given a 48-byte binary CHK1 LoRa packet defined in hardware/kavach-tag firmware
    When the Rakshak-Box A7670C gateway forwards the frame to /api/v1/ingest/mobile-sos (API-03)
    Then API-03 validates the CRC-16 and device HMAC signature and spawns an E-01 CrashIncident identically to a smartphone SOS
```

---

### Epic 2 (`EP-02`): Platinum-10 Community Mobilization & Zero-Hallucination Voice ATLS Triage (`F-04`, `F-05`)

#### `US-07` - `<15s` R-Tree Geo-Mobilization of 3 Nearest Odisha `Rakshaks` (`≤1.5 km`)
- **Mapped Feature:** `F-04` · **Endpoint:** `API-06` · **Entities:** `E-01`, `E-09` · **Priority:** `Must` · **Estimate:** `M`
- **Story:** *As a certified Odisha `Rakshak` running a highway dhaba (`P-01`), I want to receive an immediate alert with a zero-login magic link whenever a crash happens within `1.5 km` of my stall so I can reach the victim within the Platinum 10 Minutes without wasting time on login screens.*
```gherkin
Feature: F-04 Sub-Second Spatial Rakshak Dispatch
  Scenario: Nearest 3 active Rakshaks within 1.5 km are mobilized with zero-install link
    Given an active E-01 CrashIncident at NH-16 Tangi chainage
    When POST /api/v1/incidents/{incident_id}/rakshak-dispatch (API-06) executes over the rstar R-tree of E-09 RakshakResponder nodes
    Then the 3 nearest active Rakshaks within 1.5 km (or 3.0 km rural fallback) are selected in <500 milliseconds
    And clicking the signed magic link loads apps/rakshak-pwa directly into the incident's Odia triage view with zero OTP, password, or Play Store install
```

#### `US-08` - `<18ms` Deterministic Opus ATLS Voice First-Aid Coach (Zero Hallucination)
- **Mapped Feature:** `F-05` · **Models:** `M-05`, `M-06` · **Risk:** `R-01` · **Priority:** `Must` · **Estimate:** `L`
- **Story:** *As a stressed roadside Good Samaritan (`P-01`), I want CHAKADOLA to speak clear, pre-verified trauma surgeon instructions in Odia (or Tamil, Hindi, English) starting in under 18 milliseconds - explicitly warning me not to pull off a full-face helmet and showing how to compress severe bleeding - so an AI never hallucinates harmful medical advice.*
```gherkin
Feature: F-05 Zero-Hallucination Deterministic Outbound ATLS Audio
  Scenario: Bystander opens triage or asks unsafe helmet removal question
    Given P-01 opens apps/rakshak-pwa in Odia (or-IN) on a noisy highway
    When the ClinicalTriageFSM (M-05) enters Step 1 (Scene & Cervical Spine Safety) OR P-01 asks "Should I remove his tight helmet and give water?"
    Then the PWA plays the pre-cached, medically signed Opus audio prompt in <18 milliseconds from Service Worker storage
    And strictly instructs NOT to remove the helmet (unless active fire or airway vomiting) and NOT to give oral fluids
    And 0 characters of free-form LLM-generated medical treatment text or TTS are emitted
```

#### `US-09` - Multilingual Voice Slot Capture & Bloody-Hand `YES/NO/REPEAT` Acuity Scoring
- **Mapped Feature:** `F-05` · **Models:** `M-05`, `M-06` · **Endpoint:** `API-04` · **Entity:** `E-04` · **Priority:** `Must` · **Estimate:** `L`
- **Story:** *As a bloody-handed `Rakshak` (`P-01`), I want to answer 4 simple triage questions either by speaking naturally in Odia/Tamil/Hindi or tapping giant `72 px` `YES / NO / REPEAT` buttons so that CHAKADOLA computes a calibrated clinical shock/acuity vector (`E-04`) for the ambulance and ER without making me type.*
```gherkin
Feature: F-05 Hands-Free Multilingual Triage Slot Capture and Acuity Vector
  Scenario: Bystander reports unconsciousness and spurting leg bleed in Odia
    Given P-01 is in an active ATLS triage session for incident_id
    When P-01 speaks in Odia via Sarvam Saaras v3 / Bhashini (M-06) OR taps the >=72px buttons indicating gcs_proxy_unconscious=true and hemorrhage_severe=true
    Then POST /api/v1/incidents/{incident_id}/triage/voice (API-04) persists E-04 TriageAssessment
    And M-05 updates shock_index_est and syndromic_vector=["TBI_SEVERE", "HEMORRHAGE_MAJOR"]
    And triggers an immediate F-06 trauma route verification within 400 milliseconds
```

---

### Epic 3 (`EP-03`): Capacitated Golden-Hour Trauma Routing, ER Soft-Lock & Green Corridor (`F-06`, `F-10`, `F-12`)

#### `US-10` - `<4ms` `CoERS TPL` + `e-RaktKosh` Survival-Maximizing Hospital Routing
- **Mapped Feature:** `F-06` · **Model:** `M-08` · **Endpoints:** `API-05`, `API-09` · **Entities:** `E-05`, `E-06`, `E-08` · **Priority:** `Must` · **Estimate:** `L`
- **Story:** *As a `108` ambulance pilot (`P-02`) carrying a severe TBI and hemorrhagic shock victim (`P-05`), I want CHAKADOLA's Rust solver to match the patient's injury vector against live `CoERS TPL` capabilities (`CT`, `Neurosurgeon`, `Ventilator`) and `e-RaktKosh` `O-Negative` blood units in under 4 milliseconds so we bypass unequipped PHCs and eliminate double-transfer deaths.*
```gherkin
Feature: F-06 Capacitated TPL + e-RaktKosh Survival Routing
  Scenario: Severe TBI + Hemorrhage victim bypasses unequipped nearest PHC for CT + O-Neg ready centre
    Given incident_id has syndromic_vector=["TBI_SEVERE", "HEMORRHAGE_MAJOR"] and airway_status="PATENT"
    And Nearest_PHC (7 mins away) has ct_functional=false and o_neg_prbc_units=0
    And Tertiary_Trauma_Hospital (22 mins away) has ct_functional=true, neurosurgeon_on_call=true, icu_ventilators_free=2, and o_neg_prbc_units=4 via API-09
    When POST /api/v1/incidents/{incident_id}/route (API-05) runs CapacitatedSurvivalSolver-Rust (M-08)
    Then it returns E-08 RoutingDecision in p99 < 4.0 milliseconds selecting Tertiary_Trauma_Hospital
    And populates bypass_reasons for Nearest_PHC with ["NO_FUNCTIONAL_CT", "NO_NEUROSURGEON", "ZERO_ONEG_PRBC"]
    And reports survival_prob_chakadola > survival_prob_euclidean
```

#### `US-11` - Two-Tier "8-Minute Airway Stabilize-and-Roll" CHC Pit-Stop Constraint
- **Mapped Feature:** `F-06` · **Model:** `M-08` · **Endpoint:** `API-05` · **Risk:** `R-02` · **Priority:** `Must` · **Estimate:** `M`
- **Story:** *As an `108` EMT (`P-02`), when my patient has an acute obstructed airway and the nearest Level-1 `TPL` neurosurgery center is `>20 minutes` away, I want CHAKADOLA to insert an authorized 8-minute airway-stabilization pit-stop at an en-route `PM-RAHAT` CHC while holding my ALS ambulance at the door so the patient neither suffocates en route nor suffers a 27-minute referral wait.*
```gherkin
Feature: F-06 Two-Tier 8-Minute Airway Stabilize-and-Roll Pit-Stop
  Scenario: Obstructed airway 36 minutes from Level-1 TPL centre triggers 8-minute CHC pit-stop
    Given incident_id has airway_status="OBSTRUCTED" and syndromic_vector=["TBI_SEVERE"]
    And definitive Level-1 TPL centre is 36 minutes away while PM-RAHAT CHC_Tangi with airway MO is 8 minutes en route
    When POST /api/v1/incidents/{incident_id}/route (API-05) executes
    Then E-08 sets stabilize_pitstop_hfr="CHC_Tangi" (hold_limit_minutes=8) AND selected_optimal_hfr="SCB_Cuttack"
    And places the assigned E-07 AmbulanceUnit into PITSTOP_RETENTION_LOCK so it cannot be reassigned during the 8-minute airway stabilization
```

#### `US-12` - 15-Minute ER Kinematic Pre-Alert & 30-Minute Trauma-Bay + Blood Soft-Lock
- **Mapped Feature:** `F-10` · **Endpoint:** `API-08` · **Entities:** `E-05`, `E-08` · **Priority:** `Must` · **Estimate:** `M`
- **Story:** *As a receiving Hospital CMO (`P-03`), I want an audible 15-minute pre-arrival trauma card showing impact $\Delta v$, ATLS shock vector, and live `108` ETA - paired with an automatic 30-minute soft-lock on 1 ventilator bay and 2 `O-Negative` blood units - so my OT and blood bank are warm before the stretcher arrives.*
```gherkin
Feature: F-10 ER Pre-Alert and 30-Minute Resource Soft-Lock
  Scenario: Routing assignment places 30-minute soft-lock and alerts ER console
    Given F-06 selects hospital hfr_id for incident_id
    When POST /api/v1/hospitals/{hfr_id}/pre-alert (API-08) is invoked
    Then icu_ventilators_free is soft-decremented by 1 with soft_lock_expires_at = now + 30 minutes
    And the Hospital ER Console (apps/web/hospital) receives a real-time SSE event via API-18 within <100 milliseconds displaying delta_v_kmh, syndromic_vector, blood crossmatch alert, and live ambulance ETA
```

#### `US-13` - 1-Tap 8-Hour Nursing Shift `TPL` Heartbeat & Instant Mid-Route Re-Routing
- **Mapped Feature:** `F-10` · **Endpoint:** `API-07` · **Risk:** `R-03` · **Priority:** `Must` · **Estimate:** `S`
- **Story:** *As an ER CMO or shift nurse (`P-03`), I want to update my hospital's live `TPL` status (`ALL GREEN / CT DOWN / ICU FULL`) in a single 2-second tap so no ambulance brings a head-injury patient to a broken CT scanner - and any en-route ambulance is automatically diverted within 1 second.*
```gherkin
Feature: F-10 One-Tap Shift TPL Heartbeat and Dynamic Ambulance Diversion
  Scenario: Hospital taps CT DOWN while TBI ambulance is en route
    Given AmbulanceUnit AMB-108-KHD is en route to Hospital_A carrying a TBI_SEVERE patient
    When P-03 taps "CT DOWN" triggering POST /api/v1/hospitals/Hospital_A/tpl-heartbeat (API-07) with ct_functional=false
    Then E-05 is updated, a SHA-256 diversion audit leaf is appended to F-09, and Hospital_A's soft-lock is released
    And F-06 automatically recomputes a new optimal CT-ready hospital and pushes the updated route to AMB-108-KHD via API-18 in <500 milliseconds
```

#### `US-14` - `300m` `ATCS` Green-Corridor Preemption & CoERS `VEERA` Extrication Trigger
- **Mapped Feature:** `F-12` · **Endpoint:** `API-15` · **Entities:** `E-07`, `E-14` · **Risk:** `R-09` · **Priority:** `Should` · **Estimate:** `M`
- **Story:** *As an `108` ALS ambulance pilot (`P-02`), I want urban traffic junctions `300 meters` ahead of my ambulance to receive bounded green-extension requests - and CoERS `VEERA` extrication units to auto-dispatch when cabin entrapment is detected - so we shave off fatal urban gridlock and entrapment minutes.*
```gherkin
Feature: F-12 ATCS Green-Corridor Signal Lease and VEERA Dispatch
  Scenario: Ambulance enters 300m junction approach geofence
    Given AmbulanceUnit AMB-108-KHD is in active CRITICAL transport approaching Junction JUNC-RASULGARH-01 (<350m)
    When POST /api/v1/corridor/preempt (API-15) is triggered
    Then an E-14 GreenCorridorSignalLease is issued with ttl_seconds <= 45 respecting PLC conflict-monitor interlocks
    And if incident entrapment_flag or fire_smoke_flag is true, an E-07 unit of class "VEERA" is concurrently dispatched
```

---

### Epic 4 (`EP-04`): Statutory `PM-RAHAT` Cashless Pre-Auth, Zero-PII `Rah-Veer` & Court-Grade Trust (`F-07`, `F-08`, `F-09`, `F-14`)

#### `US-15` - Auto-Drafted `S.O. 2489(E)` `PM-RAHAT` Dossier & `VAHAN` `MVAF` Bucket Routing
- **Mapped Feature:** `F-07` · **Endpoint:** `API-10` · **Entity:** `E-11` · **Priority:** `Must` · **Estimate:** `L`
- **Story:** *As a Hospital `PM-RAHAT` Nodal Officer (`P-03`), I want CHAKADOLA to automatically compile a statutory `S.O. 2489(E)` Provisional Crash Evidence Dossier - including multi-sensor proof hashes, PostGIS police-station jurisdiction mapping, and `VAHAN` insurer / Hit-and-Run `MVAF` account classification - within 2 seconds of hospital routing so cashless pre-authorization starts immediately.*
```gherkin
Feature: F-07 Automated PM-RAHAT S.O. 2489(E) Pre-Auth Dossier Generation
  Scenario: Hit-and-run crash with ANPR or unknown vehicle is mapped to MVAF bucket and jurisdictional PS
    Given an E-01 CrashIncident with >=2 verified sensor/responder proofs and an assigned PM-RAHAT empanelled hospital
    When POST /api/v1/pm-rahat/preauth (API-10) executes
    Then an E-11 PMRahatPreAuthCase is created with cap_inr=150000, exact jurisdiction_ps_code via PostGIS polygon lookup, mvaf_account_bucket in ["INSURED", "HIT_AND_RUN", "UNINSURED"], and deadline_24h_48h_utc
    And schedules automated T+6h Circle Inspector and T+18h District Collector escalation timers
```

#### `US-16` - 90-Second 1-Tap Police SHO `eDAR Victim ID` Sign-Off & `T+18h` Escalation
- **Mapped Feature:** `F-07` · **Endpoint:** `API-11` · **Entity:** `E-11` · **Priority:** `Must` · **Estimate:** `M`
- **Story:** *As a jurisdictional Police SHO (`P-04`), I want to review multi-sensor crash proof (`RTSP` redacted clip, `AIS-140` frame, `108` GPS pickup, Merkle hash) on my phone and issue a cryptographically signed `eDAR Victim ID` in one tap so genuine crash victims never lose their ₹1.5-Lakh `PM-RAHAT` cashless cover to the 24-hour timeout cliff.*
```gherkin
Feature: F-07 One-Tap Police SHO eDAR Victim ID Approval
  Scenario: Police SHO approves multi-sensor crash dossier in under 90 seconds
    Given an open E-11 PMRahatPreAuthCase with >=2 orthogonal physical crash proofs visible on apps/web/police
    When Inspector Patra (P-04) taps "APPROVE & LINK eDAR VICTIM ID" invoking POST /api/v1/pm-rahat/{case_id}/police-approve (API-11)
    Then edar_victim_id and police_verified_at are recorded, T4 Merkle leaf is appended, and Hospital Console (P-03) immediately updates PM-RAHAT ₹1,50,000 status to "CASHLESS_UNLOCKED" via API-18
```

#### `US-17` - Offline `Ed25519` EMT-to-Bystander `Rah-Veer` QR Handshake with Zero `eDAR` PII
- **Mapped Feature:** `F-08` · **Endpoint:** `API-12` · **Entity:** `E-10` · **Risk:** `R-06` · **Priority:** `Must` · **Estimate:** `M`
- **Story:** *As a Good Samaritan bystander (`P-01`), I want the arriving `108` EMT (`P-02`) to scan a locally generated `Ed25519` QR code on my phone so that my life-saving intervention is cryptographically recorded on `eDAR` as an anonymous public-key hash `H(pk_B)` - exposing zero name, phone number, or address to the local police station.*
```gherkin
Feature: F-08 Zero-PII Ed25519 Good Samaritan Proof-of-Assistance Handshake
  Scenario: Arriving 108 EMT scans bystander's offline QR code at crash scene
    Given apps/rakshak-pwa generated an ephemeral Ed25519 keypair (pk_B, sk_B) in local browser storage with zero PII fields collected
    When the 108 EMT scans the bystander's QR code within 300 meters of incident_id and calls POST /api/v1/rah-veer/poa-handshake (API-12)
    Then crates/chakadola-crypto verifies proximity and mints E-10 GoodSamaritanPoAToken storing ONLY ephemeral_pubkey_hash = SHA256(pk_B) and emt_ed25519_sig
    And inspecting the SQL row and police eDAR payload confirms 0 bytes of bystander name, mobile number, or address
```

#### `US-18` - Selective Cryptographic `Rah-Veer` ₹25,000 Claim Verification for DM / `PFMS`
- **Mapped Feature:** `F-08` · **Endpoint:** `API-13` · **Entity:** `E-10` · **Priority:** `Must` · **Estimate:** `S`
- **Story:** *As a Good Samaritan (`P-01`), once the hospital certifies major trauma admission, I want to prove ownership of my anonymous `PoA` token using a cryptographic signature directly to the District Magistrate / STA `PFMS` portal so I receive my ₹25,000 `Rah-Veer` reward via Direct Benefit Transfer without ever visiting a police station.*
```gherkin
Feature: F-08 Selective Zero-PII Rah-Veer Claim Verification
  Scenario: Eligible bystander signs DM/PFMS challenge using local sk_B
    Given E-10 GoodSamaritanPoAToken has rah_veer_eligible=true following hospital major-trauma confirmation
    When P-01 signs the claim challenge nonce with local sk_B and submits pk_B + signature to POST /api/v1/rah-veer/verify-claim (API-13)
    Then crates/chakadola-crypto verifies SHA256(pk_B) == ephemeral_pubkey_hash and Ed25519_Verify(pk_B, nonce, sig) == true in <1 millisecond
    And marks the token ready for District Magistrate PFMS ₹25,000 disbursement while rejecting any replay or invalid signature
```

#### `US-19` - `RFC 6962` `SHA-256` Merkle Audit Chain & `BSA 2023 Sec 63(4)(c)` PDF Export
- **Mapped Feature:** `F-09` · **Endpoint:** `API-14` · **Entity:** `E-12` · **Risk:** `R-05` · **Priority:** `Must` · **Estimate:** `M`
- **Story:** *As a Police SHO (`P-04`), `NAFU` fraud auditor, or `MACT` tribunal officer, I want every incident lifecycle event hashed into an append-only `RFC 6962` Merkle ledger and downloadable as a statutory **Bharatiya Sakshya Adhiniyam (`BSA`) 2023 Section 63(4)(c)** certificate PDF so staged-crash fraud is mathematically defeated and electronic evidence is court-admissible.*
```gherkin
Feature: F-09 RFC 6962 Merkle Proof and BSA 2023 Section 63 PDF Generation
  Scenario: Auditor fetches inclusion proof and statutory BSA Section 63 certificate
    Given incident_id has recorded T0_CRASH, T1_TRIAGE, T2_EMT_POA, T3_ER_SOFTLOCK, and T4_EDAR_APPROVE leaves in E-12 MerkleAuditLeaf
    When GET /api/v1/incidents/{incident_id}/merkle-proof (API-14) is requested
    Then it returns a verifiable RFC 6962 SHA-256 inclusion path, Ed25519 signed tree head, and a downloadable Typst-rendered BSA 2023 Section 63(4)(c) Part A & Part B PDF certificate in <50 milliseconds
```

#### `US-20` - In-RAM Face/Plate Privacy Blur & `DPDP Act 2023 Sec 7(f)` Vital-Interest Ledger
- **Mapped Feature:** `F-14` · **Entity:** `E-13` · **Risk:** `R-06` · **Priority:** `Must` · **Estimate:** `M`
- **Story:** *As an unconscious crash victim (`P-05`) and roadside bystander (`P-01`), I want non-involved faces and plates blurred in RAM before storage and every emergency data processing step logged under **DPDP Act 2023 Section 7(f)** with an auto-purge schedule and post-stabilization `ABDM` consent handover so emergency rescue never turns into mass surveillance.*
```gherkin
Feature: F-14 DPDP Section 7(f) Vital-Interest Ledger and Edge Redaction
  Scenario: Crash incident invokes DPDP Sec 7(f) emergency basis with scheduled purge
    Given an E-01 CrashIncident is created for an incapacitated victim
    When evidence frames and clinical triage records are processed
    Then non-involved faces are Gaussian-redacted in RAM prior to object storage write
    And an E-13 DPDPEmergencyLog record is persisted with legal_basis="DPDP_SEC_7F_MEDICAL_EMERGENCY" and auto_purge_scheduled_at = invoked_at + 72 hours
```

---

### Epic 5 (`EP-05`): Multi-Agent Command Orchestration, Judge Replay Simulator & CoERS Ecosystem Sink (`F-11`, `F-13`, `F-15`)

#### `US-21` - Coordinated Google ADK + LangGraph Multi-Agent Command Co-Pilot over SSE
- **Mapped Feature:** `F-11` · **Models:** `M-04`, `M-05` · **Endpoint:** `API-18` · **Priority:** `Must` · **Estimate:** `L`
- **Story:** *As an emergency command operator or ER CMO (`P-03`), I want CHAKADOLA's Google ADK (`v2.17.1`) and LangGraph (`v1.3.4`) multi-agent orchestrator to asynchronously enrich crash verification, clinical triage state, and `PM-RAHAT` statutory compliance over a `<5 ms` Rust SSE event bus without ever blocking sub-4ms Rust ambulance routing.*
```gherkin
Feature: F-11 Asynchronous ADK + LangGraph Multi-Agent Command Bus
  Scenario: Hot-path Rust routing completes immediately even when cloud LLM is throttled
    Given FF_GEMINI_LIVE_VERIFY is toggled off or simulated with 5000ms artificial network delay
    When a new AIS-140 or RTSP crash arrives
    Then crates/chakadola-ingestor and crates/chakadola-router still emit initial dispatch and TPL routing over GET /api/v1/stream/events (API-18) in <10 milliseconds
    And services/agent-orchestrator streams verified LangGraph clinical and PM-RAHAT enrichment events asynchronously as each checkpoint completes
```

#### `US-22` - Split-Screen Live Judge Replay ("Euclidean 58m vs. CHAKADOLA 24m Proof")
- **Mapped Feature:** `F-13` · **Endpoint:** `API-17` · **Risk:** `R-10` · **Priority:** `Must` · **Estimate:** `L`
- **Story:** *As a CoERS Hackathon Judge or State Health Secretary, I want a 1-click split-screen replay simulator running real `CADP` crash clips on the real NH-16 Bhubaneswar–Cuttack `OSM` network that compares Legacy Euclidean `108` (`58-min` double-transfer + `24h` `PM-RAHAT` timeout) against CHAKADOLA (`24-min` definitive CT/OT + `3-min` `PM-RAHAT` unlock) using live backend code.*
```gherkin
Feature: F-13 Live Split-Screen Euclidean vs CHAKADOLA Replay Simulator
  Scenario: Judge triggers NH-16 Tangi Severe TBI + Hemorrhage replay scenario
    Given the judge clicks "Run NH-16 Tangi Scenario" on apps/web/simulator calling POST /api/v1/simulator/replay (API-17)
    When the live vision-moi, chakadola-router, and agent-orchestrator pipelines execute
    Then the Left Pane renders the Euclidean path (Nearest PHC drop -> 27m referral lag -> 58m arrival + 24h PM-RAHAT timeout)
    And the Right Pane renders the live CHAKADOLA path (Rakshak <15s alert -> TPL+e-RaktKosh bypass -> 24m CT/OT arrival + 3m PM-RAHAT ₹1.5L unlock) with live computed survival probability gain
```

#### `US-23` - Interactive Chaos Fault Injection (4G Cut, CT Breakdown, Airway Arrest)
- **Mapped Feature:** `F-13` · **Endpoints:** `API-07`, `API-17` · **Priority:** `Must` · **Estimate:** `M`
- **Story:** *As a CoERS Hackathon Judge testing **Rule 02 & Rule 03** resilience, I want interactive fault-injection toggles inside the simulator (`Simulate 4G Blackout`, `Break Hospital CT Mid-Route`, `Inject Airway Obstruction`) so I can verify live that CHAKADOLA gracefully switches to `2G` SMS, diverts mid-route in `<500 ms`, or inserts an 8-minute CHC stabilization pit-stop.*
```gherkin
Feature: F-13 Interactive Chaos Fault Injection
  Scenario: Judge injects mid-route CT scanner breakdown during live replay
    Given an active replay simulation on apps/web/simulator with 108 ambulance en route to Target_Hospital_1
    When the judge clicks "Inject Fault: Target CT Scanner Down"
    Then API-07 fires live, crates/chakadola-router recomputes in <4ms, and the MapLibre trajectory visibly re-routes to Backup_TPL_Hospital with an audited Merkle leaf
```

#### `US-24` - Post-Incident `MOI`-to-Outcome GeoJSON Sink for CoERS `Sanjaya` & Odisha `RATH`
- **Mapped Feature:** `F-15` · **Endpoint:** `API-16` · **Priority:** `Should` · **Estimate:** `S`
- **Story:** *As an IIT Madras CoERS `Sanjaya` researcher or Odisha STA `RATH` highway engineer, I want CHAKADOLA to export anonymized RFC 7946 GeoJSON linking crash kinematics ($\Delta v$, rollover, ejection) with clinical Golden-Hour outcomes so we can prioritize barrier/culvert engineering fixes by actual physiological lethality rather than raw crash counts.*
```gherkin
Feature: F-15 Sanjaya and RATH Compatible MOI GeoJSON Export
  Scenario: Analyst exports corridor MOI-to-Clinical-Outcome GeoJSON
    Given >=1 completed E-01 CrashIncident records exist in PostGIS
    When GET /api/v1/export/sanjaya-geojson (API-16) is called
    Then it returns valid RFC 7946 FeatureCollection GeoJSON containing chainage_nh, delta_v_kmh, rollover_flag, ejection_flag, predicted_iss_tier, golden_hour_met, and tpl_gap_minutes
    And contains 0 victim, bystander, or vehicle-owner PII fields
```
