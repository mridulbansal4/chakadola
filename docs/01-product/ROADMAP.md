# Product & Field Deployment Roadmap — CHAKADOLA (`ଚକାଡୋଳା`)
> Project: CHAKADOLA (ଚକାଡୋଳା) · Owner: Deployment Strategy & Government Partnerships Lead · Status: Final v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [PRD](./PRD.md) · [FEATURES](./FEATURES.md) · [METRICS](./METRICS.md) · [GTM](../07-business/GTM.md) · [PROCUREMENT](../07-business/PROCUREMENT.md)

---

## 1. Strategic Rollout Philosophy: Plug Into Existing State & CoERS Rails

Most emergency-tech hackathon projects die after finale day because they require a state government to rip-and-replace `108` CAD software, buy ₹50 Crore of proprietary highway cameras, or persuade 10 million motorists to pre-install a consumer app.

**CHAKADOLA (`ଚକାଡୋଳା`) is engineered for zero-capex Day-1 institutional adoption** (satisfying **CoERS Rule 04**):
1. **Immediate Beachhead (Odisha NH-16 Corridor):** Launching directly out of the **9 January 2027 PanIIT Odisha Summit in Bhubaneswar**, where Odisha's **Health & Family Welfare** and **Electronics & IT** portfolios sit under unified ministerial leadership alongside **Odisha Police (`eDAR`)** and **Odisha STA (`30,000 Rakshaks` + `AIS-140` VLTD backend)**.
2. **Overlay, Never Rip-and-Replace:** CHAKADOLA taps existing `AIS-140` TCP feeds (`F-02`) and OMC petrol-pump RTSP streams (`F-01`), mobilizes already-trained STA `Rakshaks` via zero-install WhatsApp/PWA links (`F-04`, `F-05`), and feeds clean routing/pre-auth webhooks into `108 EMAS`, `CoERS TPL`, `CoERS eDAR`, and `NHA TMS 2.0` (`F-06`, `F-07`).

---

## 2. Master Execution Timeline (Dec 2026 – Jan 2028)

```mermaid
gantt
    title CHAKADOLA (ଚକାଡୋଳା) Execution Roadmap: Hackathon MVP -> NH-16 Pilot -> National PM-RAHAT Scale
    dateFormat  YYYY-MM-DD
    axisFormat  %b '%y

    section Phase 0: CoERS Hackathon MVP
    Core Rust Crates + Vision MOI + Offline Rakshak PWA     :done,    p0a, 2026-12-18, 2026-12-28
    ADK/LangGraph PM-RAHAT + Replay Simulator + E2E Eval    :active,  p0b, 2026-12-28, 2027-01-05
    CoERS Finale & PanIIT Odisha Summit Demo (Bhubaneswar)  :milestone, m0, 2027-01-09, 1d

    section Phase 1: 30/60/90-Day NH-16 Pilot
    30d: STA AIS-140 Tap + 18 HFR/TPL Onboarding (BBSR-CTC) :         p1a, 2027-01-10, 30d
    60d: 500 NH-16 Rakshaks + 25 OMC RTSP Nodes + 108 Shadow:         p1b, 2027-02-09, 30d
    90d: Live eDAR/PM-RAHAT SHO Pilot (Khordha-Cuttack PS)  :         p1c, 2027-03-11, 30d
    90-Day Clinical & PM-RAHAT Audit with IITM CoERS        :milestone, m1, 2027-04-10, 1d

    section Phase 2: 6-Month DDHI 100-District Scale
    Odisha Statewide (30 Districts) + Tamil Nadu Corridor   :         p2a, 2027-04-11, 60d
    CoERS DDHI 100 High-Fatality Districts + BSCL ATCS Live :         p2b, 2027-06-10, 60d
    1,000 Kavach-Tag 2W Ghat Trial (Kalinga Ghat / NH-55)   :         p2c, 2027-06-15, 55d

    section Phase 3: 1-Year National DPI Federation
    NIC Central eDAR + NHA TMS 2.0 Production API Connector :         p3a, 2027-08-10, 90d
    GI Council Motor TP Insurer Fraud-Shield & 10 States    :         p3b, 2027-10-15, 90d
    National Golden-Hour & PM-RAHAT v2.0 Benchmark Release  :milestone, m3, 2028-01-15, 1d
```

---

## 3. Phase-by-Phase Deliverables, Partnerships & Hard Exit Gates

### Phase 0 — Hackathon Live MVP (`Dec 2026 – 9 Jan 2027`)
- **Objective:** Deliver a 100% locally runnable (`just demo`), zero-mockup cyber-physical system fulfilling **CoERS Rules 01–05** for Unstop `#1849206` and live stage demonstration at the **PanIIT Odisha Summit 2027 (Mayfair Sanctuary, Bhubaneswar)**.
- **Shipped Capabilities:**
  - All 14 `Must` and `Should` software features (`F-01` through `F-15`) running end-to-end across `crates/chakadola-ingestor`, `crates/chakadola-router`, `crates/chakadola-crypto`, `services/vision-moi`, `services/agent-orchestrator`, `apps/web`, and `apps/rakshak-pwa`.
  - Real `OSM` road graph and `18` real `ABDM HFR` trauma facilities mapped along the **NH-16 Khordha–Bhubaneswar–Cuttack** corridor.
  - Complete open-hardware design package (`F-16`) for the `₹690` `Kavach-Tag` and `₹1,450` `Rakshak-Box`.
