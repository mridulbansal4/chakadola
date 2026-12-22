# Target User Personas - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (ଚକାଡୋଳା) · Owner: Field Research & Clinical UX Lead · Status: Final v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PRD](./PRD.md) · [USER_JOURNEYS](./USER_JOURNEYS.md) · [USER_STORIES](./USER_STORIES.md) · [ACCESSIBILITY](../02-design/ACCESSIBILITY.md) · [LOCALIZATION](../02-design/LOCALIZATION.md)

---

## 1. Persona Architecture & Empirical Grounding

CHAKADOLA (`ଚକାଡୋଳା`) orchestrates a multi-actor cyber-physical rescue loop within a strict 60-minute Golden-Hour clock. If **any single human node** in the chain - the roadside Good Samaritan, the `108` ambulance pilot/EMT, the receiving Casualty Medical Officer, or the jurisdictional Police SHO - experiences UI friction, language alienation, legal fear, or cognitive overload, the entire chain snaps and the victim (`P-05`) dies or loses `PM-RAHAT` ₹1.5-Lakh cashless care.

Every persona below (`P-01` through `P-05`) is grounded in:
- **MoRTH** *Road Accidents in India 2024 & 2025* demographic & highway corridor breakdowns;
- **Odisha State Transport Authority (STA)** *Rakshak* First-Responder program audits (`30,000+` trained roadside citizens across 30 districts) and **Odisha `108 EMAS`** (`1,360` ambulances) operational referral logs;
- **Lok Sabha Unstarred Questions AU3077 & AU3230 (31 July 2026)** and **Times of India Bhubaneswar (Oct 2026)** investigations into `PM-RAHAT` police `eDAR` timeout failures;
- **SaveLIFE Foundation** *National Good Samaritan Study* & **BMJ *Injury Prevention* (2024)** 19-corridor Indian highway trauma-readiness audits.

| ID | Persona Name | Archetype & Institutional Role | Primary Language | Device & Connectivity Constraint | Core CHAKADOLA Touchpoint |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`P-01`** | **Bikash Swain** (`34`) | Certified Odisha *Rakshak* & NH-16 Roadside Dhaba Owner | Odia (`or-IN`), basic spoken Hindi | ₹7,999 Redmi 12C (`3 GB` RAM, cracked tempered glass, patchy Jio `4G/2G`, `85 dB` highway truck noise, wet/bloody hands) | `apps/rakshak-pwa` (`F-04`, `F-05`, `F-08`) |
| **`P-02`** | **Santosh Nayak** (`29`) | `108 EMAS` ALS Ambulance Pilot & EMT Paramedic Partner | Odia (`or-IN`) & English (`en-IN`) medical abbreviations | Rugged cab-mounted 8" Android 13 tablet + vehicle `AIS-140` VLT box (`4G→2G` handoff drops on NH-16 culverts, night cab glare) | `apps/web/emt` (`F-06`, `F-08`, `F-12`) |
| **`P-03`** | **Dr. Ipsita Mohanty** (`37`) | Casualty Medical Officer (CMO) & `PM-RAHAT` Nodal Lead (SCB Cuttack / Empanelled Private Trauma Centre) | English (`en-IN`) & Odia (`or-IN`) | ER Trauma Desk Chrome desktop (`1366×768`) + personal nursing-shift smartphone (`Wi-Fi / Airtel 5G`) | `apps/web/hospital` (`F-06`, `F-07`, `F-10`, `F-11`) |
| **`P-04`** | **Inspector R. K. Patra** (`46`) | Station House Officer (SHO) / `eDAR` Nodal Officer, Khordha Model PS | Odia (`or-IN`) & official English (`en-IN`) | Government-issued Samsung Galaxy M14 running NIC `eDAR` app (`4G`, severe shift fatigue, `40+` active law-and-order dockets) | `apps/web/police` (`F-07`, `F-09`) |
| **`P-05`** | **Debasis Behera** (`26`) | Lone Night-Shift Two-Wheeler Commuter / Highway Crash Victim | Odia (`or-IN`) (`GCS ≤ 8` unconscious post-impact) | Budget Android inside zipped jacket pocket (screen shattered, rural `2G-only` ditch) or passing fuel-pump RTSP / truck `AIS-140` | Passive beneficiary (`F-01`, `F-02`, `F-03`, `F-14`, `F-16`) |

---

