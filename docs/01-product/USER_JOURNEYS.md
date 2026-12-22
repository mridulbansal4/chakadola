# End-to-End User Journeys & Failure-Mode Flows - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (ଚକାଡୋଳା) · Owner: Clinical Systems & Service Design Lead · Status: Final v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PRD](./PRD.md) · [PERSONAS](./PERSONAS.md) · [USER_STORIES](./USER_STORIES.md) · [UI_SPEC](../02-design/UI_SPEC.md) · [ARCHITECTURE](../03-engineering/ARCHITECTURE.md)

---

## 1. The Master Golden-Hour Comparison: Legacy 58-Min Double-Transfer Tragedy vs. CHAKADOLA 24-Min Definitive Rescue

To illustrate why every component of CHAKADOLA (`ଚକାଡୋଳା`) is essential, we trace an authentic, recurring **NH-16 Tangi–Khordha–Bhubaneswar** nighttime hit-and-run crash involving all five personas (`P-01` through `P-05`):
- **Incident Anchor:** `11:32 PM` on NH-16 near Tangi median cut. **Debasis Behera (`P-05`)**, age `26`, riding a 125cc motorcycle, is side-swiped by a speeding commercial container truck (`Δv = 51 km/h`), sustaining closed severe TBI (`GCS 6`) and active lower-limb arterial hemorrhage.

### 1.1 Current-State Journey (Without CHAKADOLA - `58–118 Min` Double-Transfer + `24h` `PM-RAHAT` Timeout + Police Harassment)

```mermaid
sequenceDiagram
    autonumber
    participant P05 as P-05 Victim (Unconscious in Verge)
    participant P01 as P-01 Bikash (Dhaba Owner)
    participant P02 as P-02 Santosh (108 Ambulance)
    participant PHC as Nearest PHC (No CT / No O-Neg)
    participant P03 as P-03 Dr. Ipsita (Tertiary ER / TMS 2.0)
    participant P04 as P-04 Insp. Patra (PS eDAR)

    Note over P05: T+00m: Hit-and-run impact (GCS 6, femoral bleed). Phone cracked in pocket, 2G-only verge.
    P05--xP01: Lies unseen in dark ditch for 14 mins
    Note over P01: T+14m: Passing trucker alerts dhaba; Bikash runs out
    P01->>P02: T+17m: Dials 108/112; spends 5 mins explaining highway landmark
    Note over P01,P05: T+17m–34m: Fearful of neck injury & police blame, Bikash watches bleeding unchecked
    P02->>P05: T+34m: 108 arrives; loads hypotensive victim
    Note over P01: Constable later records Bikash's name/phone/address; Bikash abandons ₹25k Rah-Veer claim out of court fear
    P02->>PHC: T+43m: Euclidean CAD drops victim at nearest PHC (6 km away)
    Note over PHC: No working CT scanner, no neurosurgeon, 0 units O-Neg blood!
    PHC->>P02: T+43m–70m: 27-min Odisha secondary referral delay + paperwork
    P02->>P03: T+92m (58m post-pickup): Arrives unannounced at Tertiary ER after urban signal gridlock
    Note over P03: Cold ER scramble (18m for CT/Blood); Golden Hour missed -> Severe brain herniation / Mortality
    P03->>P04: T+105m: TMS 2.0 requests Police eDAR crash verification (24h/48h clock starts)
    Note over P04: Overloaded night shift; Beat IO cannot visit 30 km crash site next day
    P04--xP03: T+24h01m: TMS 2.0 AUTO-TIMEOUT (19.3% national failure) -> ₹1.5L Cashless Cover REVOKED!
```

### 1.2 Future-State Journey (With CHAKADOLA - `24-Min` Definitive CT/OT Admission + `3-Min` `PM-RAHAT` Unlock + Zero-PII `Rah-Veer`)

