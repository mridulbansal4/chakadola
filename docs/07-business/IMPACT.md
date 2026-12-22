# EPIDEMIOLOGICAL IMPACT & THEORY OF CHANGE - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA (`ଚକାଡୋଳା`)** · Owner: Chief Clinical Epidemiologist & Public Policy Impact Lead · Status: Final v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [VISION](../00-overview/VISION.md) · [METRICS](../01-product/METRICS.md) · [PERSONAS](../01-product/PERSONAS.md) · [FINANCIALS](./FINANCIALS.md)

---

## 1. Epidemiological Premise: Bending Two Survival Curves and One Financial Cliff

Post-crash mortality is not a single uniform clock - it is governed by **Trimodal Trauma Epidemiology** (*Trunkey / ATLS 10th Edition*) compounded in India by a **24-hour administrative cashless cliff**:

1. **Curve A - The Platinum 10 Minutes (`t = 0` to `10 min` | Exsanguination & Airway Hypoxia):**
   - Uncontrolled extremity/junctional arterial bleeding and supine airway obstruction (tongue fallback, blood/emesis aspiration in unconscious `GCS ≤ 8` riders) follow a steep hazard rate $\lambda_1 \approx 0.11\text{–}0.15\text{ min}^{-1}$. Waiting `28 minutes` for a rural ambulance kills these victims before wheels ever roll.
2. **Curve B - The Golden 60 Minutes (`t = 10` to `60 min` | Intracranial Herniation & Hemorrhagic Shock):**
   - Expanding epidural/subdural hematomas (`TBI`, accounting for `~55%–62%` of Indian two-wheeler fatalities) and Class III/IV shock experience a sharp mortality inflection once time-to-decompressive-craniotomy or damage-control laparotomy + `O-Negative` transfusion crosses `60 minutes`. Dropping a victim at an unequipped PHC at Minute 12 (`98.1%` lack full trauma readiness) and arriving at a neurosurgeon at Minute 58–85 via secondary transfer pushes survival from **`>72%` down to `<34%`**.
3. **Cliff C - The `19.3%` `PM-RAHAT` 24-Hour Financial Abandonment Cliff (`t = 0` to `24h`):**
   - Even when a victim reaches a private empanelled tertiary hospital, `4,332` of `22,481` `PM-RAHAT` cases (`19.3%`: `3,674` police verification timeouts + `658` ineligible rejections, Lok Sabha Reply `AU3077`, July 2026) failed verification - triggering delayed definitive surgery, premature Discharge Against Medical Advice (`DAMA`), or catastrophic distress borrowing (`>40%` of rural road-trauma households fall below the poverty line within 12 months).

---

## 2. Rigorous Theory of Change (`Inputs → Mechanisms → Outputs → Survival & SDG Outcomes`)

```mermaid
flowchart TB
    subgraph Inputs["1. Zero-Capex Inputs (Existing State & CoERS Organs)"]
        I1["Fuel-Pump/ATMS RTSP + STA AIS-140 VLTD<br/>+ ₹8,000 Bystander Androids (2G/Offline)"]
        I2["12,865+ Odisha STA Rakshaks + EMAS-108<br/>+ CoERS TPL / eDAR / VEERA / RATH + NHA TMS 2.0"]
    end

    subgraph Mech["2. CHAKADOLA Cyber-Physical Interventions (Minutes 0-60)"]
        M1["Platinum-10 Loop (F-01..F-05, F-08):<br/><5s multi-sensor detect -> <15s Rakshak R-tree<br/>-> <18ms 0%-hallucination Odia/Tamil Opus ATLS<br/>+ Zero-PII Ed25519 ₹25k Rah-Veer QR"]
        M2["Golden-Hour Loop (F-06, F-10, F-12):<br/><4ms Rust CoERS TPL + e-RaktKosh solver<br/>+ 8-Min Airway Pit-Stop + 30m ER soft-lock<br/>+ VEERA extrication & ATCS green corridor"]
        M3["Cashless Shield Loop (F-07, F-09):<br/>Multi-sensor RFC 6962 Merkle + BSA Sec 63 PDF<br/>-> 90s 1-tap Police SHO eDAR Victim ID sign-off"]
    end

    subgraph Out["3. Measurable Operational Outputs (90-Day Pilot Targets)"]
        O1["Median Rakshak bleeding/airway start:<br/>28 min -> <6.0 min (IM-02)"]
        O2["Secondary trauma double-transfers:<br/>48% -> <10% (58.4m -> 24.1m definitive CT/OT)"]
        O3["PM-RAHAT 24h police eDAR timeouts:<br/>19.3% -> <1.0% (p95 sign-off <15 min)"]
    end

    subgraph Impact["4. Epidemiological & Socio-Economic Impact"]
        E1["22% - 34% Relative Mortality Reduction<br/>on Covered Corridors (Severity 50.7 -> <35 -> <18)"]
        E2["Zero Catastrophic Out-of-Pocket Trauma Debt<br/>for ₹1.5L PM-RAHAT -> PM-JAY/GJAY Families"]
        E3["MOI-to-Clinical GeoJSON (F-15) guides CoERS<br/>Sanjaya/RATH barrier & blackspot engineering"]
    end

    I1 & I2 --> M1 & M2 & M3
    M1 --> O1 --> E1
    M2 --> O2 --> E1
    M3 --> O3 --> E2
    M2 --> E3
```