## 2. Deep-Dive Persona Profiles

### `P-01` - Bikash Swain: The Platinum-10 Highway *Rakshak* & Good Samaritan

- **Demographics & Context:**
  - **Age / Education / Location:** `34` years old; Class 10 pass (Odia medium); owns *Maa Tarini Highway Dhaba* near Tangi–Khordha blackspot on **NH-16** (`600 meters` from an unlit median cut where heavy 14-wheeler trailers routinely clip two-wheelers).
  - **Training:** Completed Odisha STA + Red Cross 1-day **`Rakshak`** Basic Trauma First-Aid workshop 14 months ago, but suffers skill decay under adrenaline when confronted with real arterial bleeding or an unconscious rider wearing a full-face helmet.
- **Device, Network & Physical Ergonomics:**
  - Uses a `₹7,999` budget Android phone (`Snapdragon 680 / Helio G85`, `3 GB` RAM, only `420 MB` free storage - will immediately delete or refuse any Play Store app requiring a `60 MB` download).
  - Operates at `11:45 PM` in monsoon drizzle alongside roaring `85–92 dB` diesel truck traffic with **trembling, wet, or blood-stained fingers** while holding a flashlight under his chin.
  - Cellular data fluctuates wildly between `1.2 Mbps 4G` at his dhaba counter and `EDGE/2G` `300 meters` down the highway embankment.
- **Day-in-the-Life:**
  - Runs his dhaba from `6:00 AM` to `1:30 AM` serving truckers. Witnesses `2–3` serious two-wheeler or truck rear-end crashes every month within `1 km` of his stall. Usually hears the metallic screech or learns from a tea customer 10 minutes later, runs out with a cotton gamcha (towel), dials `112`/`108`, and waits anxiously on the tarmac for `28 minutes`.
- **Core Frustrations & Current Workarounds:**
  1. **Adrenaline Panic & Skill Decay:** Forgets whether pulling an unconscious biker upright or removing a tight helmet helps breathing or snaps a fractured cervical spine.
  2. **The `Rah-Veer` Clause 7.1 Police Fear:** Knows the government announced a **₹25,000 `Rah-Veer` reward** in April 2025, *yet never claims it* because local beat constables ask him to visit the Police Station next morning with Aadhaar photocopy, mobile number, and residential address to issue the Clause 7.1 letterhead certificate - costing him half a day of dhaba income and risking repeated witness summons at the MACT court.
  3. **Endless `108`/`112` Verbal Landmark Explanation:** Wastes `4–6 minutes` explaining *"300 meters south of Tangi Hanuman temple culvert on the Chennai-bound carriageway"* to a call-center operator sitting in Bhubaneswar.
- **Sourced Practitioner Evidence:**
  > *"59% of Good Samaritans reported being detained or repeatedly questioned by police despite Good Samaritan guidelines, and over a third of bystanders cite fear of legal/police entanglement as the primary barrier to helping."* - **SaveLIFE Foundation**, *National Study on Implementation of Good Samaritan Law in India*.
- **Goals with CHAKADOLA:**
  - Receive an instant `<15-second` loud alert with exact crash pin when a crash occurs near his dhaba (`F-04`).
  - Hear calm, step-by-step **loudspeaker Odia voice instructions** (`<18 ms` start) that tell him *exactly* how to stop bleeding with his clean gamcha and protect the neck - operable hands-free or with huge `72 px` `ହଁ (YES) / ନା (NO) / ପୁଣି କୁହନ୍ତୁ (REPEAT)` buttons (`F-05`).
  - Scan one QR code with the arriving `108` EMT in `3 seconds` so **zero personal details go to the police**, while still unlocking his legitimate ₹25,000 `Rah-Veer` DBT once the victim reaches definitive hospital care (`F-08`).
- **What Would Make Him Churn / Stop Using CHAKADOLA (Kill Triggers):**
  - Any login screen, OTP SMS prompt, Aadhaar prompt, or Play Store install gate during an emergency.
  - Even **one** uninvited phone call from a local police constable asking *"Were you the eyewitness at Tangi last night? Come to the Thana at 10 AM."*
  - Audio instructions taking `>4 seconds` to buffer over patchy highway 4G, or speaking bookish Sanskritized Odia / English medical jargon (`"apply circumferential tamponade"`).

---

### `P-02` - Santosh Nayak: The `108 EMAS` ALS Ambulance Pilot & EMT Crew