- **Exit Gate:** All 10 release criteria in [PRD.md Section 9](./PRD.md#9-release-criteria-definition-of-done-for-hackathon-submission--pilot-readiness) green (`<1.8 ms` ingest, `<4 ms` routing, `<18 ms` Opus ATLS voice, `0%` medical hallucination, `100%` offline PWA pass).

---

### Phase 1 — The 30 / 60 / 90-Day Beachhead Pilot (`NH-16 Balugaon–Tangi–Khordha–Bhubaneswar–Cuttack`, `96 km` Seeded / `120 km` Administrative Corridor)

Why this exact `96 km` seeded NH-16 stretch (`Km 0` Balugaon to `Km 96` SCB Cuttack)? It carries Odisha's densest freight + two-wheeler mixed traffic (`Tangi`, `Khordha Bypass`, `Gohiria Square`, `Pahala`, `Phulnakhara`), yet sits within `10–40 minutes` of Eastern India's premier public and private trauma hubs (**AIIMS Bhubaneswar**, **SCB Medical College Cuttack**, **Capital Hospital**, and `PM-RAHAT`-empanelled tertiary hospitals).

#### Days 1–30 (`Jan – Feb 2027`): Data-Tap & Silent Shadow Validation
- **Institutional MoUs Executed:**
  1. **Odisha Lead Agency on Road Safety (STA) & OCAC (Electronics & IT Dept):** Read-only consumer socket on `vltd.odishatransport.gov.in` (`AIS-140` `$EPB`/`$PVT` feed, `F-02`) under SDC/MeitY cloud residency.
  2. **Directorate of Health Services (DHS Odisha) + IIT Madras CoERS:** Baseline `CoERS TPL` audit across all `18` corridor hospitals (`AIIMS BBSR`, `SCB Cuttack`, `Capital Hospital`, `Khordha DHH`, `CHC Tangi`, and `13` empanelled facilities) + 1-tap WhatsApp/PWA Shift Heartbeat onboarding (`F-10`).
- **Technical Milestone:** Run `chakadola-router` (`F-06`) in **Shadow Mode** alongside live `108 EMAS` dispatches for 30 days to measure exact counterfactual double-transfer savings without disrupting active EMS operations.
- **Day-30 Exit Gate:** `≥90%` shift-heartbeat compliance across participating ERs; `<0.1%` false-crash trigger rate on live STA `AIS-140` stream.

#### Days 31–60 (`Feb – Mar 2027`): Platinum-10 `Rakshak` & Roadside Edge Activation
- **Field Rollout:**
  - Onboard **`500` STA-certified `Rakshaks`** (dhaba owners, OMC/IOCL fuel-pump staff, auto-stand heads, toll marshals) along the `65 km` corridor onto `apps/rakshak-pwa` (`F-04`, `F-05`, `F-08`) in Odia and Hindi.
  - Deploy **`25` containerized `vision-moi` (`F-01`, `F-14`) Jetson Orin Nano edge nodes** connected to existing RTSP NVRs at highway fuel stations and NHAI blackspot junctions (`Tangi`, `Pahala`, `Manguli`).
  - Equip **`18` corridor `108 EMAS` ALS/BLS ambulances** with the `#0B0D12` Night-Shift CHAKADOLA EMT routing sheet + QR `PoA` scanner (`P-02`).
- **Day-60 Exit Gate:** Median crash-to-`Rakshak` on-scene arrival **`<6.5 minutes`** on covered blackspots; `0` rejected hospital arrivals due to unannounced CT downtime.

#### Days 61–90 (`Mar – Apr 2027`): Live `eDAR ↔ PM-RAHAT` SHO Bridge & Clinical Audit
- **Statutory Integration:**
  - Activate the **1-Tap Police SHO `eDAR` Verification Dossier (`F-07`)** and **`BSA 2023 Section 63` Certificate (`F-09`)** across **`8` jurisdictional Police Stations** along Khordha, Bhubaneswar UPD, and Cuttack UPD under Odisha DGP Road Safety Cell supervision.
  - Connect Zero-PII `Rah-Veer` `Ed25519` claim verification (`F-08`) to the Khordha & Cuttack **District Collectorate Road Safety `PFMS` cells**.
- **Day-90 Exit Gate (Independent CoERS Clinical & Policy Evaluation):**
  - Secondary inter-hospital transfers for severe trauma (`ISS ≥ 16`) reduced by **`≥75%`** vs. historical corridor baseline;
  - `PM-RAHAT` 24h/48h police `eDAR` verification timeout rate reduced from **`19.3%` baseline to `<1.0%`**;
  - `100%` of participating Good Samaritans verified with **zero PII stored in police `eDAR` tables**.

---

### Phase 2 — 6-Month Multi-Corridor & CoERS `DDHI` Expansion (`Apr – Oct 2027`)
- **Odisha Statewide Highway Expansion:** Scale across **NH-55** (Cuttack–Dhenkanal–Angul–Sambalpur coal/industrial corridor) and **NH-26 / Kalinga Ghat**, deploying **`1,000` physical `₹690` `Kavach-Tag` LoRa beacons** + **`40` solar `Rakshak-Box` gateways** (`F-16`) funded via CSR (mining/steel PSUs & two-wheeler OEM road-safety mandates).
- **CoERS `DDHI` (Data-Driven High-Impact) 100-District Rollout:** Partner with **IIT Madras CoERS** to bundle CHAKADOLA as the **live `0–60 minute` operational plugin** alongside `CoERS TPL`, `VEERA`, and `Sanjaya` across Tamil Nadu (`NH-44` / `NH-48` Chennai–Vellore–Krishnagiri, leveraging Tamil `ta-IN` `Bhashini/IITM/TTS` voice stack) and top-fatality `DDHI` districts in Uttar Pradesh, Maharashtra, and Karnataka.
- **Smart City `ATCS` Hardware Link (`F-12`):** Live REST/NTCIP adapter integration with **Bhubaneswar Smart City Limited (`BSCL`)** and **Chennai Smart City** `ATCS` central servers for bounded green-corridor leases approaching tertiary medical colleges.

---

### Phase 3 — 1-Year Nationwide `PM-RAHAT` DPI & Motor Insurer Rollout (`Oct 2027 – Jan 2028`)
- **National API Federation (MoRTH / NICSI / NHA):**
  - Standardize `API-10`/`API-11` as an official **NIC `eDAR` Multi-Sensor Pre-Verification Webhook** and **NHA `TMS 2.0` / `ABDM UHI` Trauma Routing Microservice** across all states implementing `PM-RAHAT` (`S.O. 2489(E)`).
- **General Insurance Council (`GI Council`) & `NAFU` Anti-Fraud Partnership:**
  - Under `PM-RAHAT`, insured-vehicle crashes (`MVAF` Insured Account) are reimbursed by Motor Third-Party (`TP`) insurers, who lose ₹1,000+ Crore annually to staged/fabricated MACT and hospital claims. Offer CHAKADOLA's **`RFC 6962` Merkle + `BSA 2023 Sec 63` Multi-Sensor Verification API (`F-09`)** to GI Council / `NAFU` claims desks, creating a self-sustaining B2B/B2G SaaS + per-verified-claim sustainability engine (detailed in [BUSINESS_MODEL.md](../07-business/BUSINESS_MODEL.md)).

---

## 4. Institutional Partnership & Ownership Matrix (CoERS Rule 04)

| Partner Institution | Exact Role in Production Operation | Value Unlocked for Partner | CHAKADOLA Interface |
| :--- | :--- | :--- | :--- |
| **IIT Madras CoERS & RBG Labs** | Academic & scientific steward (`TPL`, `eDAR`, `VEERA`, `Sanjaya`, `RATH` standards) | Turns static `TPL` assessments and `eDAR` forms into a real-time life-saving loop; receives enriched `MOI` GeoJSON (`F-15`). | `API-05`, `API-07`, `API-16` |
| **State Health Dept / NHM & `108 EMAS` Operator** | Owns ambulance dispatch SOPs & government hospital `TPL` shift heartbeats | Slashes double-transfer deaths (`1.9%` readiness bottleneck) & eliminates 27-min referral ambulance waits. | `apps/web/emt`, `apps/web/hospital` (`API-05..09`) |
| **State Transport Authority (Odisha STA)** | Owns `AIS-140` VLTD feed & `30,000+` `Rakshak` volunteer network + `Rah-Veer` `PFMS` payouts | Multiplies `Rakshak` utilization 10× and unlocks zero-harassment ₹25,000 `Rah-Veer` disbursement (`F-04`, `F-08`). | `API-02`, `API-06`, `API-12`, `API-13` |
| **State Police HQ (DGP Road Safety / `eDAR` Nodal)** | Jurisdictional SHOs approve `eDAR Victim IDs` (`P-04`) | Eliminates 2:00 AM 25 km verification trips & ends DGP/DC show-cause notices over `19.3%` `PM-RAHAT` timeouts. | `apps/web/police` (`API-10`, `API-11`, `API-14`) |
| **NHA (`TMS 2.0` / `ABDM` / `NAFU`) & GI Council** | Administers `PM-RAHAT` ₹1.5L cashless payouts & `MVAF` insurer recoveries | Protects genuine crash victims from 24h timeouts while blocking staged-crash fraud via `BSA Sec 63` Merkle proofs. | `API-09`, `API-10`, `API-14` |