```mermaid
sequenceDiagram
    autonumber
    participant Edge as RTSP (F-01) + AIS-140 (F-02) + Mobile 2G (F-03)
    participant Core as CHAKADOLA Rust + ADK/LangGraph Core
    participant P01 as P-01 Bikash (Rakshak PWA)
    participant P02 as P-02 Santosh (108 ALS + ATCS)
    participant P03 as P-03 Dr. Ipsita (Tertiary TPL ER)
    participant P04 as P-04 Insp. Patra (SHO eDAR Card)

    Note over Edge: T+00s: Truck AIS-140 Alert 13/19 (<1.8ms) + Fuel-Pump RTSP Δv=51km/h + ANPR (<3.5s)
    Edge->>Core: API-01 + API-02 (Faces blurred in RAM per F-14; DPDP Sec 7(f) logged)
    Core->>P01: T+08s: R-tree dispatches nearest Rakshak (450m) with zero-login PWA link (F-04)
    Core->>Core: T+09s: Rust Solver (<4ms, F-06) skips unequipped PHC; selects Tertiary TPL ER (CT UP + 4u O-Neg)
    Core->>P02: T+10s: Dispatches 108 ALS with pre-verified TPL target route
    Core->>P03: T+11s: 15-min ER Pre-Alert + 30-min Ventilator & 2u O-Neg Soft-Lock (F-10)
    Core->>P04: T+12s: Pushes S.O. 2489(E) Multi-Sensor Dossier + VAHAN MVAF Hit-and-Run match (F-07)
    P01->>Core: T+03m10s: Arrives on scene; <18ms Odia Opus ATLS voice guides jaw-thrust & gamcha compression (F-05)
    P04->>Core: T+03m45s: Insp. Patra reviews RTSP+AIS-140 proof & taps 1-Tap eDAR Victim ID Approve (API-11)
    Core->>P03: T+03m46s: PM-RAHAT ₹1,50,000 TURNS GREEN on ER Console (0% timeout risk!)
    P02->>P01: T+11m: 108 ALS arrives; EMT scans Bikash's dynamic QR -> Zero-PII Ed25519 PoA minted (F-08)
    P02->>Core: T+21m: Enters urban 300m geofence -> ATCS flushes 4 traffic junctions green (F-12)
    P02->>P03: T+24m: Direct roll-in to pre-warmed CT + Neurosurgery OT with O-Neg blood waiting!
    Core->>Core: T+24m05s: Appends T4 Merkle leaf & mints BSA 2023 Sec 63 PDF (F-09) + Sanjaya GeoJSON (F-15)
```

---

## 2. Per-Persona Journey Maps, Emotional Curves & Moments of Truth

### 2.1 `P-01` (Bikash Swain - *Rakshak* / Good Samaritan) Journey & Emotional Curve

```mermaid
journey
    title P-01 Bikash Swain: Current State vs. CHAKADOLA Platinum-10 Experience
    section 1. Crash Awareness
      Hear distant crash / wait for passerby (Legacy): 2: P-01
      Instant <15s CHAKADOLA loud Odia alert + 450m pin (Future): 5: P-01
    section 2. First-Aid Intervention
      Panic over helmet & arterial bleeding alone (Legacy): 1: P-01
      <18ms Odia Opus ATLS coach + 72px YES/NO buttons (Future): 5: P-01
    section 3. Ambulance Handover & Police Fear
      Constable writes Aadhaar/phone/address on pad (Legacy): 1: P-01
      3-sec EMT QR scan -> Zero-PII Ed25519 token H(pk_B) (Future): 5: P-01
    section 4. ₹25,000 Rah-Veer Reward
      Abandons claim to avoid Thana visits (Legacy): 1: P-01
      Selective cryptographic claim direct to DM/PFMS DBT (Future): 5: P-01
```

- **Moments of Truth (`MoT` for `P-01`):**
  - **`MoT-01` (The First 3 Seconds on Wet Glass):** Bikash taps the alert link with wet fingers. Because `apps/rakshak-pwa` requires **zero login/OTP** and plays the pre-cached Odia Opus prompt (*"ଘବରାଅ ନାହିଁ । ହେଲମେଟ୍ ଖୋଲନ୍ତୁ ନାହିଁ..."* - *"Do not panic. Do NOT remove the helmet..."*) in **`<18 ms`**, his panic immediately converts into focused muscle action.
  - **`MoT-02` (The Zero-PII Handover):** When `108` arrives, nobody asks Bikash's name or mobile number. One `3-second` QR scan flashes a green Odia confirmation tick (`"ଆପଣଙ୍କ ଗୋପନୀୟତା ସୁରକ୍ଷିତ - Rah-Veer Token Saved"`).