- **Demographics & Context:**
  - **Age / Experience / Base:** `29` years old; 6 years driving an Advanced Life Support (`ALS`) **`108` Emergency Medical Ambulance Service (`EMAS`)** van stationed at Khordha NH-16 toll-plaza standby point, paired with EMT paramedic Sunil (`B.Sc. Emergency Medical Technology`).
  - **Shift Reality:** 12-hour night shift (`8:00 PM – 8:00 AM`), handling `4–6` highway trauma runs per shift across Khordha, Jatni, Bhubaneswar, and Cuttack referral corridors.
- **Device, Network & Physical Ergonomics:**
  - Uses a ruggedized dashboard-mounted `8"` Android tablet in `#0B0D12` dark cab lighting (bright white web pages blind night vision on unlit highways!) plus a handheld EMT smartphone for patient vitals and handover signatures.
  - Vehicle carries a mandatory **`AIS-140` GPS/GSM box** streaming `$PVT` every `5–10 seconds`.
- **Day-in-the-Life:**
  - Receives a CAD dispatch with vague landmark coordinates and zero clinical context (`"Road accident near Tangi, 1 victim"`). Arrives to find a polytrauma rider (`GCS 6`, unequal pupils, active femoral bleed). Under default protocol, transports to the nearest government CHC/District Hospital (`9 mins` away). Upon arrival at the CHC, discovers no neurosurgeon and a non-functional CT scanner. Waits `20–30 minutes` for referral paperwork while the patient's `SpO2` crashes, then drives another `38 minutes` fighting urban traffic intersections into AIIMS Bhubaneswar or SCB Medical College Cuttack.
- **Core Frustrations & Current Workarounds:**
  1. **"Hospital Rejection Roulette":** EMT Sunil frantically calls 3 private and government hospitals on personal WhatsApp/mobile while bouncing in the back of a moving ambulance at `80 km/h` trying to ask *"Is your CT working tonight? Is a ventilator free? Do you have O-Neg blood?"*
  2. **Blame from Grieving Families:** When a nearest PHC rejects a severe head-injury victim and the victim dies during the second transfer, panicked relatives frequently verbally abuse or physically confront the `108` crew.
  3. **Urban Chokepoint Gridlock:** Loses `9–14 minutes` in the final `4 km` approaching Rasulgarh/Jaydev Vihar (Bhubaneswar) or Mangalabag (Cuttack) because intersections are gridlocked ahead of the siren's audible range.
- **Sourced Practitioner Evidence:**
  > *"Across 19 high-fatality highway stretches in India, only 1.9% of corridor health facilities met comprehensive trauma care readiness criteria, resulting in systematic secondary referrals during the Golden Hour."* - **BMJ *Injury Prevention* (2024)** & Odisha NHM/EMAS referral latency audits (`27-minute` secondary referral dispatch lag).
- **Goals with CHAKADOLA:**
  - Know **before leaving the crash scene** which exact hospital has a **live verified CT + on-call neurosurgeon + `O-Neg` blood + soft-locked ICU bay** (`F-06`, `F-10`).
  - When a patient's airway is obstructed and SCB Cuttack is `34 minutes` away, receive an explicit, medically authorized **8-Minute Airway Stabilize-and-Roll Pit-Stop** directive at Khordha DHH *keeping his same ALS ambulance waiting at the ramp* (`F-06` `R-02`).
  - Trigger automatic `300m` upstream `ATCS` traffic-light flushing (`F-12`) and complete the Good Samaritan `Rah-Veer` QR co-sign in `3 seconds` without typing forms (`F-08`).
- **What Would Make Him Churn / Stop Using CHAKADOLA (Kill Triggers):**
  - Being routed 25 km past a local CHC to a private/tertiary hospital **only to be turned away at the ER gate** because CHAKADOLA's `TPL` data was stale (`R-03`).
  - Bright white daytime UI screens blinding his windshield visibility at `2:00 AM`, or touch controls smaller than `64 px` that cannot be tapped on a bumpy highway.

---

### `P-03` - Dr. Ipsita Mohanty: Casualty Medical Officer (CMO) & `PM-RAHAT` Hospital Nodal Desk

