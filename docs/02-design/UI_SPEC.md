# UI SPECIFICATION - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (ଚକାଡୋଳା) · Competition: IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop `#1849206`, Theme 03) · Owner: Principal Design Systems & Indic UX Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../MAP.md) · [DESIGN.md](../../DESIGN.md) · [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PRD](../01-product/PRD.md) · [DESIGN_SYSTEM](./DESIGN_SYSTEM.md) · [ACCESSIBILITY](./ACCESSIBILITY.md) · [LOCALIZATION](./LOCALIZATION.md) · [API_SPEC](../03-engineering/API_SPEC.md) · [FRONTEND](../03-engineering/FRONTEND.md)

---

## 1. Global Application Topology & Routing Matrix

CHAKADOLA ships two tightly synchronized, 100% repo-runnable web applications (**CoERS Rule 03** - `just demo` boots all 7 screens locally with zero external Figma/mock dependencies):

```mermaid
flowchart TD
    subgraph PWA["apps/rakshak-pwa (Vite 6 + React 19 Offline Service Worker)"]
        S2["Screen 2: /i/:incidentId & /sos\nRakshak & Bystander Bloody-Hand Platinum-10 PWA"]
        S3["Screen 3: /cab/:unitId\n108 Ambulance Cab TPL & 8-Min Pit-Stop Navigator (#0B0D12)"]
    end

    subgraph WEB["apps/web (Next.js 15.1 App Router + Gemini 288px Shell)"]
        S1["Screen 1: /command\nUnified Golden-Hour Command Shell (MapLibre + RTSP MOI)"]
        S4["Screen 4: /er/:hfrId\nHospital ER Trauma Desk & 1-Tap TPL Shift Heartbeat"]
        S5["Screen 5: /sho/verify/:caseId (Slide-Over Drawer & Standalone)\nPolice SHO 90s 1-Tap eDAR <-> PM-RAHAT Verifier"]
        S6["Screen 6: /ledger/:incidentId & /rah-veer/claim\nGood Samaritan Zero-PII Rah-Veer & BSA Sec 63 Explorer"]
        S7["Screen 7: /replay\nJudge Split-Screen Simulator (58m Death vs. 24m Save)"]
    end

    SSE["API-18: Rust SSE Operational Bus (<5 ms Fan-Out)"]
    SSE <--> S1 & S2 & S3 & S4 & S5 & S6 & S7
```

| Screen | Route Path | Target Persona | Default Theme Mode | Primary Viewport Breakpoints | Core Latency SLO |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Screen 1** | `/command` (`apps/web`) | State `112` / `108` CAD & CoERS Ops | Day Civic (`#FCFCFC`) | `1280×800`, `1440×900`, `1920×1080` | `<5 ms` SSE frame update |
| **Screen 2** | `/i/:incidentId` (`apps/rakshak-pwa`) | `P-01` `Rakshak` / Bystander (`P-05` SOS) | Day Civic (`#FCFCFC` AAA) | `360×800`, `390×844` (1-hand thumb) | `<18 ms` local Opus prompt |
| **Screen 3** | `/cab/:unitId` (`apps/rakshak-pwa`) | `P-02` `108` Pilot & EMT | **Night-Command (`#0B0D12`)** | `768×1024`, `1024×600` (cab landscape) | `<4 ms` `TPL` route solve |
| **Screen 4** | `/er/:hfrId` (`apps/web`) | `P-03` Hospital CMO & Shift Nurse | Day Civic / Night Auto | `1280×800` workstation + `390×844` shift PWA | `<120 ms` `TPL` heartbeat |
| **Screen 5** | `/sho/verify/:caseId` (`apps/web`) | `P-04` Jurisdictional Police SHO | Day Civic (`#FCFCFC`) | `480px` drawer on desktop / `360×800` mobile | `<90 s` human review to seal |
| **Screen 6** | `/ledger/:incidentId` (`apps/web`) | `P-01` Bystander, DM/PFMS, MACT Court | Day Civic (`#FCFCFC`) | `360×800` mobile claim / `1280×800` audit | `<0.3 ms` Merkle verify |
| **Screen 7** | `/replay` (`apps/web`) | IITM CoERS & PanIIT Odisha Jury | Day Civic (`#FCFCFC`) | `1280×800`, `1440×900` projector | `60 FPS` deterministic sync |

---

## 2. Screen 1 - Unified Golden-Hour Command Shell (`/command`)

### 2.1 Operational Purpose & Feature Binding
- **Purpose:** Single-screen cyber-physical nerve center fusing roadside RTSP crash kinematics (`F-01`), `AIS-140` `$EPB` vehicle packets (`F-02`), `Rakshak` mobilization (`F-04`), survival-optimal `CoERS TPL` + `e-RaktKosh` routing (`F-06`), and `ADK 2.17.1` multimodal co-pilot commands (`F-11`).
- **Entities & APIs:** `E-01` (`CrashIncident`), `E-02` (`KinematicMOIEvidence`), `E-05` (`HospitalFacilityTPL`), `E-08` (`RoutingDecision`) · `API-01`, `API-02`, `API-05`, `API-06`, `API-18`.

### 2.2 ASCII Layout Wireframe (`1440 × 900` Desktop Viewport)

```text
+-------------------------------+-----------------------------------------------------------------------+
|  (O) CHAKADOLA  ଚକାଡୋଳା       |  NH-16 Bhubaneswar-Cuttack-Khordha Mesh        [or|ta|hi|en] [Night]  |
|  Golden-Hour Trauma OS        |  3 Sensors Live · asia-south1 4.1ms · Rule 02 Honest Envelope: Clear  |
|                               +-----------------------------------------------------------------------+
|  ( * Active incidents     2 ) |                                            +-------------------------+|
|  (   108 & VEERA fleet   14 ) |      [MapLibre GL JS 4.7 Vector Mesh]      | RTSP MOI Feed: KM 214+4 ||
|  (   CoERS TPL hospitals 18 ) |                                            | +---------------------+ ||
|  (   PM-RAHAT 24h queue   3 ) |         (X) Khordha DHH [Bypassed: CT Down]| | [2W Rider Ejected]  | ||
|  (   Merkle & BSA ledger    ) |            .                               | | dv: 54 km/h | 8.2 G | ||
|  (   Judge split replay     ) |           . (dashed gray 11m)              | | Faces/Plates Blurred| ||
|                               |          .                                 | +---------------------+ ||
|  Live Incident Queue          |     ((O)) INC-2027-0109 [Tangi-Khordha]    | P1 TBI + Hemorrhage     ||
|  +-------------------------+  |          \                                 | Conf: 0.94 (Night Dry)  ||
|  | [P1] INC-2027-0109      |  |           \=======> (4px Indigo #4250D5)   +-------------------------+|
|  | NH-16 KM 214+400  03:42 |  |            \                                                          |
|  | 2W Ejection · dv 54km/h |  |             * Rakshak Bikash (420m · En route)                        |
|  | 108-OD02-14 -> AIIMS    |  |              \                                                        |
|  +-------------------------+  |               +---> [TPL-1] AIIMS Bhubaneswar (ETA 18m · Surv 84.2%)  |
|  | [P2] INC-2027-0108      |  |                     [CT UP] [Neuro] [O-Neg: 4u Locked] [PM-RAHAT OK]  |
|  | Rasulgarh Flyover 19:10 |  |                                                                       |
|  +-------------------------+  |     +-----------------------------------------------------------+     |
|                               |     | ((Mic)) Ask ADK Co-Pilot or trigger NH-16 CADP clip...    |     |
|  DPDP Sec 7(f) Guard: Active  |     |         ( Replay Tangi P1 ) ( Open SHO Dossier ) [Send]   |     |
|  288px --bg-canvas-warm       |     +-----------------------------------------------------------+     |
+-------------------------------+-----------------------------------------------------------------------+
```

