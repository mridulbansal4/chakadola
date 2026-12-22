# VISION - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA (`ଚକାଡୋଳା`)** · Owner: Founder-CEO & Chief Systems Philosopher · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](./PROJECT_BRIEF.md) · [PITCH](./PITCH.md) · [HACKATHON_PLAN](./HACKATHON_PLAN.md) · [PRD](../01-product/PRD.md) · [METRICS](../01-product/METRICS.md) · [ROADMAP](../01-product/ROADMAP.md) · [IMPACT](../07-business/IMPACT.md)

---

## 1. The Civilizational & Philosophical Narrative: Eyelid-Less Eyes on the Grand Road

In the sacred iconography of Kalinga and Odisha, Mahaprabhu Shree Jagannath is revered as **`CHAKADOLA` (`ଚକାଡୋଳା`)** - *The Lord of the Round, Eyelid-Less Eyes*. Why did ancient sculptors carve those eyes without eyelids? Because a protector with eyelids must blink; and in the fraction of a second that the protector blinks, a vulnerable traveller on the *Bada Danda* (the Grand Road) can fall unseen.

Today, India's highways blink 506 times every single day.

Per the Ministry of Road Transport and Highways ([Road Accidents in India 2024](https://morth.gov.in/backend/documents/uploaded/1781177676_V1gUW8tJWT.pdf) and [Road Accidents in India 2025](https://morth.gov.in/backend/documents/uploaded/Road%20Accidents%20in%20India%202025.pdf)), India's national crash severity - deaths per 100 reported road accidents - climbed relentlessly from **`21.6` in 2005** to **`36.3` in 2024** (`1,77,175` deaths) and an all-time high of **`36.7` in 2025** (`5,03,945` crashes; `1,84,769` deaths). In Odisha, the host state of the **PanIIT Odisha Summit 2027**, crash severity reached **`49.6` in 2024** and **`50.7` in 2025** (`6,483` deaths): statistically, **more than one human life is extinguished for every two reported crashes**. Two-thirds (`66.1%`) of the dead are working-age breadwinners aged `18–45`.

The tragedy is not that India lacks physical or digital assets. Over the past five years, India and IIT Madras CoERS have constructed extraordinary individual organs of a modern trauma state:
- **IIT Madras CoERS & MoRTH** built `eDAR` (accident registry), `TPL` (`tpl.coers.in` hospital trauma tiering), `VEERA` (rapid extrication units), `Sanjaya`, and Odisha's `RATH`.
- **NHA & MoHFW** built `ABDM HFR`, `e-RaktKosh` (`UHI nic2008:86906`), and **`TMS 2.0`**, which since 13 February 2026 administers **`PM-RAHAT`** (`Gazette S.O. 2489(E)` - ₹1.5 Lakh cashless trauma care for 7 days).
- **State Transport & Health Authorities** mandated `AIS-140` telemetry boxes on commercial vehicles, deployed `108` ambulances, and trained `30,000+` roadside citizen `Rakshaks` in Odisha alone (`12,865+` actively certified on primary corridors), backed by the ₹25,000 **`Rah-Veer`** Good Samaritan scheme.

**Yet `1,84,769` Indians still died in 2025 because zero real-time nervous system binds these static organs together between Minute `0` and Minute `60`.**
1. When a lone two-wheeler rider skids off NH-16 near Tangi at 1:40 AM, no system sees the crash unless a conscious human unlocks a phone and dials `112`.
2. When a bystander stops, fear of `Rah-Veer Clause 7.1` police-letterhead PII registration (`name, phone, residential address`) deters `33%` of witnesses from engaging.
3. When the `108` ambulance arrives, legacy Euclidean routing drops the `GCS 6` traumatic brain injury victim at the nearest PHC/CHC (`98.1%` of corridor hospitals lack full trauma readiness), triggering a fatal **58-minute double-transfer** (`27-minute` secondary referral lag in Odisha).
4. Even when the victim reaches a private empanelled ICU alive, **`19.3%` of `PM-RAHAT` victims nationwide (`4,332` of `22,481` cases per Lok Sabha Reply `AU3077`, 31 July 2026) lose their ₹1.5 Lakh cashless cover** because an overloaded Police SHO could not physically verify the crash on `eDAR` before the 24-hour `TMS 2.0` statutory timeout cliff.

### Vision Statement
> **To build the eyelid-less cyber-physical trauma nervous system of the developing world - so that no crash victim on any highway bleeds out unseen, gets dropped at an unequipped hospital, or loses life-saving surgery to a bureaucratic clock.**

### Mission Statement
> **Connect every existing roadside camera, `AIS-140` vehicle box, ₹8,000 smartphone, community `Rakshak`, `108` ambulance, `CoERS TPL` trauma bay, `e-RaktKosh` blood bank, and `eDAR ↔ NHA TMS 2.0` cashless ledger into a deterministic, sub-second closed loop that turns India's Golden Hour from a slogan into a mathematical guarantee.**

---

## 2. North-Star Metric (`NSM`) & Governing Invariants

We reject vanity metrics such as consumer app installs, dashboard heatmaps, or raw SOS pings. **CHAKADOLA (`ଚକାଡୋଳା`)** holds itself accountable to a single compound clinical-and-financial survival invariant defined in [METRICS.md](../01-product/METRICS.md):

> **North-Star Metric (`VGHDTA-C`):** **Verified Golden-Hour Definitive Trauma Admissions with Pre-Authorized Cashless Cover**

$$\text{VGHDTA-C Rate} = \frac{\sum_{i \in \mathcal{I}_{\text{severe}}} \mathbb{I}\Big(t_{\text{definitive}}(i) - t_{\text{crash}}(i) \le 60\text{ min}\Big) \cdot \mathbb{I}\Big(\text{CapMatch}\big(h^*(i), \hat{\mathbf{s}}(i)\big) = 1\Big) \cdot \mathbb{I}\Big(\text{PM\_RAHAT\_Unlocked}(i) = 1\Big)}{\left|\mathcal{I}_{\text{severe}}\right|}$$

A crash orchestration counts as a **North-Star Success (`1`)** if and only if all three conditions hold simultaneously:
1. **Temporal Guarantee (`≤ 60 min`):** The severe trauma patient (`ISS ≥ 16` / critical `E-04` vector) crosses the resuscitation bay of the definitive surgical hospital within 60 minutes of crash `T0` (`E-01`), with Platinum-10 hemorrhage/airway coaching initiated in `<6 minutes` (`IM-02`).
2. **Clinical Capability Guarantee (`CapMatch = 1`):** The first-hop destination possesses live shift-verified **CoERS `TPL`** (`E-05`: working CT, neurosurgeon/orthopedic surgeon on call, ventilator/OT) and **`e-RaktKosh`** blood (`E-06`: `O-Neg`/compatible PRBC) matching injury vector $\hat{\mathbf{s}}$ - requiring **zero secondary inter-hospital transfer** (`IM-04`) (save for intentional 8-minute airway pit-stops under `R-02`).
3. **Financial Guarantee (`PM_RAHAT_Unlocked = 1`):** Jurisdictional police `eDAR Victim ID` (`E-11`) is cryptographically verified well inside the `S.O. 2489(E)` window (`p95 < 15 min`, `IM-05`), locking in ₹1,50,000 cashless care on `NHA TMS 2.0` with **₹0 upfront family deposit**.

---

## 3. First-Principles Design Axioms (Our Non-Negotiable Engineering Constitution)

1. **Deterministic Safety Over Generative Theatre (`R-01`):** Large Language Models (`M-04`) reason over multi-frame visual anomalies and summarize structured ER briefs, **never** free-generate medical instructions to a panicked bystander. Every spoken clinical instruction (`F-05`) is a pre-verified, trauma-surgeon-audited ATLS Opus prompt (`<18 ms` start, `0.0%` hallucination).
2. **Overlay Existing Rails, Never Rip-and-Replace (`Rule 04`):** States will not scrap `108` CAD, `eDAR`, `CoERS TPL`, or `TMS 2.0`. CHAKADOLA is the low-latency Rust + Agentic protocol bridge (`API-01` to `API-18`) that makes every existing government asset `10×` smarter on Day 1 with zero highway capex.
3. **Capability-Time Routing Beats Euclidean Proximity (`F-06`):** Driving 9 minutes to a PHC without a CT scanner or `O-Negative` blood kills a severe TBI victim at Minute 58. Driving 22 minutes directly to a pre-warmed `TPL` Level-1 trauma center - while inserting an **8-Minute Stabilize-and-Roll CHC Pit-Stop** strictly when `airway != PATENT` (`R-02`) - maximizes human survival probability $P(\text{survival} \mid \hat{\mathbf{s}}, t)$.
4. **Zero-Install, 2G-First, Bloody-Hands UX (`F-03`, `F-04`):** Rural crashes happen on ₹8,000 Android phones (`Snapdragon 680`), in monsoon rain, with cracked screens and 2G signal drops. Our responder PWA (`apps/rakshak-pwa`) requires zero Play Store install, zero OTP login, `<8 MB` offline cache, `≥72 px` high-contrast touch targets, and cascades automatically from `HTTPS` to `160-byte GSM 2G SMS` to `BLE/LoRa` (`F-16`).
5. **Cryptographic Trust Without Surveillance (`F-08`, `F-09`, `F-14`):** Good Samaritans earn ₹25,000 `Rah-Veer` rewards via ephemeral `Ed25519` proofs where police `eDAR` tables store **zero PII (`0 bytes`)**, while staged-crash fraudsters face court-admissible **RFC 6962 `SHA-256` Merkle proofs** certified under **Bharatiya Sakshya Adhiniyam (`BSA`) 2023 Section 63(4)(c)**.
6. **Radical Engineering Honesty (`CoERS Rule 02`):** A life-safety system that hides its failure envelope kills people. We benchmark and publish exact precision/recall degradation across nighttime high-beam glare, monsoon deluge, dense fog, and rural zero-CCTV dead zones - and engineer orthogonal non-visual fallbacks (`AIS-140`, `1D-TCN` IMU+Audio, `Kavach-Tag` LoRa) where cameras go blind.

---

## 4. The 1-Year / 5-Year / 10-Year Trajectory (First-Principles Scaling Roadmap)

```mermaid
timeline
    title CHAKADOLA (ଚକାଡୋଳା) Civilizational Scaling Trajectory (2027 - 2037)
    section Year 1 (2027-2028) : Odisha NH-16 & CoERS DDHI 100 Districts
        Jan-Apr 2027 : 90-Day NH-16 Bhubaneswar-Cuttack-Khordha Pilot (18 HFR hospitals, 500 Rakshaks, 8 Police Stations)
        May-Oct 2027 : Odisha Statewide (30 Districts, 12,865+ STA Rakshaks, EMAS-108, RATH) + Tamil Nadu NH-44/48
        Nov 2027-Jan 2028 : CoERS DDHI 100 High-Burden Districts across 17 States; PM-RAHAT timeout cut from 19.3% to <1%
    section Year 5 (2031) : Bharat Sovereign Trauma DPI
        1.46 Lakh km NH + SH : Every National & State Highway commercial vehicle (AIS-140), fuel-pump NVR, and 108 fleet federated
        National Crash Severity : Reduced from 36.7 deaths/100 crashes (2025) to <18.0 (~90,000+ lives saved annually)
        Actuarial Equilibrium : Integrated into GI Council Motor TP & NHA TMS 2.0 national settlement rails
    section Year 10 (2036) : Global South Open Trauma DPI (UPI of Emergency Care)
        BIMSTEC, ASEAN & Africa : Exported via India Stack / MEA DPI diplomacy to 40+ LMICs (Bangladesh, Nepal, Sri Lanka, Kenya, Nigeria, Vietnam)
        OEM Silicon Standard : 85 KB 1D-TCN + Ed25519 SOS pre-flashed into every sub-$100 Android & 2W ECU sold in the Global South
```

| Horizon | Geographic & Infrastructure Footprint | Clinical & Financial Outcome Targets | Institutional & Economic Model |
| :--- | :--- | :--- | :--- |
| **1-Year Picture (`Jan 2028`)** | **Odisha Statewide (`30` districts, anchored on NH-16 & NH-55)** + **CoERS `DDHI` 100 High-Fatality Districts** across 17 states (`~18,000 km` highway mesh; `2,200+` `TPL`-mapped hospitals; `45,000+` `Rakshaks`). | Corridor secondary double-transfers reduced by **`≥75%`**; `PM-RAHAT` police `eDAR` timeout slashed from **`19.3%` to `<0.8%`**; **`3,800–5,200` lives saved** in Year 1 cohorts. | Odisha AI Gazette PoC/Scale award + State NHM/Road Safety Fund SaaS (`₹18,000/km/yr`) + GI Council insurer pilot ([FINANCIALS.md](../07-business/FINANCIALS.md)). |
| **5-Year Picture (`2031`)** | **Every National (`1.46 Lakh km`) & Major State Highway (`1.8 Lakh km`) in Bharat**; native NIC `eDAR`, NHA `TMS 2.0`, `ABDM UHI`, and `112/108` CAD standard protocol layer; `5M+` two-wheelers carrying OEM/CSR `Kavach-Tag` beacons. | India's national crash severity bent down from **`36.7` (`2025`) → `<18.0` deaths per 100 crashes**, fulfilling India's **UN Decade of Action `50%` mortality reduction pledge** (`~90,000+` lives & `~2.5%` GDP preserved/yr). | Self-sustaining national B2G + Motor TP Insurer anti-fraud utility (`₹160+ Cr` ARR at `84%+` gross margin; `15×–25×` actuarial insurer ROI). |
| **10-Year Picture (`2036`)** | **Open Trauma Digital Public Infrastructure (`OpenTrauma-DPI`) for the Global South** across **BIMSTEC, ASEAN, Sub-Saharan Africa & LATAM**, where `92%` of the world's `1.19 million` road deaths occur on identical mixed-traffic, resource-constrained corridors. | **`3,50,000+` annual trauma deaths averted globally**; sub-5-minute cashless trauma pre-authorization and capacitated routing established as a universal WHO/UN emergency care standard. | Exported via India's **Global DPI Repository (`GDPIR`)** alongside **UPI, Aadhaar/MOSIP, and Beckn/ONDC** - open protocol specs paired with sovereign state cloud orchestration. |

---

## 5. Why December 2026 – January 2027 Is the Exact Historical Inflection Point

Five years ago, **CHAKADOLA (`ଚକାଡୋଳା`)** would have been legally, technically, and financially impossible. Five distinct tectonic shifts converged in **2025–2026** to open this exact window:

1. **Statutory Inflection (`13 Feb 2026` - `PM-RAHAT` Launch & Its `19.3%` Operational Crisis):**
   - MoRTH operationalized **Section 162 & 164B MV Act** via [Gazette `S.O. 2489(E)`](https://gazettetracker.com/g/CG-DL-E-06062025-263647), linking **`CoERS eDAR ↔ NHA TMS 2.0`** for ₹1.5 Lakh cashless care. Within five months, [Lok Sabha Replies `AU3077/AU3230` (31 July 2026)](https://sansad.in/getFile/lsapps/loksabhaquestions/annex/188/AU3077_hHaMmx.pdf) exposed the **`19.3%` (`4,332` victim) police `eDAR` timeout cliff**, culminating in **Odisha's October 2026 emergency directive** where the Development Commissioner ordered the DGP to resolve `eDAR` verification delays ([Times of India, Oct 2026](https://timesofindia.indiatimes.com/city/bhubaneswar/police-delay-hampers-pm-rahat-rollout-in-odisha-dgp-asked-to-act/articleshow/134676958.cms)). State DGs of Police and Health Secretaries are actively searching for an automated, fraud-proof `eDAR` verification bridge *right now*.
2. **Good Samaritan & Evidentiary Law Inflection (`BSA 2023 Sec 63` + `Rah-Veer` Apr 2025 + `DPDP Act 2023`):**
   - MoRTH raised Good Samaritan rewards 5× to **₹25,000** (`Rah-Veer`), creating massive responder upside throttled only by Clause 7.1 PII friction (`F-08`). Simultaneously, **Bharatiya Sakshya Adhiniyam (`BSA`) 2023 Section 63(4)(c)** standardized hash-verified electronic evidence certificates (`F-09`), and **`DPDP Act 2023 Section 7(f)`** explicitly legalized consent-exempt vital-interest processing during medical emergencies (`F-14`).
3. **Procurement Policy Inflection (`Odisha Artificial Intelligence Policy-2025`, `Res. 3227/E&IT`):**
   - Odisha's Electronics & IT Department notified the **Odisha Artificial Intelligence Policy-2025** (`Resolution No. 3227/E&IT` dated `18.06.2025`; Operational Guidelines gazetted `30.03.2026`), empowering Odisha departments and `OCAC` under Startup Odisha / Odisha DFPR PoC rules to award **direct startup PoC work orders up to `₹10 Lakh` incl. GST (`₹8.40L` excl. GST)** and **up to `₹50 Lakh` post-pilot scale contracts** - while guaranteeing **`100%` startup core Intellectual Property retention**. Even better: **Dr. Mukesh Mahaling** holds Cabinet charge of **BOTH Health & Family Welfare AND Electronics & IT** in Odisha and sits at the **9 January 2027 PanIIT Odisha Summit** finale!
4. **Sovereign Indic Voice & Multimodal Edge AI Inflection (`2026`):**
   - Sub-15ms INT8 `YOLO11s` (`M-01`), `85 KB` WASM SIMD `1D-TCN` crash classifiers (`M-03`), **Google ADK `2.17.1` + Gemini 2.5 Flash** on Mumbai `asia-south1` (`M-04`), and production-grade **Odia/Tamil ASR & TTS via Sarvam AI (`Saaras v3` / `Bulbul v2`) and MeitY `Bhashini` (`Bhashini/IITM/TTS`)** (`M-06`) crossed the latency and cost threshold (`<₹0.80` total AI compute per crash!) only in 2026.
5. **Actuarial MACT Backlog Crisis (`₹96,257 Crore` Locked Liability):**
   - India's Motor Accident Claims Tribunals (`MACT`) now carry **`10.73 Lakh` pending cases representing `₹96,257 Crore` in locked liability**, while Motor Third-Party insurers pay out **`₹32,422 Crore/year`** (`₹8.06 Lakh` average; `₹15–35 Lakh` for working-age fatalities). Converting fatal crashes into functional Golden-Hour survivals and blocking staged-crash fraud is now an urgent balance-sheet priority for every insurer in the General Insurance Council.

---

## 6. Amazon Working-Backwards Press Release & Brutal FAQ (`PR / FAQ`)

### 6.1 Future Press Release (Dated: 14 April 2027 - 90 Days Post-Finale)

> **FOR IMMEDIATE RELEASE - BHUBANESWAR / CHENNAI, 14 APRIL 2027**
>
> **Odisha & IIT Madras CoERS Complete 90-Day `CHAKADOLA` (`ଚକାଡୋଳା`) Live Highway Pilot on NH-16: Secondary Trauma Transfers Cut by 81%, `PM-RAHAT` ₹1.5-Lakh Cashless Police Timeouts Drop from 19.3% to 0.4%**
>
> **BHUBANESWAR:** Ninety days after its unveiling at the PanIIT Odisha Summit on 9 January 2027, the Department of Health & Family Welfare, Electronics & IT Department, State Transport Authority (STA), and Odisha Police - in scientific partnership with the Centre of Excellence for Road Safety (CoERS), IIT Madras - today released the audited clinical and statutory outcomes of **`CHAKADOLA` (`ଚକାଡୋଳା`)** across the 120 km **NH-16 Khordha–Bhubaneswar–Cuttack** highway corridor.
>
> Operating with zero new highway camera capex across `18` `ABDM HFR` hospitals (anchored by AIIMS Bhubaneswar, SCB Medical College Cuttack, and Capital Hospital), `18` `108 EMAS` ambulances, `8` jurisdictional police stations, `25` fuel-station RTSP cameras, and `500` STA-certified roadside `Rakshaks`, CHAKADOLA orchestrated `312` verified moderate-to-critical highway crashes during the 90-day trial:
> - **Platinum-10 Response:** Nearby certified `Rakshaks` arrived on scene in a median **`5.4 minutes`**, guided hands-free in Odia by deterministic ATLS audio prompts (`0` unsafe clinical instructions across `1,248` voice turns).
> - **Elimination of Double-Transfer Deaths:** By routing `108` ambulances via live **CoERS `TPL`** shift capabilities and **`e-RaktKosh`** blood stock rather than shortest Euclidean distance, secondary inter-hospital transfers for severe trauma (`ISS ≥ 16`) fell by **`81.4%`** (from `48.5%` historical baseline to `9.0%`), cutting median crash-to-definitive-CT/OT admission from **`58 minutes` to `26 minutes`**.
> - **End of the `PM-RAHAT` Timeout Crisis:** Using CHAKADOLA's multi-sensor cryptographic crash dossier and **BSA 2023 Section 63** certificate, jurisdictional Police SHOs approved `eDAR Victim IDs` in a median **`4.2 minutes`** (down from `19.4 hours`), reducing `NHA TMS 2.0` 24-hour cashless timeouts from **`19.3%` to `0.4%`** and unlocking `₹2.84 Crore` in zero-deposit trauma care.
> - **Zero-PII Good Samaritan Rewards:** `94` citizens received **₹25,000 `Rah-Veer`** `PFMS` payouts verified via `Ed25519` cryptographic handshakes with **zero bystander phone numbers or addresses stored in police `eDAR` databases**.
>
> *"In October 2026, police verification delays and inter-hospital referrals were costing Golden-Hour lives across Odisha,"* said **Inspector R. K. Patra**, SHO along NH-16 Khordha. *"With CHAKADOLA, my phone receives a tamper-proof `AIS-140` and CCTV kinematic certificate within 60 seconds of impact. I verify genuine crashes in one tap without pulling a patrol jeep 22 km off highway duty at 2:00 AM, and hospital surgeons start operating immediately."*
>
> *"CoERS built `TPL`, `eDAR`, `VEERA`, and `Sanjaya` to bring engineering rigour to Indian road safety,"* added the **CoERS Scientific Evaluation Lead at IIT Madras**. *"CHAKADOLA provides the missing real-time `0–60 minute` cyber-physical nervous system that binds them together - and we are now scaling it across Odisha's 30 districts and the CoERS `DDHI` 100 high-burden district network."*

---

### 6.2 Brutal Executive & Engineering FAQ (10 Hardest Questions)

**Q1. Why won't an overloaded ER nurse simply forget to update hospital availability, turning `CoERS TPL` routing into stale garbage (`R-03`)?**
Because CHAKADOLA bans complex 40-field hospital web portals. Every 8-hour nursing shift change triggers a single PWA/WhatsApp pulse card (`API-07`) with three giant 1-tap states: **`[ ALL GREEN ]` · `[ CT / OT DOWN ]` · `[ ICU FULL ]`** (`<3 seconds`). Furthermore, every `108` drop-off (`API-08`) auto-decrements available trauma bays for 30 minutes, every ER diversion click writes a SHA-256 audit leaf visible to the District CMO (`E-12`), and any hospital silent past 8 hours automatically receives a `0.75×` staleness penalty in `M-08`.

**Q2. What if a severe TBI patient also has acute airway obstruction (`GCS 5`, blood/vomit in airway) and the nearest `TPL` Level-1 neurosurgery center is 42 minutes away (`R-02`)?**
Blindly bypassing every local clinic for 42 minutes would cause hypoxic cardiac arrest in 10 minutes. Our Rust solver (`M-08` in `crates/chakadola-router`) enforces the **Two-Tier "8-Minute Airway Stabilize-and-Roll" Constraint**: whenever `airway_status != PATENT` or `exsanguination_uncontrolled == true` AND $T_{\text{definitive}} > 20\text{ min}$, the solver routes first to an intermediate `≤10 min` `PM-RAHAT` stabilization CHC (`pitstop_hfr_id` in `E-08`), **holds the same ALS `108` ambulance idling at the ER bay door (`0-min` secondary dispatch lag!)** for rapid airway intubation/tranexamic acid + IV pressure stabilization, and immediately rolls straight to the pre-alerted `TPL` Level-1 neurosurgeon.

**Q3. Why wouldn't criminal syndicates stage fake crashes at 3:00 AM to farm ₹1,50,000 `PM-RAHAT` hospital payouts plus ₹25,000 `Rah-Veer` rewards (`R-05`)?**
CHAKADOLA requires **multi-modal physical entropy plus clinical surgical sign-off**:
1. Auto-green SHO pre-auth (`F-07`) triggers **only** when $\ge 2$ independent physical sensors corroborate high-energy kinematics (`RTSP` optical-flow $\Delta v$ + `AIS-140` `$EPB` hardware CRC-16 + smartphone `1D-TCN` `>6g` shock + telecom `Cell-ID/LAC` co-location) sealed in an RFC 6962 Merkle chain (`E-12`). Single-sensor walk-ins route to a yellow manual-review queue.
2. Under `Rah-Veer` guidelines and `F-08`, the ₹25,000 DBT unlocks **only** after (a) a physical `108` EMT cryptographically co-signs the bystander's `Ed25519` QR within `<50 meters` of the crash geohash, **and** (b) the receiving hospital CMO certifies *Major Trauma (`ISS ≥ 16` / cranial, spinal, or major surgical admission)* on `NHA TMS 2.0`. Minor scrapes pay ₹0.

**Q4. If police `eDAR` receives zero PII for the Good Samaritan (`H(pk_B)` only), how does the District Collector actually disburse ₹25,000 via `PFMS` without enabling Sybil payouts (`F-08`)?**
Separation of cryptographic realms: Police `eDAR` (`E-10`) records only `SHA-256(pk_B)` + the EMT's `Ed25519` signature, so local police stations never see the bystander's name, phone, or address (`0 bytes` PII). Later, from home, if and only if the bystander voluntarily chooses to claim the reward, their PWA signs a challenge directly to the **District Magistrate / STA `PFMS` DBT Escrow Vault** (a separate financial fiduciary boundary under Section 134A MV Act), binding `pk_B` to an Aadhaar-seeded bank account hash solely for treasury payout - never written back to police `eDAR`.

**Q5. Doesn't using AI for emergency triage trigger CDSCO Class C/D Software-as-a-Medical-Device (`SaMD`) regulatory freezes (`R-12`)?**
No, by strict architectural design. Under CDSCO MDR 2017 / IMDRF SaMD guidelines, CHAKADOLA performs **no autonomous physiological diagnosis, vital-sign interpretation, or novel therapeutic prescription**. `F-05` simply plays verbatim **WHO Basic Emergency Care (BEC) / Indian Red Cross / STA `Rakshak` standard first-aid protocol instructions** (identical to printed government first-aid cards), and `F-06` presents ranked facility logistics recommendations with explicit bypass reasons (`NO_FUNCTIONAL_CT`, `ZERO_ONEG_PRBC`) under human EMT/CMO override authority.

**Q6. Where does Computer Vision fail - and what happens on a pitch-black, monsoon-flooded rural Odisha ghat road with zero CCTV and zero 4G (`CoERS Rule 02`)?**
Vision (`M-01`) drops from `93.8%` daytime clear recall to `74.2%` under heavy monsoon night glare and `0%` where no camera exists. That is precisely why CHAKADOLA is a **4-layer orthogonal sensor mesh**, never a single-point CCTV toy:
- Commercial trucks/buses trigger via `AIS-140` `$EPB`/`$PVT` hardware over 2G GSM (`F-02`, `<1.8 ms`).
- Budget `₹8,000` rider smartphones trigger offline via the `85 KB` `1D-TCN` IMU+Acoustic WASM model (`F-03`) and fire a **`138-byte` GSM 2G SMS** (which penetrates `-108 dBm` towers where 4G LTE data is dead).
- Total zero-cellular ghat stretches (`Kalinga Ghat`) are covered by the optional **`₹690` `Kavach-Tag` 865 MHz LoRa beacon** (`F-16`) chirping `4–8 km` line-of-sight to a solar hilltop `Rakshak-Box`.

**Q7. Why not just let Google Maps, Apple Crash Detection, or `112` handle this?**
Apple Crash Detection requires a `₹70,000+` iPhone (`<4%` rural highway share). `112` requires a conscious caller and logs bystander phone numbers in police CAD. And **none of Apple, Google, `112`, or `108`** know whether Khordha DHH's CT scanner broke 2 hours ago (`CoERS TPL`), whether SCB Cuttack has `4` units of `O-Negative` blood (`e-RaktKosh`), or how to satisfy `MoRTH Gazette S.O. 2489(E)` before `NHA TMS 2.0` strips a victim's ₹1.5 Lakh `PM-RAHAT` cover at Hour 24.

**Q8. Does CHAKADOLA compete with IIT Madras CoERS platforms (`Sanjaya`, `RATH`, `TPL`, `eDAR`, `VEERA`)?**
Zero overlap, 100% amplification. CoERS platforms are the authoritative registries, capability standards, rescue vehicles, and post-crash intelligence engines. CHAKADOLA is the **live `0–60 minute` operational reflex arc** that consumes `TPL` to route ambulances, feeds cryptographic proof into `eDAR`, dispatches `VEERA` on entrapment/fire (`F-12`), and streams `MOI`-to-clinical-survival GeoJSON back into `Sanjaya` and `RATH` (`F-15`).

**Q9. How can a cash-strapped State Government procure CHAKADOLA without a 24-month L1 RFP death spiral?**
Through **Odisha Artificial Intelligence Policy-2025 (`Resolution No. 3227/E&IT` dated `18.06.2025`; Operational Guidelines `30.03.2026`)** and Startup Odisha PoC procurement rules: `OCAC` + `DHS Odisha` can issue a direct **`₹8.40 Lakh` excl. GST (`₹9.91 Lakh` incl. 18% GST, within the `₹10 Lakh` ceiling) PoC work order**, followed by an expedited **up to `₹50 Lakh` post-pilot scale order** immediately after a successful 90-day CoERS evaluation - with **100% startup core IP retention**, co-fundable via NHM PIP 10% Emergency Innovation Flexipool and the non-lapsable State Road Safety Fund ([PROCUREMENT.md](../07-business/PROCUREMENT.md)).

**Q10. Who pays at national scale, and why is this an actuarial no-brainer?**
State Health / Road Safety Agencies pay **`₹18,000/km/year`** (`<1.2%` of existing `108` ambulance opex, paid back by eliminating `₹1,800–₹2,500` wasteful double-transfer fuel/crew runs), while **General Insurance Council Motor Third-Party insurers** (who collect `~₹60,000 Cr/yr` in premiums, pay `₹32,422 Cr/yr` in claims, and face `₹96,257 Cr` in pending MACT liabilities) pay **`₹150` per cryptographically verified `BSA Sec 63` crash dossier** - earning a **`15×–25×` actuarial return** whenever a fatal `₹20–35 Lakh` MACT death claim is converted into a `₹1.5 Lakh` functional Golden-Hour survival or a staged fraudulent claim is blocked ([FINANCIALS.md](../07-business/FINANCIALS.md)).