- **Demographics & Context:**
  - **Age / Role:** `37` years old; MBBS, MD (Emergency Medicine); senior Casualty Medical Officer overseeing a 14-bed Trauma Triage & Resuscitation Bay (rotates shifts at a high-volume tertiary teaching hospital modeled on **SCB Medical College Cuttack / AIIMS Bhubaneswar** and consults on `PM-RAHAT` protocol for an empanelled private super-specialty hospital on NH-16).
- **Device & Network Reality:**
  - ER Central Nursing Station desktop (`Chrome 131`, hospital fiber LAN with Airtel 5G backup) + personal smartphone on hospital Wi-Fi for 1-tap shift status pulses.
- **Day-in-the-Life:**
  - Manages `35–50` acute emergency arrivals per 8-hour shift with 2 junior residents and 4 trauma nurses. Currently, `108` ambulances roll up unannounced (`"zero pre-arrival alert"` in `>90%` of Indian ER admissions): stretcher doors bang open revealing a hypotensive `GCS 5` victim who already wasted `48 minutes` at an unequipped PHC. Her nurse now scrambles `18 minutes` to page the on-call neurosurgeon, clear the CT queue, and send a blood sample to check `O-Negative` PRBC stock.
  - Simultaneously, in private `PM-RAHAT`-empanelled hospitals, hospital billing administrators hover outside the ER reluctant to authorize ₹1,50,000 implants/craniotomy packages under `NHA TMS 2.0` until the local Police Station enters the **`eDAR Victim ID`** - because `19.3%` of cases nationwide time out at `24h/48h`, leaving the hospital with unpaid ICU debt!
- **Core Frustrations & Current Workarounds:**
  1. **Zero Pre-Arrival Kinematic Intelligence:** Treats shock blindly for the first 15 minutes because nobody captured whether the victim was ejected `12 meters` at $\Delta v = 54\text{ km/h}$ or suffered a low-speed fall.
  2. **Manual Portal Fatigue:** Refuses to log into 4 separate government dashboards (`HFR`, `e-RaktKosh`, `TMS 2.0`, state bed portal) every 2 hours to type bed counts while resuscitating dying patients.
  3. **The `PM-RAHAT` 24-Hour Financial Cliff:** Watches families panic when `TMS 2.0` shows `"Awaiting Police eDAR Confirmation (6h remaining)"` because Khordha PS hasn't physically visited the crash site 30 km away.
- **Sourced Practitioner Evidence:**
  > *"Out of 22,481 PM-RAHAT claims initiated on NHA TMS 2.0, 4,332 cases (19.3%) timed out or were rejected awaiting police eDAR verification within the statutory 24/48-hour window."* - **Lok Sabha Unstarred Question Reply AU3077 (31 July 2026)**; corroborated by **Times of India Bhubaneswar (Oct 2026)** reporting Odisha Development Commissioner's urgent directive to Odisha DGP over `PM-RAHAT` police verification bottlenecks.
- **Goals with CHAKADOLA:**
  - Receive an **audible 15-minute pre-arrival trauma brief** (`F-10`, `F-11`) showing $\Delta v$, rollover/ejection flags, ATLS shock index, live ambulance ETA, and an automatic **30-minute soft-lock** reserving `1` ventilator bay + alerting the blood bank to pull `2 units O-Neg PRBC`.
  - Update her hospital's `CoERS TPL` readiness in **one 2-second tap once per 8-hour shift** (`ALL GREEN / CT DOWN / ICU FULL`, `F-10`).
  - See **`PM-RAHAT ₹1,50,000 POLICE VERIFIED (eDAR ID Linked)`** turn green on her screen **before or within 5 minutes of the stretcher crossing the ER threshold** (`F-07`).
- **What Would Make Her Churn / Stop Using CHAKADOLA (Kill Triggers):**
  - Any multi-field data-entry form required during an active resuscitation.
  - Noisy false pre-alerts for minor scrapes or ambulances that end up going to a different hospital without releasing the 30-minute soft-lock.

---

### `P-04` - Inspector R. K. Patra: Jurisdictional Police SHO (`eDAR` Verification Authority)

- **Demographics & Context:**
  - **Age / Role:** `46` years old; Inspector of Police serving as Station House Officer (SHO) at a highway-jurisdiction Police Station along **NH-16** (modeled on Khordha / Tangi PS), supervising 3 Sub-Inspectors (Beat IOs) who operate the **CoERS/NIC `eDAR`** mobile application.