### 2.3 Component Tree & Tailwind v4 Token Mapping
- `CommandWorkspaceLayout` (`grid grid-cols-[288px_minmax(0,1fr)] h-dvh bg-canvas text-ink`)
  - `ProductShellRail` (`C-03` · `bg-canvas-warm px-4 py-5 flex flex-col justify-between`)
    - `BrandHeader` (`ChakadolaEyeMark` + `font-serif text-2xl tracking-[-0.025em]` + Odia subtitle)
    - `NavPillStack` (`rounded-pill h-11 px-4 text-sm font-medium`; active: `bg-surface border border-hairline text-indigo`)
    - `LiveIncidentFeedList` (`HairlineBentoCard` `C-04` · `rounded-bento border border-hairline bg-surface p-3.5`)
  - `OperationalMapStage` (`relative minmax(0,1fr) overflow-hidden`)
    - `TopTelemetryBar` (`bg-[var(--bg-glass-chrome)] backdrop-blur-xl border-b border-hairline h-14 px-6 flex items-center justify-between`)
    - `TraumaVectorMap` (`MapLibre GL JS 4.7` canvas + `BypassedHospitalPin` + `OptimalTPLRouteLine` + `RakshakRadiusRing`)
    - `RTSPKinematicMOIHUD` (`C-07` · `absolute top-18 right-6 w-96 rounded-bento border border-hairline bg-surface p-4`)
    - `TPLDecisionOverlayCard` (`C-08` + `C-09` · `absolute bottom-24 right-6 w-96 rounded-bento border border-hairline bg-surface p-4`)
    - `GeminiCommandOmnibox` (`C-02` · `absolute bottom-5 left-1/2 -translate-x-1/2 h-16 w-full max-w-[760px] rounded-[32px] border border-hairline bg-[var(--bg-glass-chrome)] backdrop-blur-xl px-5`)

### 2.4 All 5 Runtime States
1. **`Empty` (`Zero Active Crashes`):** `ChakadolaEyeMark` outer ring rests in calm `--border-hairline` (`#E6E6E6`). Center map shows all 18 NH-16 `ABDM HFR` hospitals with live green/amber `TPL` capability dots and a quiet pill banner: *"Watching 64 km NH-16 corridor · 18 HFR hospitals synced · Trigger a verified CADP simulation clip below."*
2. **`Loading/Streaming` (`T0+0.4s Multi-Sensor Correlation`):** RTSP HUD (`C-07`) renders subtle tonal pulse (`bg-surface-subtle`) while `YOLO11s` (`M-01`) streams bounding boxes and `ADK CrashVerificationAgent` (`M-04`) streams verification tokens into a tabular mono chip (`Verifying kinematics... 14 ms`).
3. **`Offline/2G-SMS` (`Command WAN Degraded`):** Top status pill shifts to `--state-p2-urgent` (`Local PostGIS + OSRM Edge Cache Active · Inbound GSM SMS Gateway Listening`), continuing full routing over local `PMTiles` and `OSRM` without GCP internet dependency.
4. **`Error/Fallback` (`Rule 02 Low-Visibility Camera Glare / Monsoon Rain`):** RTSP HUD displays explicit failure-honesty banner: *"Optical MOI confidence 0.41 (heavy rain glare) · Switched primary trigger to AIS-140 $EPB impact frame + 112 Cell-LAC."* Zero silent failure or fabricated confidence.
5. **`Success/Merkle-Sealed` (`Golden-Hour Loop Locked`):** Incident card displays `--state-rahat-sealed` (`#0F766E`) badge: *"Rakshak on scene (3m 10s) · 108 routed to AIIMS Trauma Bay 2 · PM-RAHAT ₹1,50,000 pre-auth sealed (`#8f3c...a91b`)."*

### 2.5 Locked UI Copy & Analytics Events
- **Omnibox Placeholder:** `"Ask CHAKADOLA Co-Pilot, query hospital O-Neg stock, or replay NH-16 crash scenario..."`
- **Primary Action Pills:** `"Dispatch 3 nearest Rakshaks"`, `"Open SHO eDAR approval"`, `"Replay split comparison"` (`#9DD2FF` Gemini Sky pill).
- **Analytics Events Fired:**
  - `command.incident_detected` `{ incident_id, trigger_sources: ["rtsp_moi", "ais140_epb"], delta_v_kmh, solve_ms }`
  - `command.route_committed` `{ incident_id, bypassed_hfr_id, bypass_reason, selected_hfr_id, survival_gain_pct }`
  - `command.omnibox_invoked` `{ input_modality: "voice" | "text" | "quick_chip", intent_class, latency_ms }`

---

## 3. Screen 2 - `Rakshak` & Bystander Bloody-Hand Platinum-10 Mobile PWA (`/i/:incidentId`)

### 3.1 Operational Purpose & Feature Binding
- **Purpose:** Zero-install, zero-login mobile PWA (`apps/rakshak-pwa`) opened in `<1.2s` from a `Rakshak` alert or roadside QR/SOS (`F-03`, `F-04`). Delivers deterministic, zero-hallucination ATLS voice coaching (`F-05`, `R-01`) via big **`64×64px+` bloody-hand pills** and mints an offline **Zero-PII `Ed25519` `Rah-Veer` ₹25,000 Proof-of-Assistance QR** (`F-08`).
- **Entities & APIs:** `E-04` (`TriageAssessment`), `E-09` (`RakshakResponder`), `E-10` (`GoodSamaritanPoAToken`) · `API-03`, `API-04`, `API-06`, `API-12`.

### 3.2 ASCII Layout Wireframe (`360 × 800` Budget Android Portrait)

```text
+------------------------------------------+
| (O) CHAKADOLA   [ଓଡ଼ିଆ v]   [108 En Route]|
| Protected by Good Samaritan Law · 0 PII  |
+------------------------------------------+
| 108 ALS Ambulance ETA: 08:14  (KM 214+4) |
| [=======>                         ] 420m |
+------------------------------------------+
|  Step 2 of 4 · Stop severe bleeding      |
|  +------------------------------------+  |
|  |     [ 2px Vector Pictogram: ]      |  |
|  |     [ Two Hands Pressing    ]      |  |
|  |     [ Cloth on Limb Wound   ]      |  |
|  +------------------------------------+  |
|                                          |
|  ରକ୍ତ ଜୋରରେ ବାହାରୁଛି କି?                  |
|  Is blood spurting or soaking clothes?   |
|  Keep helmet ON. Press clean cloth hard. |
|                                          |
|  (( |||l||l||| Speaking Odia · 0% LLM )) |
+------------------------------------------+
|  +-----------------+  +---------------+  |
|  |   ହଁ / Yes      |  |   ନା / No     |  |  <-- 68px tall
|  |  (Severe bleed) |  |  (No bleed)   |  |      9999px pills
|  +-----------------+  +---------------+  |      16px gap
|                                          |
|  +------------------------------------+  |
|  |  ପୁଣି କୁହନ୍ତୁ · Repeat audio       |  |  <-- 64px tall
|  +------------------------------------+  |
|  +-----------------+  +---------------+  |
|  |  Call 108 Free  |  | Show ₹25k QR  |  |  <-- 64px tall
|  +-----------------+  +---------------+  |
+------------------------------------------+
```