---

## 3. UN Sustainable Development Goals (`SDG`) & National Policy Alignment Matrix

| UN SDG / National Mandate | Official Target Definition | CHAKADOLA Direct Contribution & Tracked KPI |
| :--- | :--- | :--- |
| **UN SDG `3.6`** *(Primary Anchor)* | *Halve the number of global deaths and injuries from road traffic accidents (Brasilia / Stockholm Declaration 2030).* | Targets **`22%–34%` post-crash case-fatality reduction** on instrumented corridors without waiting 10 years for highway widening - driving national crash severity from `36.7` toward `<18.0`. |
| **UN SDG `3.8`** *(Universal Health Coverage)* | *Achieve UHC, including financial risk protection and access to quality essential health-care services.* | Cuts the **`19.3%` `PM-RAHAT` ₹1.5-Lakh cashless police-timeout loss to `<1.0%`**, preventing catastrophic out-of-pocket surgical expenditure and distress `DAMA` discharges. |
| **UN SDG `11.2`** *(Safe Transport Systems)* | *Provide access to safe, affordable, accessible and sustainable transport systems for all, with special attention to vulnerable road users.* | Specifically protects rural/peri-urban **two-wheeler riders, pedestrians, and commercial drivers** (`>72%` of Indian highway deaths) on ₹8,000 phones and `2G`/dead-zone stretches (`F-03`, `F-16`). |
| **UN SDG `16.6` & `16.9`** *(Accountable Institutions)* | *Develop effective, accountable and transparent institutions at all levels.* | Cryptographic **`RFC 6962` Merkle + `BSA 2023 Sec 63` ledger (`F-09`)** & Zero-PII `Rah-Veer` (`F-08`) eliminate staged-claim corruption, police harassment fear, and unlogged private hospital bed denials. |

### Projected Multi-Horizon Lives & Disability-Adjusted Life Years (`DALYs`) Saved

| Deployment Stage | Highway Footprint | Severe Crashes Orchestrated / Yr (`ISS ≥ 16`) | Estimated Lives Saved / Year *(Conservative `22%` – Upper `32%` CFR drop)* | Severe Permanent TBI/Spinal Disabilities Averted / Yr | Out-of-Pocket `PM-RAHAT` Defaults Prevented / Yr |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **90-Day NH-16 Pilot** *(120 km Odisha)* | `120 km` | `~115` corridor total (`~77` in 60 live intervention days `Days 31–90`) | **`12 – 18` lives** *(across 60 live days; `18 – 27` annualized 90d rate)* | `20 – 30` *(60 live days)* | `~15` families (`₹22.5L` unlocked in 60 live days) |
| **Year 1 (`Odisha + TN Pilot`)** | `2,700 km` *(18 Dist.)* | `~8,400 / yr` | **`820 – 1,190` lives / yr** | `1,400 – 2,100 / yr` | `~1,540` families (`₹23.1 Cr` protected) |
| **Year 3 (`CoERS DDHI 100+`)** | `24,000 km` *(115 Dist.)* | `~78,000 / yr` | **`7,600 – 11,100` lives / yr** | `13,500 – 19,800 / yr` | `~14,200` families (`₹213 Cr` protected) |
| **Year 5 (`All-Bharat NH + SH`)** | `3,26,000 km` *(National)* | `~3,10,000 / yr` | **`45,000 – 68,000+` post-crash lives / yr** *(+ engineering feedback via `Sanjaya`)* | `85,000+ / yr` | `~56,000+` families (`₹840+ Cr` protected) |