- **Device & Operational Reality:**
  - Carries a government Android smartphone (`eDAR` app + WhatsApp police wireless groups) over `4G`.
  - Responsible for `38 km` of high-speed NH-16 plus `45` revenue villages, VIP convoy security, night patrolling, excise raids, and court appearances.
- **Day-in-the-Life:**
  - At `1:40 AM`, a crash victim picked up by a private car or `108` ambulance is admitted `35 km` away at AIIMS Bhubaneswar or a private hospital in Cuttack. At `2:15 AM`, `NHA TMS 2.0 ↔ eDAR` fires a pending `PM-RAHAT` verification request to his station's queue with a strict **24-hour (`48h` critical) countdown**.
  - Because no patrol van saw the crash and the caller left no evidence, his Beat IO must physically drive `22 km` to the dark highway stretch in the morning to verify tire skid marks or search for witnesses - so he isn't suspended if a fraudulent non-road-accident slip-and-fall claim siphons ₹1.5 Lakh from the `MVAF`! When VIP bandobast or court duty intervenes, the `24-hour` clock silently expires - stripping a genuine ICU victim of cashless surgery and earning Inspector Patra a show-cause notice from the SP / District Collector.
- **Core Frustrations & Current Workarounds:**
  1. **Impossible Physical Verification Trap:** Cannot physically dispatch an IO to verify every night crash across a 38 km corridor within 24 hours, yet fears signing off blindly on `eDAR` without tamper-proof evidence in case NHA `NAFU` audits flag a staged accident (`R-05`).
  2. **Manual `VAHAN` / Hit-and-Run Paperwork:** Wastes hours cross-checking blurred CCTV clips on pen-drives to identify fleeing truck numbers and determine whether the case falls under Section 161 Hit-and-Run or insured third-party `MVAF` recovery.
- **Sourced Practitioner Evidence:**
  > *"Police verification delay in eDAR has emerged as the primary bottleneck hampering PM-RAHAT cashless trauma treatment rollout in Odisha, prompting the Development Commissioner to ask the DGP to issue strict compliance instructions to all SPs and IICs."* - **Times of India (Bhubaneswar Edition, Oct 2026)**.
- **Goals with CHAKADOLA:**
  - Open a **1-Tap Cryptographic `eDAR` Verification Card** (`F-07`) on his phone containing undeniable multi-sensor proof: redacted `RTSP` crash keyframe + `AIS-140` `$EPB`/collision frame + `108` EMT GPS-signed scene pickup + NH chainage polygon confirmation + `VAHAN` ANPR insurer match.
  - Tap **`APPROVE & MINT eDAR VICTIM ID`** in **90 seconds** from his desk or patrol jeep, knowing a signed **`BSA 2023 Section 63(4)(c)` Electronic Evidence Certificate** (`F-09`) protects him completely in departmental, `NAFU`, and `MACT` court audits.
- **What Would Make Him Churn / Stop Using CHAKADOLA (Kill Triggers):**
  - Being asked to approve low-confidence, single-sensor unverified claims that could expose his badge to `NAFU` insurance-fraud liability.
  - Having to re-type 25 fields already present in `eDAR` instead of a 1-tap pre-filled cryptographic payload.

---

### `P-05` - Debasis Behera: The Unconscious Lone Rural Two-Wheeler Crash Victim

- **Demographics & Epidemiological Grounding:**
  - **Age / Profile:** `26` years old; cold-storage logistics supervisor riding a `125cc` commuter motorcycle home at `11:30 PM` along an unlit semi-rural stretch connecting NH-16 to an industrial estate.
  - **Why `P-05` Represents India's Core Mortality Burden:** Per MoRTH *Road Accidents in India 2024/2025*, **two-wheelers account for `~45%` of all road crash deaths in India** (`>83,000` lives/year), and **adults aged `18–45` represent `66.1%` of all fatalities** - predominantly sole or primary household breadwinners.
- **Device, Network & Clinical Reality at `T = 0s`:**
  - Clipped by a speeding hit-and-run pickup truck (`Δv ≈ 48 km/h`), ejected into a roadside drainage verge `4 meters` below road grade.
  - Suffers closed severe TBI (`GCS 7`, obstructed airway in supine posture) + open tibial/femoral hemorrhage.
  - His `₹9,500` Android smartphone is inside his zipped jacket pocket with a cracked screen; cellular signal in the verge has dropped from `4G` to **`1 bar of 2G GSM` (`no packet data`)**. He **cannot** unlock a screen, dial `112`, press an SOS widget, or speak to an operator.