### 3.3 Component Tree & Tailwind v4 Token Mapping
- `RakshakFieldShell` (`min-h-dvh max-w-md mx-auto bg-canvas text-ink flex flex-col justify-between p-4 select-none`)
  - `GoodSamaritanShieldBar` (`rounded-bento bg-surface-subtle border border-hairline px-3.5 py-2 flex items-center justify-between text-xs`)
  - `AmbulanceLiveETAPill` (`rounded-pill bg-surface border border-hairline px-4 py-2.5 font-telemetry tabular-nums`)
  - `DeterministicATLSCard` (`C-06` · `rounded-showcase border border-hairline bg-surface p-5 my-2 flex-1 flex flex-col justify-between`)
    - `StepProgressDots` (`4` segments, active `--accent-indigo`)
    - `HighContrastMedicalSVG` (`w-28 h-28 mx-auto stroke-[2px]`)
    - `DualScriptClinicalInstruction` (`text-[22px] font-semibold leading-[1.70]` in Odia/Tamil/Hindi + `15px` secondary English)
    - `HandsFreeVoiceWaveformPill` (`rounded-pill bg-gemini-sky text-black px-4 py-2 flex items-center gap-2` - listens for spoken *"Haan / Naa / Aama / Illai / Yes / No"*)
  - `BloodyHandActionGrid` (`grid grid-cols-2 gap-4 pt-2`)
    - `BloodyHandTriagePill` (`C-05` · `min-h-[68px] rounded-pill bg-p1 text-white text-lg font-semibold active:scale-[0.97]`) - *"ହଁ / Yes"*
    - `BloodyHandTriagePill` (`C-05` · `min-h-[68px] rounded-pill bg-action text-white text-lg font-semibold active:scale-[0.97]`) - *"ନା / No"*
    - `RepeatAudioPill` (`col-span-2 min-h-[64px] rounded-pill bg-surface-chip border border-hairline text-ink font-medium`)
    - `Direct108CallPill` (`min-h-[64px] rounded-pill border border-p1 text-p1 font-semibold` -> `tel:108`)
    - `ZeroPIIRahVeerQRTrigger` (`min-h-[64px] rounded-pill bg-[var(--state-rahat-surface)] text-[var(--state-rahat-ink)] font-semibold` -> opens `C-13`)

### 3.4 All 5 Runtime States
1. **`Empty` (`Pre-Crash Standby / Rakshak Home`):** Displays a single calm screen with two `68px` pills: *"Report highway crash now"* (`#DC2626`) and *"Test offline Odia/Tamil voice pack (7.4 MB Ready)"*, plus local `IMU+Acoustic` crash-guard status (`F-03`, including the **15-second `105 dB` cancel slider** if a hard bump triggers `M-03`).
2. **`Loading/Streaming` (`Voice Slot Capture`):** Outbound ATLS instruction plays **instantly in `<18 ms`** from Workbox-cached Opus audio (`Tier 1`, zero spinner!). While capturing spoken reply via `Sarvam Saaras v3` / `Bhashini` (`Tier 2`), the Sky-Blue waveform pill pulses smoothly without blocking the `Yes / No` touch buttons.
3. **`Offline/2G-SMS` (`Rural NH-16 Dead Zone - R-07`):** `Offline2GSMSBanner` (`C-18`) pins at top: *"No 4G data · Offline voice coach active · Tap to send 1-tap 2G SMS to 112"*. Tapping launches pre-encoded `sms:112?body=CHAKADOLA:P1:20.0842,85.6148:BLEED:H8F3A` (`148 bytes`) while local `IndicConformer-600M` / touch buttons complete all 4 ATLS steps and generate the offline `Ed25519` QR (`tweetnacl`).
4. **`Error/Fallback` (`Noisy Highway Truck Horn / Unclear Speech`):** After `3.5s` of low-SNR audio (`SNR < 4 dB`), voice capture gracefully yields without nagging: *"Highway noise is loud - tap the big Yes or No button below with your knuckle or thumb."*
5. **`Success/Merkle-Sealed` (`108 EMT Arrived & Scanned QR`):** Transitions to `ZeroPIIEd25519QRCard` (`C-13`) confirmed in `--state-rahat-sealed`: *"Handover signed by 108-OD02-14 · Token `#poa_94c1...e204` saved to your phone · Zero name/phone given to police · Eligible for ₹25,000 Rah-Veer DBT."*

### 3.5 Locked UI Copy & Analytics Events
- **4 Locked Deterministic ATLS Questions (`R-01`):**
  - *Step 1 (Airway/Response):* `"ଆହତ ବ୍ୟକ୍ତି କଥା କହୁଛନ୍ତି କିମ୍ବା ନିଶ୍ୱାସ ନେଉଛନ୍ତି କି? / Is the person speaking or breathing normally?"`
  - *Step 2 (Hemorrhage):* `"ରକ୍ତ ଜୋରରେ ବାହାରୁଛି କି? ସଫା କପଡ଼ାରେ ଜୋରରେ ଚାପି ଧରନ୍ତୁ। / Is blood spurting? Press a clean cloth firmly. Do NOT remove helmet."`
  - *Step 3 (Neurological / GCS Proxy):* `"ଆଖି ଖୋଲୁଛନ୍ତି କିମ୍ବା ହାତ ହଲାଉଛନ୍ତି କି? / Are they opening eyes or moving hands when called?"`
  - *Step 4 (Entrapment / Fire - VEERA Trigger):* `"ଗାଡ଼ି ଭିତରେ ଫସି ରହିଛନ୍ତି କିମ୍ବା ଧୂଆଁ ବାହାରୁଛି କି? / Are they trapped inside metal or is there smoke?"`
- **Analytics Events Fired (Zero PII - Ephemeral Session Hash Only):**
  - `rakshak.session_opened` `{ incident_id, lang: "or" | "ta" | "hi" | "en", network_tier: "4g" | "2g_sms" | "offline" }`
  - `rakshak.atls_step_completed` `{ incident_id, step_index, input_method: "voice" | "touch", step_duration_ms }`
  - `rakshak.poa_qr_countersigned` `{ incident_id, emt_unit_id, zero_pii_verified: true }`

---

## 4. Screen 3 - `108` Ambulance Cab Turn-by-Turn `TPL` Router & `8-Min Stabilize-and-Roll` Navigator (`/cab/:unitId`)