*(Note: At WHO CHOICE India DALY valuation, `32.4` discounted productive DALYs preserved per saved `29-year-old` crash victim = **`2,46,000 – 3,59,000 DALYs` averted annually by Year 3**.)*

---

## 4. Scientific Measurement & Causal Evaluation Methodology (With IIT Madras CoERS)

To satisfy **CoERS Rule 02** (zero inflated or invented impact claims), clinical outcomes on the NH-16 pilot will be audited independently with **IIT Madras CoERS** using two gold-standard biostatistical frameworks:

### 4.1 Individual Patient Level: `TRISS` & `MGAP` Observed-vs-Expected (`W-Statistic`) Survival Audit
For every severe trauma admission $i$ (`ISS ≥ 16`) recorded across the `18` corridor `ABDM HFR` hospitals:
1. Independent trauma registrars compute baseline physiological & anatomical survival expectation $P_s(i)$ at scene/first-contact using **Revised Trauma Score (`RTS`: GCS, SBP, RR)** + **Injury Severity Score (`ISS`)** + Age (`TRISS` / LMIC-calibrated `MGAP` logistic coefficients):
   $$P_s(i) = \frac{1}{1 + \exp\big(-(b_0 + b_1 \cdot \text{RTS}_i + b_2 \cdot \text{ISS}_i + b_3 \cdot \text{AgeTier}_i)\big)}$$
2. We compute the **Definitive-Care Adjusted `W-Statistic`** (excess survivors per 100 severe trauma patients above severity-matched baseline):
   $$W = \frac{\text{Observed Survivors } (A) - \sum_{i=1}^{N} P_s(i)}{N / 100}$$
   isolating genuine Golden-Hour routing survival gain from mild-crash selection bias.

### 4.2 Corridor Population Level: Matched Difference-in-Differences (`DiD`) Quasi-Experimental Design
- **Treatment Corridor ($T=1$):** `120 km` **NH-16 Khordha–Bhubaneswar–Cuttack** (`Days 1–30` Shadow Baseline $\to$ `Days 31–90` Live CHAKADOLA Intervention).
- **Matched Control Corridor ($T=0$):** Adjacent **`110 km` NH-16 Bhadrak–Balasore** stretch (matched on 4/6-lane NHAI geometry, freight-to-2W traffic mix, monsoon weather exposure, and `EMAS-108` fleet vendor, prior to statewide Phase-2 activation).
- **Estimand Regression:**
  $$Y_{c,t} = \alpha + \beta_1 \text{Treat}_c + \beta_2 \text{Post}_t + \delta_{\text{DiD}} (\text{Treat}_c \times \text{Post}_t) + \boldsymbol{\gamma}^\top \mathbf{X}_{c,t} + \varepsilon_{c,t}$$
  where $Y_{c,t}$ measures (a) **30-day in-hospital severe trauma mortality**, (b) **secondary inter-hospital transfer rate (`%`)**, and (c) **`NHA TMS 2.0` 24-hour `PM-RAHAT` police timeout rate (`%`)**, controlling for traffic volume and rainfall $\mathbf{X}_{c,t}$.

---

## 5. Grounded Human Composite Narrative: 1:42 AM at Tangi Bypass, NH-16

> *Constructed as an empirically grounded composite of real NH-16 Khordha–Bhubaneswar crash kinematics, `EMAS-108` referral logs, and October 2026 Odisha `PM-RAHAT` case reports.*

At **1:42 AM** on a humid Tuesday night near **Chainage km 364.5 on NH-16 (Tangi Bypass, Khordha District)**, 27-year-old **Subrat Behera** - an ITI electrician riding his 125cc commuter motorcycle home after a late transformer repair - is clipped by the rear overhang of a speeding multi-axle container truck changing lanes without indicators. Subrat is thrown `11 meters` onto the gravel shoulder. His helmet cracks, saving him from instant death, but a tearing middle meningeal artery begins forming an acute epidural hematoma (`GCS 7`, unconscious) while a deep femoral laceration soaks his trousers. The container truck does not stop. Subrat's cracked ₹8,500 phone lies in wet grass where 4G LTE bars flicker to `E` (`2G`).