- **How Status Quo Fails `P-05`:**
  - Lies undiscovered in the roadside verge for `24 minutes` until a passing truck beam spots his reflector → waits `29 minutes` for `108` → dropped at a local PHC with no CT or `O-Neg` blood (`T+61 mins`) → waits `27 minutes` for secondary referral → arrives at SCB Cuttack at `T+118 mins` with irreversible hypoxic brain injury, while his family mortgages agricultural land because the hit-and-run `PM-RAHAT` claim timed out awaiting police `eDAR` inspection.
- **How CHAKADOLA Protects `P-05` Autonomously:**
  1. **Zero-Touch Detection (`T+0 to T+18s`):** Either the adjacent OMC petrol-pump RTSP camera (`F-01`), the offending commercial vehicle's `AIS-140` harsh-impact packet (`F-02`), Debasis's pocket PWA `1D-TCN` `IMU + Acoustic` detector firing a **160-byte `2G` GSM SMS** after the unanswered 15-second siren (`F-03`), or a `₹690` `Kavach-Tag` LoRa beacon (`F-16`) triggers `E-01` `CrashIncident` automatically.
  2. **Platinum-10 Stabilization (`T+4m`):** Bikash (`P-01`) arrives `450m` from his dhaba and follows CHAKADOLA's `<18 ms` Odia ATLS voice coach (`F-05`) to clear Debasis's airway via jaw-thrust (without removing his helmet!) and compress the leg bleed.
  3. **Zero Double-Transfer (`T+26m`):** Santosh (`P-02`) bypasses the unequipped local PHC (`F-06`) and delivers Debasis directly into Dr. Ipsita's (`P-03`) pre-warmed CT + neurosurgery trauma bay with `2 units O-Neg` waiting (`F-10`).
  4. **Instant ₹1.5L Cashless Cover & Privacy (`T+4m` post-alert):** Inspector Patra (`P-04`) approves the hit-and-run `MVAF` dossier in 90 seconds (`F-07`) so Debasis's family pays **₹0 upfront**, while `F-14` (`DPDP Sec 7(f)`) masks faces and transitions cleanly to Debasis's `ABDM` consent once he wakes up in the ICU.

---

## 3. Cross-Persona Design Constraints Matrix (Summary for Engineering & UI)

| Persona | Max Cognitive Budget | Mandatory Input Modality | Lighting / Contrast Theme | Offline / Low-Bandwidth Requirement |
| :--- | :--- | :--- | :--- | :--- |
| **`P-01` (`Rakshak`)** | `≤3` choices on screen; zero medical jargon | Hands-free Odia/Tamil/Hindi voice + `72 px` `YES/NO/REPEAT` buttons + QR show | High-visibility emergency contrast (`7:1+`), outdoor night readable | **100% offline capable** (`<8 MB` pre-cached PWA + Opus + `2G` SMS URI + offline `Ed25519` QR) |
| **`P-02` (`108` Crew)** | Glanceable `<2 second` map & hospital badge read | 1-tap navigation launch + 3-second camera QR scan | **`#0B0D12` Night-Shift Dark Mode** (zero windshield glare) | Cached corridor vector tiles (`PMTiles`) + local route queue across `4G→2G` culvert drops |
| **`P-03` (Hospital CMO)** | Zero typing during resuscitation; 1-tap per 8h shift | Audible chime + 1-tap `ACCEPT / DIVERT (CT DOWN)` | `#FCFCFC` Clinical Day / `#0B0D12` Night Shift auto-toggle | LAN fiber primary + lightweight `<4 KB` JSON SSE reconnect (`API-18`) |
| **`P-04` (Police SHO)** | `<90 seconds` total review-to-approval time | 1-tap cryptographic `APPROVE eDAR VICTIM ID` button | High-trust statutory dossier layout with clear evidence badges | Compressed `<60 KB` WebP redacted keyframe strip for fast `4G` field loading |
| **`P-05` (Crash Victim)** | **`0` interactions required** (`GCS ≤ 8` unconscious) | Passive edge sensors (`RTSP`, `AIS-140`, background `IMU+Audio`, `Kavach-Tag`) | `105 dB` + flashing full-screen 15s false-alarm cancel overlay | **`160-byte` `2G` GSM SMS** & BLE/LoRa store-carry-forward (`0 kbps` IP required) |