### 4.1 Operational Purpose & Feature Binding
- **Purpose:** Rugged cab tablet UI (`#0B0D12` **Night-Command Mode default**) guiding `108 EMAS` pilot `Santosh Nayak` (`P-02`) past unequipped Euclidean traps (`1.9%` readiness breakdown) directly to the survival-maximizing `CoERS TPL` + `e-RaktKosh` trauma bay (`F-06`), enforcing the **Two-Tier "8-Min Airway Stabilize-and-Roll" Pit-Stop rule (`R-02`)** when definitive neurosurgery is `>30m` away, and triggering `300m` `ATCS` traffic-signal green waves (`F-12`).
- **Entities & APIs:** `E-07` (`AmbulanceUnit`), `E-08` (`RoutingDecision`), `E-14` (`GreenCorridorSignalLease`) · `API-05`, `API-08`, `API-12`, `API-15`.

### 4.2 ASCII Layout Wireframe (`1024 × 600` Cab Tablet Landscape - `#0B0D12` Night-Command)

```text
+--------------------------------------------------------------------------------------------------+
| (O) 108-OD02-14 [ALS] · NIGHT-COMMAND (#0B0D12)     Golden Hour: 14:22 elapsed    [Scan Bystander]|
+----------------------------------------------------------+---------------------------------------+
|  [Turn Right in 350 m -> NH-16 Service Ramp]             |  TWO-TIER STABILIZE-AND-ROLL ACTIVE   |
|  +----------------------------------------------------+  |  +-----------------------------------+|
|  | [ATCS GREEN WAVE] Rasulgarh Jct · Phase Locked 42s |  |  | STOP 1 (PIT-STOP · 04m away)      ||
|  +----------------------------------------------------+  |  | Tangi CHC Stabilization Bay       ||
|                                                          |  | [8-Min Max: Suction + Airway +TXA]||
|         [Dark #0D1017 MapLibre Turn-by-Turn]             |  | KEEP ENGINE RUNNING · HOLD BAY    ||
|                                                          |  +-----------------------------------+|
|              (X) Khordha DHH                             |  | STOP 2 (DEFINITIVE · +19m)        ||
|                  Bypassed: CT Scanner Down               |  | AIIMS Bhubaneswar Trauma Bay 2    ||
|                                                          |  | [CT Pre-Warmed] [Neuro On-Call]   ||
|         [108]========> [Stop 1: Tangi CHC (8m Airway)]   |  | [O-Neg: 2u Soft-Locked 26:14]     ||
|                              \                           |  +-----------------------------------+|
|                               \=====> [Stop 2: AIIMS]    |  Survival: 81.6% (vs 34.0% Euclidean) |
|                                                          |  +-----------------+ +---------------+ |
|  [Voice Readout: Odia]   [2G Offline Tiles Cached]       |  | Arrived Stop 1  | | Request VEERA | |
|                                                          |  +-----------------+ +---------------+ |
+----------------------------------------------------------+---------------------------------------+
```

### 4.3 Component Tree & Tailwind v4 Token Mapping
- `AmbulanceCabNightShell` (`data-theme="night-command"` · `h-dvh grid grid-cols-[minmax(0,1.45fr)_380px] bg-[#0B0D12] text-[#F5F7FA]`)
  - `CabNavigationStage` (`relative flex flex-col`)
    - `NextManeuverBanner` (`m-4 rounded-bento bg-surface border border-hairline p-4 flex items-center justify-between text-2xl font-semibold`)
    - `ATCSGreenCorridorHUD` (`C-16` · `mx-4 rounded-bento bg-[var(--state-p3-surface)] border border-[var(--state-p3-ready)] px-4 py-2.5 text-[var(--state-p3-ink)] flex items-center justify-between`)
    - `NightVectorNavigationMap` (`MapLibre GL JS 4.7` night style, `4px` `#7C88FF` route vector, `300m` green lookahead cone)
  - `TPLMissionSidebar` (`bg-[#0E1118] p-4 flex flex-col justify-between border-l border-hairline`)
    - `PitStopStabilizeBanner` (`C-10` · `rounded-bento border-[1.5px] border-[var(--state-p2-urgent)] bg-[var(--state-p2-surface)] p-3.5`)
    - `DefinitiveTargetTPLCard` (`C-08` + `C-09` · `rounded-bento border border-hairline bg-surface p-4`)
    - `CabGloveActionRow` (`grid grid-cols-2 gap-3`)
      - `FluidPillButton` (`C-01` · `min-h-[60px] rounded-pill bg-gemini-sky text-black font-semibold`) - *"Arrived at bay"*
      - `FluidPillButton` (`C-01` · `min-h-[60px] rounded-pill bg-surface-chip text-ink font-medium`) - *"Scan Rah-Veer QR"*

### 4.4 All 5 Runtime States
1. **`Empty` (`Patrol / Standby at Base Point`):** Displays dark low-glare NH-16 blackspot standby map (`Tangi–Khordha Toll Plaza`), `AIS-140` VLT heartbeat green pill, and pre-cached `OSRM` corridor tile verification.
2. **`Loading/Streaming` (`Dynamic Diversion Re-Solve <4 ms`):** If target hospital toggles `CT Down` mid-transit (`API-07`), a crisp non-blocking amber banner chimes once: *"Khordha CT went offline · Re-routed in 3.2 ms to AIIMS Trauma Bay 2 (+6 min, CT & O-Neg verified)."*
3. **`Offline/2G-SMS` (`Highway Corridor Handoff Blackout`):** Continues turn-by-turn dead-reckoning over local cached Odisha `PMTiles` + onboard `OSRM` subgraph; queues `EMT Arrival` and `Ed25519` bystander `PoA` signature in IndexedDB to burst-sync on reconnection.
4. **`Error/Fallback` (`ATCS Municipal PLC Unreachable - R-09`):** `ATCSGreenCorridorHUD` shifts cleanly to neutral slate: *"Junction ATCS manual mode · Standard siren caution at Rasulgarh intersection"* (never assumes green light without hardware lease confirmation!).
5. **`Success/Merkle-Sealed` (`Trauma Bay Handover Complete`):** Tapping *"Complete ER Handover"* appends `Leaf T3` to the `RFC 6962` Merkle chain (`E-12`) and unlocks unit back to green availability.

### 4.5 Locked UI Copy & Analytics Events
- **Pit-Stop Banner Copy:** `"8-min airway pit-stop at Tangi CHC · Keep ambulance at bay door · Definitive neuro OT locked at AIIMS"`
- **Analytics Events Fired:**
  - `cab.dispatch_accepted` `{ unit_id, incident_id, night_mode: true, pitstop_enabled: boolean }`
  - `cab.atcs_preempt_leased` `{ unit_id, junction_id, lease_ttl_s, est_seconds_saved }`
  - `cab.handover_sealed` `{ unit_id, hfr_id, total_transport_min, merkle_leaf_index }`

---

## 5. Screen 4 - Hospital ER Trauma Desk & 1-Tap Shift `TPL` Heartbeat Console (`/er/:hfrId`)

### 5.1 Operational Purpose & Feature Binding
- **Purpose:** Eliminates unannounced polytrauma arrivals and stale hospital portals (`R-03`) for CMO `Dr. Ipsita Mohanty` (`P-03`). Displays 15-minute-ahead kinematic `MOI` + ATLS pre-arrival brief (`F-10`), places a 30-minute soft-lock on Trauma Bay + `e-RaktKosh` `O-Negative` units (`F-06`), shows live **`PM-RAHAT` ₹1,50,000 pre-auth countdown (`F-07`)** so private hospitals never refuse care out of timeout fear, and provides a **1-tap 8-hour shift `TPL` capability toggle (`API-07`)**.
- **Entities & APIs:** `E-02`, `E-04`, `E-05`, `E-06`, `E-11` · `API-07`, `API-08`, `API-09`, `API-10`, `API-18`.