---

### 2.2 `P-02` (Santosh Nayak - `108 EMAS` Pilot & EMT) Journey & Emotional Curve

| Phase | Legacy `108` Experience (Emotion: `1/5` Frustrated & Blamed) | CHAKADOLA `108` Experience (Emotion: `5/5` Guided & Empowered) |
| :--- | :--- | :--- |
| **Dispatch (`T+0m`)** | Receives blind text coordinate `"Accident near Tangi"`; zero acuity info. | `#0B0D12` Night-Shift cab tablet shows `Δv = 51 km/h`, `Predicted ISS: CRITICAL`, `Rakshak on scene compressing bleed`. |
| **Destination Choice (`T+11m`)** | Forced by static rule to drop at nearest PHC (`6 km`), knowing PHC has no CT. | Rust solver (`F-06`) pre-authorizes bypass of PHC (`Reason: NO_CT, NO_ONEG`) directly to Tertiary Trauma Bay (`Soft-Lock #SL-904`). |
| **Urban Approach (`T+20m`)** | Trapped behind 40 idling trucks/cars at Rasulgarh red signal for 6 minutes. | `300m` lookahead (`F-12`) requests `ATCS` green extension; intersection flushes clear before ambulance arrives. |
| **ER Bay Roll-In (`T+24m`)** | Argues at ER triage desk for 15 minutes waiting for stretcher/bed release. | Trauma team + `O-Neg` blood already waiting at Bay 2; 30-second digital handover appends `T3` Merkle leaf (`F-09`). |

- **Moment of Truth (`MoT-03`):** Seeing **`HOSPITAL PRE-ACCEPTED · BAY 2 & 2u O-NEG LOCKED (26:14 remaining)`** on his cab tablet *before* pulling onto NH-16 - ending "hospital rejection roulette" forever.

---

### 2.3 `P-03` (Dr. Ipsita Mohanty - Hospital CMO) & `P-04` (Inspector R. K. Patra - Police SHO) Parallel Financial/Clinical Journey

```mermaid
flowchart LR
    subgraph Crash["T+00s: Multi-Sensor Proof"]
        A1["RTSP Δv + ANPR (F-01)"]
        A2["AIS-140 Alert 19 (F-02)"]
        A3["108 GPS Scene Lock"]
    end

    subgraph Dossier["T+12s: Statutory Bridge (F-07)"]
        B1["PMRahatComplianceAgent<br/>S.O. 2489(E) Clauses 6.3–7.9"]
        B2["VAHAN Lookup -> MVAF Bucket:<br/>HIT_AND_RUN_ACCOUNT (₹1.5L)"]
    end

    subgraph Police["T+03m45s: P-04 SHO Action"]
        C1["Insp. Patra opens 1-Tap Card"]
        C2["Verifies ≥2 Physical Proofs<br/>+ Redacted Clip"]
        C3["Taps APPROVE eDAR Victim ID<br/>(90-sec workflow)"]
    end

    subgraph Hospital["T+03m46s–24m: P-03 ER Action"]
        D1["15-Min Pre-Alert Chimes:<br/>Warm OT + Pull 2u O-Neg (F-10)"]
        D2["TMS 2.0 Badge turns GREEN:<br/>₹1,50,000 Cashless Unlocked"]
        D3["Victim enters CT/OT at T+24m<br/>Zero family deposit asked!"]
    end

    A1 & A2 & A3 --> B1 --> B2 --> C1 --> C2 --> C3 --> D2 --> D3
    B1 --> D1 --> D3
```

- **Moments of Truth (`MoT-04` & `MoT-05`):**
  - **`MoT-04` (`P-03` CMO):** Private/tertiary hospital administration sees **`eDAR VICTIM ID VERIFIED · MVAF ₹1,50,000 LOCKED`** *20 minutes before the ambulance even arrives*, eliminating all billing hesitation to open the neurosurgery OT.
  - **`MoT-05` (`P-04` SHO):** Inspector Patra clicks **`Download BSA 2023 Sec 63(4)(c) Certificate`** (`F-09`) and sees an immutable court-grade cryptographic digest proving 3 independent sensors recorded the highway impact - giving him 100% legal confidence to approve `eDAR` from his phone at `11:36 PM`.