**In the Legacy World (December 2026):**
Subrat lies unseen in the dark for `19 minutes`. When a passing motorist finally slows down, fear of `Rah-Veer` police station paperwork makes him hesitate before placing a brief `112` call and driving off. `108` arrives at `1:42 + 34 = 2:16 AM` and follows shortest-distance SOP to the nearest local facility (`9 minutes` away), which has **no CT scanner, no neurosurgeon, and zero `O-Negative` blood**. After 24 minutes of desperate IV fluids and another 27-minute wait for an ALS referral ambulance to Bhubaneswar, Subrat reaches a tertiary ICU at **2:58 AM (`Minute 76`)** - pupils fixed and dilated. Worse, because Tangi Police Station's night patrol is handling a highway blockade 18 km away, `eDAR` verification misses the 24-hour `TMS 2.0` cutoff, leaving Subrat's father facing a ₹1.18 Lakh unpaid ICU bill alongside his son's funeral.

**With `CHAKADOLA` (`ଚକାଡୋଳା`) Live (February 2027):**
- **`01:42:03` (`T + 3 seconds`):** Subrat's pocket phone `1D-TCN` (`F-03`) detects the `14.8g` impact + metallic scrape + post-crash stillness and fires a `138-byte` `2G` SMS after the 15-second siren goes unanswered - corroborated `1.4 seconds` later by an OMC petrol-pump RTSP camera `140 meters` up the service lane (`F-01`, `Δv = 58 km/h`, `Rider Ejection: TRUE`, non-involved plates blurred in RAM).
- **`01:42:22` (`T + 22 seconds`):** `640 meters` away at *Maa Tarini Highway Dhaba*, STA-certified `Rakshak` **Bikash Swain** (`P-01`) hears his phone chime and taps the zero-login CHAKADOLA link (`F-04`). Reaching Subrat at **`01:46:40` (`Minute 4.6`)**, Bikash hears calm, pre-verified **Odia Opus audio** (`F-05`, `<18 ms`): *"ଦୟାକରି ହେଲମେଟ୍ କାଢନ୍ତୁ ନାହିଁ... କ୍ଷତ ସ୍ଥାନରେ ସଫା କପଡା ଦେଇ ଜୋରରେ ଚାପି ଧରନ୍ତୁ"* (*"Do NOT remove the helmet; press firmly with clean cloth on the leg bleed"*). Hands bloody, Bikash speaks *"Haan, matha bhitare aghata, rakta chapichi"* - Sarvam/Bhashini ASR slots **`GCS ≤ 8 + Major Bleed`**.
- **`01:46:55` (`T + 4.9 minutes`):** `crates/chakadola-router` (`F-06`) evaluates all `18` NH-16 facilities in **`2.41 ms`**: Subrat's airway is patent (`jaw-thrust maintained`), local `CHC Tangi` and `Khordha DHH` lack neurosurgical craniotomy capability, while **AIIMS Bhubaneswar Trauma Centre** (`23.5 min` via NH-16 flyover) has `CT: UP`, `Neurosurgeon: ON-CALL`, and `6 units O-Negative PRBC` (`e-RaktKosh`). A 30-minute Trauma Bay + `2u O-Neg` soft-lock fires (`F-10`).
- **`01:51:10` (`T + 9 minutes`):** `108` ALS Van `OD-02-ALS-14` (`P-02`) arrives. EMT **Santosh Nayak** scans Bikash's ephemeral **`Ed25519` QR code (`F-08`)** in `0.8 seconds` - locking Bikash's **₹25,000 `Rah-Veer`** proof with **zero personal details sent to police `eDAR`** - loads Subrat on a cervical spine board, and rolls straight toward AIIMS Bhubaneswar, clearing Gohiria and AIIMS junctions via `300m` `ATCS` green-wave preemption (`F-12`).
- **`01:54:30` (`T + 12.5 minutes` - While Ambulance Is Still Rolling!):** At Khordha Police Station, **Inspector R. K. Patra** (`P-04`) taps the flashing CHAKADOLA dossier (`F-07`) showing the fused RTSP + `2G` IMU kinematics, hit-and-run `MVAF` bucket tag, and `RFC 6962` Merkle root (`BSA Sec 63` PDF attached). One tap mints `EDAR-OD-2027-01942-V1`, flipping AIIMS Bhubaneswar's `NHA TMS 2.0` screen to **`₹1,50,000 PM-RAHAT CASHLESS PRE-AUTHORIZED (HIT-AND-RUN MVAF)`**.
- **`02:14:40` (`Minute 32.6` - Inside the Golden Hour):** Subrat wheels directly past ER registration into a pre-warmed CT scanner and neurosurgical OT at AIIMS Bhubaneswar. At **02:38 AM (`Minute 56`)**, his epidural clot is evacuated. Six weeks later, Subrat rides back to *Maa Tarini Dhaba* to thank Bikash - who received ₹25,000 via `PFMS` without ever stepping inside a police station.