### 5.2 ASCII Layout Wireframe (`1440 × 900` ER Trauma Desk Console)

```text
+-------------------------------+-----------------------------------------------------------------------+
| (O) CHAKADOLA · ER Desk       | AIIMS Bhubaneswar (HFR: IN2110000412) · CoERS TPL Level-1             |
|                               | Shift Heartbeat: ( * All Green ) ( CT Down ) ( ICU Full ) ( Neuro Off )|
| ( * Incoming pre-alerts   1 ) +-----------------------------------------------------------------------+
| (   Blood bank UHI lock   2 ) | INCOMING P1 POLYTRAUMA · ETA 11:08  [108-OD02-14 · NH-16 KM 214+400]  |
| (   PM-RAHAT ₹1.5L desk   3 ) | +---------------------------------+ +-------------------------------+ |
| (   Shift audit log         ) | | Mechanism of Injury (MOI · F-01)| | ATLS Field Triage (Rakshak)   | |
|                               | | * High-energy 2W rear impact    | | * Airway: Patent, noisy       | |
| Shift TPL Pulse:              | | * Delta-v: 54 km/h | Peak 8.2 G | | * Bleed: Right femur Tamponade| |
| Last confirmed 42m ago        | | * Unhelmeted pillion / Ejected  | | * Neuro: Eyes closed (GCS<=8) | |
| Next WhatsApp/PWA ping: 7h18m | | * [View DPDP-Redacted 4s Clip]  | | * Shock Index Est: 1.28 (High)| |
|                               | +---------------------------------+ +-------------------------------+ |
| e-RaktKosh UHI Stock:         | +---------------------------------+ +-------------------------------+ |
| O-Neg PRBC:  4u (2u Locked)   | | Readiness & Blood Soft-Lock     | | PM-RAHAT ₹1,50,000 Guarantee  | |
| A-Pos PRBC: 11u               | | [v] CT Room 1 Warmed            | | Case #PMR-OD-8841 (TMS 2.0)   | |
| FFP Units:  16u               | | [v] 2u O-Neg Held (24:19 left)  | | Multi-sensor dossier sent SHO | |
| Synced 18s ago (nic2008:86906)| | [v] Neurosurgeon paged          | | (03m12s: Verified by Khordha!)| |
|                               | +---------------------------------+ +-------------------------------+ |
|                               |        ( Confirm Trauma Bay 2 Ready )   ( Log Emergency Diversion )   |
+-------------------------------+-----------------------------------------------------------------------+
```

### 5.3 Component Tree & Tailwind v4 Token Mapping
- `ERConsoleShell` (`grid grid-cols-[288px_minmax(0,1fr)] min-h-dvh bg-canvas text-ink`)
  - `ProductShellRail` (`C-03` + `ERaktKoshSidebarWidget` `C-09`)
  - `ERMainWorkspace` (`max-w-[1400px] w-full mx-auto p-6 space-y-6`)
    - `ShiftHeartbeatHeader` (`flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-hairline`)
      - `ShiftHeartbeatToggleStrip` (`C-15` · `rounded-pill bg-surface-subtle p-1 border border-hairline flex gap-1`)
    - `IncomingPreAlertHeroCard` (`HairlineBentoCard` `C-04` · `rounded-showcase border border-hairline bg-surface p-6 space-y-5`)
      - `ETACountdownBanner` (`flex items-center justify-between` + `font-telemetry text-3xl tabular-nums text-p1`)
      - `FourQuadrantClinicalGrid` (`grid grid-cols-1 md:grid-cols-2 gap-4` - flat hairline wells, zero nested shadows!)
        - `KinematicMOIBriefWell` (`bg-surface-subtle rounded-bento p-4`)
        - `FieldATLSReadoutWell` (`bg-surface-subtle rounded-bento p-4`)
        - `BloodAndOTChecklistWell` (`bg-surface-subtle rounded-bento p-4` + `ERaktKoshBloodBadge` `C-09`)
        - `PMRahatFinancialAssuranceWell` (`bg-[var(--state-rahat-surface)] rounded-bento p-4` + `SO2489CountdownRing` `C-11`)
      - `ERCommitActionRow` (`flex items-center gap-3 pt-2`)

### 5.4 All 5 Runtime States
1. **`Empty` (`Quiet Shift - Zero Inbound Ambulances`):** Displays calm readiness summary: *"All trauma bays clear · Shift TPL heartbeat verified at 06:00 IST · 4u O-Negative synced via e-RaktKosh UHI."*
2. **`Loading/Streaming` (`T0+12s Pre-Alert Streaming`):** Kinematics quadrant renders immediately from Rust router (`<4 ms`), while `Gemini 2.5 Flash` (`M-04`) streams the structured 3-bullet clinical pre-arrival synthesis (`Streaming MOI brief...`) and `Rakshak` ATLS voice answers populate live via SSE (`API-18`).
3. **`Offline/2G-SMS` (`Hospital ISP Fiber Cut`):** Automatically falls back to **1-tap SMS/WhatsApp shift webhook mode** and displays cached incoming ETA from last SSE frame with amber stale-timer (`Last packet 48s ago · Automated PSTN voice call triggered to ER trauma phone`).
4. **`Error/Fallback` (`Emergency CT Breakdown / Diversion Clicked`):** Clicking `( CT Down )` or `( Log Emergency Diversion )` opens an instant 1-tap statutory reason pill (`CT tube fault`, `OT occupied with prior code`, `0u O-Neg`), SHA-256 logs the diversion (`R-03` anti-dumping audit), and triggers `chakadola-router` to divert in-flight `108` units in `<4 ms`.
5. **`Success/Merkle-Sealed` (`Police SHO Verified Before Ambulance Even Arrives!`):** The `PM-RAHAT` quadrant turns Deep Teal (`--state-rahat-sealed`): *"eDAR Victim ID #OD-KHD-2027-0914 verified by Khordha PS in 3m 12s · ₹1,50,000 NHA TMS 2.0 surgical package unlocked · Zero 24h timeout risk."*

### 5.5 Locked UI Copy & Analytics Events
- **Shift Toggle Copy:** `"All green (CT + Neuro + OT)"`, `"CT scanner down"`, `"ICU ventilators full"`, `"Neurosurgeon off-shift"`
- **Analytics Events Fired:**
  - `er.tpl_heartbeat_updated` `{ hfr_id, new_state, diversion_reason_code, update_latency_ms }`
  - `er.prealert_acknowledged` `{ hfr_id, incident_id, eta_remaining_s, blood_units_locked }`

---

## 6. Screen 5 - Police SHO 90-Second 1-Tap `eDAR ↔ PM-RAHAT` Cryptographic Verification Drawer (`/sho/verify/:caseId`)