---

## 3. Shadow Journeys & Critical Edge-Case Flows (CoERS Rule 02 Radical Honesty)

Real Indian highways fail constantly: `4G` towers drop, hospital CT scanners overheat mid-shift, and victims arrest mid-transit. CHAKADOLA treats these shadow journeys as first-class deterministic state transitions - all interactive in the Judge Replay Simulator (`F-13`).

### 3.1 Edge Case 1 - Rural `4G` Data Blackout (`2G-Only` Ditch / Forest Stretch, `R-07`)
- **Trigger:** Victim (`P-05`) or arriving `Rakshak` (`P-01`) is in a low-lying NH culvert where LTE/4G packet data drops to `0 kbps` (`navigator.onLine == false` or `API-03` `2,500 ms` timeout), leaving only basic `900 MHz` `2G GSM` voice/SMS bars (or zero cellular on Kalinga Ghat).
- **Deterministic Recovery Flow:**
  1. **Offline Detection & Cancel Gate (`F-03`):** `apps/rakshak-pwa` runs `M-03` (`CrashAudioIMU-1DTCN-INT8`) locally in WASM SIMD with zero network dependency. After the 15-second `105 dB` local siren goes uncancelled, the PWA encodes a compact `138-byte` CRC-8 + HMAC-truncated GSM SMS (`CHK1|tunb8k2q|14.8G|49KMH|1766071920|9F3A1C`) and invokes the native `sms:112` / gateway short-code URI (or auto-transmits via `Kavach-Tag` `865 MHz` LoRa to the nearest dhaba `Rakshak-Box` `A7670C` modem per `F-16`).
  2. **100% Offline ATLS Voice Triage (`F-05`):** Service Worker serves all 4 languages of pre-cached Opus ATLS prompts (`<18 ms`) + `72 px` `YES / NO / REPEAT` buttons locally.
  3. **Offline `Ed25519` `Rah-Veer` Handshake (`F-08`):** Bystander's PWA displays the signed QR payload completely offline; the arriving `108` EMT tablet scans and queues the co-signed `E-10` `GoodSamaritanPoAToken` in IndexedDB, syncing automatically to `API-12` as soon as the ambulance climbs back onto `4G` tarmac `2 km` away.

```mermaid
flowchart TD
    A["Crash / Triage in 0-kbps 4G Dead Zone"] --> B{"2G GSM Bars Available?"}
    B -- "Yes (Rural Verge)" --> C["Send 138-Byte CHK1 GSM SMS<br/>to Gateway -> API-03"]
    B -- "No (Zero-Cell Forest Ghat)" --> D["BLE Beacon / 865MHz LoRa Relay<br/>via Passing Vehicle or Rakshak-Box (F-16)"]
    C & D --> E["CHAKADOLA Core Spawns E-01 Incident<br/>& Dispatches 108 ALS"]
    A --> F["Local Service Worker Plays <18ms<br/>Cached Odia Opus ATLS Prompts (F-05)"]
    F --> G["Offline Ed25519 QR Scanned by EMT;<br/>Store-and-Forward Sync on 4G Return (F-08)"]
```

---

### 3.2 Edge Case 2 - Target Hospital CT Scanner Fails Mid-Route (`T+14m` Dynamic Re-Route, `R-03`)
- **Trigger:** `108` ALS ambulance (`P-02`) is `10 minutes` into a `24-minute` run toward Hospital A (Capital / Private Trauma Hospital) with a `GCS 6` TBI patient when Hospital A's CT tube overheats and the shift nurse taps **`CT DOWN`** on CHAKADOLA's 1-Tap Heartbeat (`API-07`, `F-10`).
- **Deterministic Recovery Flow:**
  1. `API-07` writes `ct_functional = false` on `E-05` `HospitalFacilityTPL`, appends a SHA-256 diversion audit leaf to `F-09` (preventing fake "CT down" excuses - all diversions are reportable to the State Health Dept), and immediately releases Soft-Lock `#SL-904`.
  2. Within **`<4 ms`**, `crates/chakadola-router` (`F-06`) re-solves from the ambulance's **live current GPS coordinate**, selects **AIIMS Bhubaneswar** (`CT UP`, `Neurosurgeon On-Call`, `6u O-Neg`, `+4 mins` delta), acquires a fresh 30-minute soft-lock (`API-08`), and pushes an urgent voice + visual route swap (`"HOSPITAL A CT OFFLINE - RE-ROUTED TO AIIMS TRAUMA BAY 1"`) over `API-18` SSE to `P-02` in **`<500 ms` total wall-clock time** - saving `35+ minutes` of wasted arrival and rejection at Hospital A's gate.