### 6.1 Operational Purpose & Feature Binding
- **Purpose:** Directly kills **Breakdown 2 - India's `19.3%` `PM-RAHAT` ₹1,50,000 cashless police-timeout cliff** (`4,332 / 22,481` victims stripped of coverage per Lok Sabha `AU3077`; Odisha Oct 2026 DGP escalation). Gives overloaded SHO `Inspector R. K. Patra` (`P-04`) a pre-assembled, fraud-proof multi-sensor cryptographic dossier (`≥2` orthogonal physical proofs, `R-05`) and `VAHAN` `MVAF` insurance bucket so he can issue a legally valid **`eDAR Victim ID` in `<90 seconds` with 1 tap** (`F-07`, `S.O. 2489(E)` Clauses `6.3, 6.8, 7.9`).
- **Entities & APIs:** `E-01`, `E-02`, `E-03`, `E-11` (`PMRahatPreAuthCase`), `E-12` (`MerkleAuditLeaf`) · `API-10`, `API-11`, `API-14`.

### 6.2 ASCII Layout Wireframe (`480px` Slide-Over Drawer / `360 × 800` Police Mobile Web)

```text
+--------------------------------------------------+
| (O) Khordha Sadar PS · eDAR <-> PM-RAHAT Bridge  |
| Gazette S.O. 2489(E) Clause 6.3 Statutory Sign   |
+--------------------------------------------------+
|  (( 23:41:18 ))   23h 41m left before TMS timeout|
|  [24h Cliff]      ₹1,50,000 ICU Cashless Cover   |
|                   Auto-escalates to Collector 18h|
+--------------------------------------------------+
|  3 Independent Physical Crash Proofs (Anti-Fraud)|
|  +--------------------------------------------+  |
|  | [v] 1. Roadside RTSP MOI Clip (KM 214+400) |  |
|  |     2027-01-09 02:14:03 IST · dv 54 km/h   |  |
|  |     SHA-256: 7b4e...91c2  [Play 4s Clip]   |  |
|  | [v] 2. Truck AIS-140 $EPB Collision Frame  |  |
|  |     VRN: OD-02-BX-4918 · Alert ID 19 (8.2G)|  |
|  | [v] 3. 108-OD02-14 Geo-Signed Pickup + ER  |  |
|  |     Admitted AIIMS Trauma Bay 2 (CMO Signed)| |
|  +--------------------------------------------+  |
|  VAHAN / MVAF Settlement Bucket (Sec 164B):      |
|  [ INSURED MOTOR TP · New India Assurance Pol# ] |
|  Good Samaritan Token: H(pk_B)=94c1.. (0 PII)    |
+--------------------------------------------------+
|  +--------------------------------------------+  |
|  |   Approve & Mint eDAR Victim ID (1-Tap)    |  | <-- 9999px #2A2C33
|  +--------------------------------------------+  |
|  ( Flag for field IO visit ) ( BSA Sec 63 PDF )  |
+--------------------------------------------------+
```

### 6.3 Component Tree & Tailwind v4 Token Mapping
- `SHOCryptoDossierDrawer` (`C-12` · `w-full max-w-[480px] ml-auto min-h-dvh bg-surface border-l border-hairline p-5 flex flex-col justify-between`)
  - `StatutoryHeader` (`space-y-1 pb-4 border-b border-hairline`)
  - `DeadlineUrgencyCard` (`rounded-bento bg-surface-subtle border border-hairline p-4 flex items-center gap-4`)
    - `SO2489CountdownRing` (`C-11` · `w-14 h-14` SVG progress ring + `font-telemetry tabular-nums font-semibold`)
  - `OrthogonalProofChecklist` (`rounded-bento border border-hairline bg-canvas p-4 space-y-3`)
    - `SensorProofRow` (`RTSP MOI`, `AIS-140 $EPB`, `108 EMT + CMO Admission` - each with `8px` verified hash badge)
  - `VahanMVAFBucketPill` (`rounded-bento bg-surface-subtle px-3.5 py-2.5 text-sm font-medium flex items-center justify-between` - shows `INSURED`, `HIT_AND_RUN`, or `UNINSURED`)
  - `SHOCommitFooter` (`space-y-3 pt-4 border-t border-hairline`)
    - `FluidPillButton` (`C-01` · `w-full min-h-[56px] rounded-pill bg-action text-white text-base font-semibold active:scale-[0.97]`) - *"Approve & mint eDAR Victim ID"*
    - `SecondaryActionRow` (`grid grid-cols-2 gap-2.5`)

### 6.4 All 5 Runtime States
1. **`Empty` (`Zero Pending Verifications in Jurisdiction`):** *"All PM-RAHAT crash cases in Khordha Sadar PS verified · 0 timeouts this month · Average sign-off time: 4m 18s."*
2. **`Loading/Streaming` (`VAHAN & Merkle Inclusion Check`):** Shows instant local sensor hashes while `VAHAN` insurer lookup resolves (`Querying VAHAN TP policy... 340 ms`) with non-blocking `UNINSURED_PROVISIONAL` fallback so police approval is never blocked by an external NIC API lag.
3. **`Offline/2G-SMS` (`SHO Beat Patrol Poor Signal`):** Dossier text + thumbnails (`<42 KB` WebP keyframes + hashes) render from progressive cache; SHO approval signs locally with WebCrypto/session token and queues idempotent `POST /api/v1/pm-rahat/{case_id}/police-approve` (`API-11`) or signed SMS reply code.
4. **`Error/Fallback` (`Single-Sensor Walk-In / Potential Staged Fraud - R-05`):** If `<2` physical crash proofs exist (e.g., manual walk-in claim with zero `RTSP`, zero `AIS-140`, zero `108` geo-trace), the 1-tap auto-approve pill locks into amber review mode: *"Only 1 unverified source · Requires IO hospital/spot check before full surgical package unlock (24h emergency stabilization active)."*
5. **`Success/Merkle-Sealed` (`eDAR Victim ID Minted & Synced to NHA TMS 2.0`):** Drawer header turns Deep Teal (`--state-rahat-sealed`): *"eDAR Victim ID `OD-KHD-2027-0914` pushed to NHA TMS 2.0 · ₹1,50,000 cashless cover locked · Leaf T4 signed into RFC 6962 ledger."*

### 6.5 Locked UI Copy & Analytics Events
- **Primary Commit Copy:** `"Approve & mint eDAR Victim ID"`
- **Statutory Sub-Caption:** `" Satisfies Gazette S.O. 2489(E) Clauses 6.3 & 6.8 · Auto-generates BSA 2023 Sec 63(4)(c) hash certificate"`
- **Analytics Events Fired:**
  - `sho.dossier_opened` `{ case_id, orthogonal_proof_count, hours_remaining_to_cliff }`
  - `sho.edar_approved` `{ case_id, edar_victim_id, mvaf_bucket, review_duration_s, time_since_crash_s }`

---

## 7. Screen 6 - Good Samaritan Zero-PII `Rah-Veer` ₹25,000 Claim & `BSA Section 63` Merkle Explorer (`/ledger/:incidentId`)

### 7.1 Operational Purpose & Feature Binding
- **Purpose:** Solves **Breakdown 3 - The `Rah-Veer` Clause 7.1 Bystander PII Harassment Trap** and staged-claim fraud (`R-05`, `R-06`). Lets `Rakshak` / bystander `Bikash Swain` (`P-01`) verify his local `Ed25519` Proof-of-Assistance token (`F-08`) and submit a **selective Zero-Police-PII ₹25,000 DBT claim** directly to the District Magistrate / PFMS settlement queue once the hospital CMO certifies major trauma, while giving courts, insurers (`NAFU`), and auditors a 1-click **`RFC 6962` Merkle Tree & `BSA 2023 Section 63(4)(c)` statutory PDF generator (`F-09`)**.
- **Entities & APIs:** `E-10` (`GoodSamaritanPoAToken`), `E-12` (`MerkleAuditLeaf`), `E-13` (`DPDPEmergencyLog`) · `API-12`, `API-13`, `API-14`.

### 7.2 ASCII Layout Wireframe (`1280 × 800` Dual-Column Explorer / Responsive Mobile Stack)

```text
+--------------------------------------------------------------------------------------------------+
| (O) CHAKADOLA · Cryptographic Trust & Zero-PII Rah-Veer Portal       [Download BSA Sec 63 PDF]   |
+------------------------------------------------+-------------------------------------------------+
|  Zero-PII Rah-Veer ₹25,000 Claim (F-08)        |  RFC 6962 SHA-256 Merkle Audit Chain (F-09)     |
|  +------------------------------------------+  |  Root: #8f3ca91b...44e209  [Verify In Browser]  |
|  |  [ #FFFFFF High-ECC Ed25519 Proof QR ]   |  |  |                                              |
|  |  Token: poa_94c1...e204                  |  |  *-- Leaf 0 (02:14:03.112 IST) · T0 Crash       |
|  |  Police eDAR Record Sees ONLY:           |  |  |   RTSP MOI + AIS-140 $EPB · #7b4e...91c2     |
|  |  PubKey Hash H(pk_B) = 94c18a...77d1     |  |  *-- Leaf 1 (02:17:19.405 IST) · T1 Rakshak     |
|  |  [0 Name] [0 Phone] [0 Address] at PS!   |  |  |   ATLS 4/4 Complete (Odia) · #3a19...c04f    |
|  +------------------------------------------+  |  *-- Leaf 2 (02:23:44.890 IST) · T2 108 Pickup  |
|  Eligibility Gate (MoRTH Apr 2025 Guidelines): |  |   EMT Countersigned H(pk_B) · #c820...18b3   |
|  [v] Platinum-10 handover signed by 108 EMT    |  *-- Leaf 3 (02:38:11.024 IST) · T3 ER Admit    |
|  [v] AIIMS CMO certified major trauma (GCS<=8) |  |   AIIMS Trauma Bay 2 Lock · #51df...88e1     |
|  [v] Zero police station visit required        |  *-- Leaf 4 (02:17:15.660 IST) · T4 eDAR Seal   |
|                                                |      Khordha PS Approved · PM-RAHAT ₹1,50,000   |
|  ( Claim ₹25,000 to DM / Aadhaar-PFMS Vault )  |                                                 |
|                                                |  DPDP Sec 7(f): Raw video auto-purges in 29d    |
+------------------------------------------------+-------------------------------------------------+
```

### 7.3 Component Tree & Tailwind v4 Token Mapping
- `TrustExplorerPage` (`max-w-[1400px] mx-auto p-6 space-y-6 bg-canvas text-ink`)
  - `ExplorerTopHeader` (`flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-hairline`)
    - `InstrumentSerifTitle` (`font-serif text-3xl tracking-[-0.02em]`)
    - `DownloadBSACertPill` (`FluidPillButton` `C-01` · `rounded-pill bg-action text-white px-5 h-11`)
  - `TwoColumnTrustGrid` (`grid grid-cols-1 lg:grid-cols-2 gap-6`)
    - `ZeroPIIRahVeerClaimPanel` (`HairlineBentoCard` `C-04` + `ZeroPIIEd25519QRCard` `C-13`)
      - `PrivacyProofComparisonStrip` (`bg-[var(--state-rahat-surface)] text-[var(--state-rahat-ink)] rounded-bento p-3.5 text-sm`)
      - `ClaimSubmitPill` (`C-01` · `w-full h-14 rounded-pill bg-action text-white font-semibold`)
    - `MerkleChainTimelinePanel` (`HairlineBentoCard` `C-04` + `MerkleChainTimeline` `C-14`)
      - `ClientSideWebCryptoVerifierBadge` (`rounded-pill bg-surface-chip px-3 py-1 font-telemetry text-xs`)

### 7.4 All 5 Runtime States
1. **`Empty` (`Token Held Offline, Awaiting Hospital Clinical Outcome`):** Bystander sees reassuring pending status: *"Your Ed25519 assistance proof is safely stored on this phone · Waiting for hospital doctor to confirm major trauma admission for ₹25,000 Rah-Veer unlock."*
2. **`Loading/Streaming` (`Client-Side WebCrypto Merkle Verification + Typst PDF Compile`):** Clicking `[Verify in browser]` recomputes `SHA-256` inclusion hashes via browser `crypto.subtle.digest` (`Verifying 5 leaves... 0.4 ms`), while `[Download BSA Sec 63 PDF]` streams the `Typst`-compiled statutory certificate (`<80 ms`).
3. **`Offline/2G-SMS` (`Bystander Checks Token at Home Without Data`):** Full `Ed25519` keypair and countersigned `PoA` receipt remain readable from IndexedDB + exportable as a printable/scannable offline QR card.
4. **`Error/Fallback` (`Tampered Hash or Minor Non-Eligible Injury`):** If any payload byte is altered in a red-team test, the verifier highlights the exact broken Merkle branch in `--state-p1-critical` (`Root mismatch at Leaf 2 - Tamper detected`). If injury was minor OP care (outside MoRTH major-trauma criteria), issues an official *Digital Good Samaritan Appreciation Citation* (`Sec 134A MV Act` shield) with transparent rule explanation.
5. **`Success/Merkle-Sealed` (`DM / PFMS ₹25,000 DBT Disbursed + BSA Sec 63 Ready`):** Displays `--state-rahat-sealed` crest: *"Cryptographic Ed25519 signature verified by District Collector vault · ₹25,000 DBT queued via PFMS · Police station received zero personal identity."*

### 7.5 Locked UI Copy & Analytics Events
- **Zero-PII Guarantee Copy:** `"Police eDAR sees only public-key hash H(pk_B). Your name, phone number, and home address are never shared with the local police station."`
- **Analytics Events Fired:**
  - `trust.merkle_verified_client` `{ incident_id, leaf_count, valid: true, verify_ms }`
  - `trust.bsa_sec63_downloaded` `{ incident_id, cert_part_a_b: true }`
  - `trust.rah_veer_claimed` `{ poa_token_id, zero_pii_mode: true }`

---

## 8. Screen 7 - Judge Interactive Split-Screen Replay Simulator (`/replay`)