---

### 3.3 Edge Case 3 - Uncontrolled Airway Obstruction When Level-1 `TPL` Centre Is `38 Minutes` Away (Two-Tier "8-Minute Stabilize-and-Roll" Pit-Stop, `R-02`)
- **Trigger:** During `F-05` voice triage (or initial EMT pickup), `airway_status == OBSTRUCTED` (blood/vomitus blocking airway, `SpO2 < 85%`) is recorded on a rural stretch `38 minutes` from SCB Medical College Cuttack (`TPL` Level-1), while a `PM-RAHAT`-empanelled Sub-Divisional Hospital / CHC with an airway-capable Medical Officer is `9 minutes` ahead along NH-16.
- **Why Both Naive Extremes Kill:**
  - *Extreme A (Legacy Euclidean):* Dropping the patient permanently at the 9-minute CHC leaves them without a CT scanner or neurosurgeon, triggering Odisha's `27-minute` secondary referral ambulance wait (`total > 85 mins`).
  - *Extreme B (Naive Level-1 Bypass):* Driving straight `38 minutes` with an un-intubated obstructed airway causes hypoxic cardiac arrest at Minute 14.
- **CHAKADOLA's Two-Tier "8-Minute Stabilize-and-Roll" Solution (`F-06`):**
  1. `crates/chakadola-router` sets **both** `pitstop_hfr_id = CHC_TANGI` (`ETA 9m`) **and** `target_hfr_id = SCB_CUTTACK_TRAUMA` (`Definitive Soft-Lock held`).
  2. CHC Tangi receives an urgent **`8-MINUTE AIRWAY PIT-STOP PRE-ALERT`**: the duty MO stands at the ambulance ramp ready for rapid suction / endotracheal intubation / IV Tranexamic Acid (`TXA`).
  3. **Crucial Operational Lock:** Santosh's **`108` ALS ambulance is contractually locked in `PITSTOP_HOLD` (`8:00` countdown) and NEVER released back to the dispatch pool** - eliminating the `27-minute` secondary referral wait and rolling out toward SCB Cuttack at `T+17m` with a secured airway and definitive CT/OT bay pre-warmed.

---

### 3.4 Edge Case 4 - Staged / Collusive Fraud Attempt for ₹1.5L `PM-RAHAT` + ₹25k `Rah-Veer` (`R-05`)
- **Trigger:** Two colluding individuals attempt to fake a midnight road accident claim from an indoor domestic fall by manually hitting SOS on `rakshak-pwa` and generating a `Rah-Veer` QR code without an actual vehicle collision.
- **Deterministic Anti-Fraud Barrier:**
  1. `M-03` (`1D-TCN`) rejects the non-vehicular motion envelope (`no pre-impact >20 km/h ride harmonic + no acoustic crash transient`).
  2. Even if forced via manual emergency call, `PMRahatComplianceAgent` (`F-07`, `F-11`) sees **`<2` orthogonal physical entropy sources** (no `RTSP` `MOI`, no `AIS-140` frame, off-road indoor GPS accuracy drift) and marks the dossier **`MANUAL_IO_INSPECTION_REQUIRED`** - disabling 1-tap `eDAR` auto-readiness and blocking `Rah-Veer` eligibility (`rah_veer_eligible = false`) unless both `108` on-highway pickup AND tertiary surgeon major-trauma `TMS 2.0` admission are cryptographically signed in the `RFC 6962` Merkle chain (`F-09`).