### 8.1 Operational Purpose & Feature Binding
- **Purpose:** The signature "drop-the-mic" evaluation surface for IIT Madras CoERS & PanIIT Odisha judges (`F-13`, **Rule 02 & Rule 03**). Replays real `CADP` crash clips + actual NH-16 Bhubaneswar–Cuttack–Khordha `OSM` hospital topology side-by-side: **Left Pane (`Legacy Euclidean 108 Baseline`: 58-min double-transfer mortality + 24h `PM-RAHAT` police timeout)** vs. **Right Pane (`CHAKADOLA`: 24-min definitive CT/OT arrival + 3m 12s `PM-RAHAT` ₹1,50,000 unlock)**. Judges can inject live chaos (`Toggle Khordha CT Down`, `Simulate Monsoon Rain Glare`, `Cut 4G to 2G SMS`) and watch the Rust solver + state machine respond in real time!
- **Entities & APIs:** `E-01`..`E-12` · `API-05`, `API-17`, `API-18`.

### 8.2 ASCII Layout Wireframe (`1440 × 900` Projector / Judge Laptop Viewport)

```text
+--------------------------------------------------------------------------------------------------+
| (O) CHAKADOLA · Golden-Hour Survival Replay    Scenario: [NH-16 Tangi Night 2W TBI v] [1x|4x|10x]|
| Chaos Fault Injectors: ( Toggle CT Down ) ( Monsoon Rain Glare ) ( 2G Dead Zone )  ( * Run Live )|
+------------------------------------------------+-------------------------------------------------+
|  LEGACY STATUS QUO (Euclidean 108 + Manual PS) |  CHAKADOLA (TPL+Blood Solver + Crypto eDAR)     |
|  Outcome: Secondary-Transfer Arrest (58m)      |  Outcome: Definitive Neuro OT in 24m (+47% Surv)|
|  +------------------------------------------+  |  +-------------------------------------------+  |
|  |  [MapLibre Synced Clock: T + 00:26:00]   |  |  |  [MapLibre Synced Clock: T + 00:24:10]    |  |
|  |                                          |  |  |                                           |  |
|  |  Crash -> Nearest PHC/DHH (11m)          |  |  |  Crash -> Rakshak Tamponade (03m 10s)     |  |
|  |           [!] CT Scanner Down / 0u O-Neg |  |  |       -> Bypassed DHH (CT Down known!)    |  |
|  |           [!] 27m Referral Ambulance Lag |  |  |       -> AIIMS Trauma Bay 2 (24m 10s)     |  |
|  |           -> En route SCB/AIIMS (58m)    |  |  |          [CT Warm] [2u O-Neg] [ATCS -4m]  |  |
|  +------------------------------------------+  |  +-------------------------------------------+  |
|  Time to Definitive CT/OT:       58 min (Late) |  Time to Definitive CT/OT:       24 min (Saved) |
|  PM-RAHAT ₹1.5L Status:    24h Timeout (Lost!) |  PM-RAHAT ₹1.5L Status:    Unlocked in 03m 12s  |
|  Bystander Rah-Veer:       Walked away (PII)   |  Bystander Rah-Veer:       Zero-PII Ed25519 QR  |
+------------------------------------------------+-------------------------------------------------+
|  Timeline Scrubber: [T0 Crash]=====[T+3m Rakshak]=====(O T+24m AIIMS OT)---------[T+58m Legacy]  |
|  Rule 02 Honest Envelope: CADP Night mAP@50 0.86 | Monsoon Glare 0.68 -> AIS-140/IMU Fallback    |
+--------------------------------------------------------------------------------------------------+
```

### 8.3 Component Tree & Tailwind v4 Token Mapping
- `ReplaySimulatorWorkspace` (`min-h-dvh bg-canvas text-ink flex flex-col justify-between p-5 gap-4 max-w-[1440px] mx-auto`)
  - `SimulatorControlHeader` (`flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-hairline`)
    - `ScenarioSelectorPill` (`NH-16 Tangi Night 2W TBI`, `Cuttack Manguli Truck Rollover + Entrapment`, `Rural 2G Lone Rider Ditch`)
    - `ChaosInjectorPillStrip` (`FluidPillButton` `C-01` toggles for `CT Down`, `Monsoon Rain`, `2G Blackout`)
    - `RunSimulationSkyPill` (`C-01` · `rounded-pill bg-gemini-sky text-black px-6 h-11 font-semibold`)
  - `SplitReplayComparator` (`C-17` · `grid grid-cols-1 lg:grid-cols-2 gap-5 flex-1`)
    - `LegacyBaselinePane` (`HairlineBentoCard` `C-04` · `border-hairline bg-surface-subtle p-4 flex flex-col justify-between`)
    - `ChakadolaOptimalPane` (`HairlineBentoCard` `C-04` · `border-[1.5px] border-indigo bg-surface p-4 flex flex-col justify-between`)
  - `TimelineScrubberAndRule02Footer` (`rounded-bento border border-hairline bg-surface px-5 py-3.5 space-y-2`)

### 8.4 All 5 Runtime States
1. **`Empty` (`Pre-Run Ready at T = 00:00`):** Both maps sit aligned on NH-16 KM 214+400 with scenario parameters transparent (`18 real ABDM HFR facilities loaded · OSRM travel graph warm · Click "Run live comparison"`).
2. **`Loading/Streaming` (`Real Backend Execution - Zero Fake Video`):** Clicking `Run live comparison` calls `POST /api/v1/simulator/replay` (`API-17`), executing actual `YOLO11s` inference frames, actual `crates/chakadola-router` `<4 ms` solves, and actual `RFC 6962` Merkle leaf hashing streamed over `API-18` at `1× / 4× / 10×` clock speed.
3. **`Offline/2G-SMS` (`2G Chaos Fault Injected by Judge`):** Toggling `( 2G Dead Zone )` visually switches the CHAKADOLA pane's transport indicator from `4G HTTPS` to `160-byte GSM SMS -> 112 Gateway (+4.2s transport delta)` - proving survival routing still succeeds at `24m 15s` without internet!
4. **`Error/Fallback` (`Monsoon Rain Glare Fault Injected - Rule 02 Honesty`):** Toggling `( Monsoon Rain Glare )` drops RTSP optical confidence below `0.55` in the HUD and transparently logs: *"Camera MOI degraded by rain glare (Rule 02 benchmark: recall 68%) · Failover to AIS-140 $EPB / Smartphone IMU trigger completed in 180 ms."*
5. **`Success/Merkle-Sealed` (`T + 58:00 Comparison Complete`):** Renders crisp side-by-side delta summary (`-34 min` to definitive surgery, `+47.6%` modeled trauma survival probability, `₹1,50,000` `PM-RAHAT` saved from timeout, inspectable `BSA Section 63` PDF).

### 8.5 Locked UI Copy & Analytics Events
- **Headline (`Instrument Serif`):** `"Legacy 58-minute double-transfer vs. CHAKADOLA 24-minute definitive care"`
- **Rule 02 Footer Copy:** `"Rule 02 transparency: Vision mAP@50 is 0.91 daylight, 0.86 dry night, and 0.68 in heavy monsoon glare - where CHAKADOLA automatically fails over to AIS-140 VLT and smartphone IMU+Acoustic triggers."`
- **Analytics Events Fired:**
  - `replay.scenario_started` `{ scenario_id, playback_speed, active_faults: string[] }`
  - `replay.fault_injected` `{ fault_type: "ct_down" | "monsoon_glare" | "2g_blackout", router_recompute_ms }`
  - `replay.completed` `{ legacy_eta_min: 58, chakadola_eta_min: 24, survival_delta_pct: 47.6 }`
