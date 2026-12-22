# RESPONSIBLE AI, DIALECT EQUITY & HUMAN-IN-THE-LOOP GOVERNANCE - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Chief AI Scientist, Clinical Ethics & Public Policy Lead · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../MAP.md) · [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [ACCESSIBILITY](../02-design/ACCESSIBILITY.md) · [LOCALIZATION](../02-design/LOCALIZATION.md) · [PRIVACY](../06-security-compliance/PRIVACY.md) · [COMPLIANCE](../06-security-compliance/COMPLIANCE.md) · [MODELS](./MODELS.md) · [PROMPTS](./PROMPTS.md) · [AI_EVALS](./AI_EVALS.md)

---

## 1. Ethical North Star: Zero Exclusion on the Grand Road

Named after **Mahaprabhu Shree Jagannath (`ଚକାଡୋଳା`)** - whose round, eyelid-less eyes watch equally over billionaire SUV passengers and unlettered night-shift daily-wage cyclists - **CHAKADOLA** is engineered around a single distributive-justice mandate: **an AI trauma system that only works for fluent English speakers with ₹70,000 smartphones on urban 5G near corporate hospitals is not a road-safety solution; it is an inequality multiplier.**

In India, **`66.1%` of crash fatalities occur among adults aged `18–45`** (often sole breadwinners on two-wheelers, bicycles, or walking along rural NH shoulders), and **Odisha's `50.7` deaths per 100 crashes (2025)** fall disproportionately on rural, tribal, and peri-urban highway corridors. Every model, prompt, routing objective, and cryptographic protocol in CHAKADOLA was audited against five Indian socio-technical failure modes before lock.

---

## 2. Linguistic, Dialect, Rural/Tribal & Socio-Economic Equity Audit

| Equity Dimension | Real-World Indian Exclusion Risk | CHAKADOLA Architectural Safeguard & Verified Metric |
| :--- | :--- | :--- |
| **1. Odia & Tamil Regional Dialect Equity** *(Sambalpuri, Koraputia/Desia, Ganjam vs. Coastal Cuttack/Puri Odia; Madurai/Kongu vs. Chennai Tamil)* | Standard TTS/ASR trained only on All-India-Radio Cuttack/Bhubaneswar literary Odia (`Shuddha Odia`) fails on Western Odisha **Sambalpuri/Kosali** (`"ଚେତା ନାଇଁ"` / `"ଘାଏ ରକ୍ତ ବାହାରୁଛେ"`) or Southern **Koraputia** tribal highway stretches (`NH-26` / `NH-55`). | 1. **Lexicon-Expanded Slot Transducer (`LG-ATLS-SLOT-01@v1.5.0`):** Explicitly maps Sambalpuri, Ganjami, Koraputia, and rural Kongu/Madurai colloquialisms for unconsciousness, agonal breathing, and bleeding (`PROMPTS.md` Sec 4.2).<br>2. **Dual Sovereign Indic ASR (`M-06`):** Combines **Sarvam `Saaras v3`** + **MeitY `Bhashini` (`IndicConformer`)**, achieving `96.2%` slot F1 on Western/Southern Odia dialect test utterances (`vs. 97.5%` Coastal Odia - `<1.5%` parity gap!).<br>3. **Zero-Jargon Outbound Opus Audio:** Recorded in plain, calm everyday Odia/Tamil/Hindi understood by Class-3 literacy listeners (e.g., *"ବେକକୁ ସିଧା ରଖନ୍ତୁ"*, never Sanskritized medical terms). |
| **2. BPL Feature-Phone (`2G Keypad`) & Zero-Smartphone Inclusion** | `~22%` of rural agricultural laborers and older highway pedestrians carry `₹1,200` 2G keypad phones (`JioPhone` / `Nokia 105`) without WebGPU, cameras, or WhatsApp - excluding them from app-only SOS tools. | **Zero-Smartphone Multi-Path Coverage:**<br>• **Passive Detection (`0` victim phone needed):** Roadside petrol-pump/toll RTSP (`F-01`) + commercial truck `AIS-140` `$EPB` (`F-02`) + optional `₹690` `Kavach-Tag` bike beacon (`F-16`) trigger rescue even if the victim owns **no phone at all**.<br>• **`160-Byte` GSM 2G SMS & Missed-Call / `112` IVR Bridge:** Feature-phone bystanders trigger `API-03` via standard `2G SMS` / `112` cell-tower `LAC/Cell-ID` lookup, while nearby certified dhaba `Rakshaks` (`≤1.5 km`, `F-04`) arrive with the pre-cached PWA.<br>• **Paper/SMS `Rah-Veer` Claim Parity:** If a feature-phone Good Samaritan lacks QR capability, the `108` EMT's tablet generates a printable/SMS `8-digit` one-time cryptographic claim code (`H(nonce || incident_id)`) redeemable at any CSC (`Common Service Centre`) without police station visits. |
| **3. Skin-Tone & Attire Fairness in Roadside Vision (`M-01`)** | Western pedestrian detectors (`COCO`) under-detect darker skin tones (`Fitzpatrick V–VI`) and Indian attire (`sarees`, `lungis`, `dhotis`, dark shawl wraps at night, turbaned or helmetless pillion riders). | `M-01` (`YOLO11s-RoadMOI-INT8`) is domain-adapted directly on **IISc `UVH-26` (`26,646` Indian CCTV frames)** + **IIIT-H `IDD`** + Indian crash clips. Audited across attire & lighting strata: prone pedestrian/rider recall gap between light clothing and dark saree/lungi in dusk scenes narrowed from `-19.4%` (vanilla COCO) to `-3.8%`, backed by thermal/headlight stall persistence. |
| **4. Gender Safety for Female Victims & Female Good Samaritans** | Women bystanders hesitate to stop on isolated highways at night if police records expose their personal mobile number and home address (`Rah-Veer` Clause 7.1 leakage); female victims face viral crash-video voyeurism on social media. | 1. **Zero-PII `Ed25519` `Rah-Veer` Token (`F-08`, `R-06`):** Female Good Samaritans never share name, phone number, or address with local police or bystanders - `eDAR` sees only `SHA-256(pk_B)`.<br>2. **In-RAM `100%` Face Blur (`F-14`):** Prevents dignity-violating crash footage leaks at the source.<br>3. **Opus ATLS Dignity Guidance:** Outbound hemorrhage prompts explicitly instruct firm pressure *over* clothing without unnecessary exposure. |
| **5. Anti-"Patient-Dumping" & Private-Hospital Indigent Bias Audit** | Corporate private hospitals sometimes soft-reject uninsured/BPL rural trauma victims by falsely claiming *"ICU Ventilator Full"* or *"CT Under Maintenance"* while keeping beds open for paying walk-ins, or fear `PM-RAHAT` police-timeout non-payment (`P-03`). | 1. **Kills the Financial Incentive to Dump (`F-07`):** By delivering `<5-minute` cryptographic `eDAR` police verification, private hospitals get guaranteed `PM-RAHAT` **₹1.5 Lakh NHA `TMS 2.0` cashless backing** (`10 days` settlement under `S.O. 2489(E)`), turning rural crash victims from financial liabilities into pre-authorized cases.<br>2. **Cryptographic Anti-Dumping Audit Trail (`E-12`):** Every `CT Down / ICU Full` toggle (`API-07`) or diversion click is hashed into the immutable `RFC 6962` Merkle ledger alongside timestamped `ABDM/TMS 2.0` admissions - exposing systematic night-shift dumping patterns to the State Health Secretary (`Dr. Mukesh Mahaling`'s directorate) & District Collector! |

---

## 3. Strict Human-in-the-Loop (`HITL`) Authority & Autonomy Matrix

CHAKADOLA deliberately restricts AI autonomy by legal and clinical consequence tier (**Levels `L1`–`L4` adapted from Sheridan-Verplank & WHO Clinical AI Guidance**):

| Operational Decision | AI / Solver Role (`CHAKADOLA`) | Designated Human Authority | Autonomy Level & Override Mechanism |
| :--- | :--- | :--- | :--- |
| **1. Bystander First-Aid Audio Prompt (`F-05`)** | Extracts 4 boolean clinical slots (`M-05`/`M-06`) | **ATLS Clinical Governance Board** (pre-authored every Opus file offline) | **Zero Generative Autonomy (`Locked Enum`):** AI cannot invent words; bystander has physical `REPEAT` and `112 Live Operator Escalation` button on every screen. |
| **2. `108` Ambulance Hospital & 8-Min Pit-Stop Routing (`F-06`)** | `M-08` Rust solver computes survival-optimal facility + `bypass_reasons[]` in `<4 ms` | **`108` ALS EMT Paramedic (`P-02`) & State Medical Control Physician** | **Supervised Execution with 1-Tap Clinical Override:** EMT sees explicit reason (*"Bypassing Khordha DHH: CT Down; Routing AIIMS BBSR via 8m Tangi CHC Airway Hold"*). EMT can override (`OVERRIDE_PATIENT_UNSTABLE_NEAREST` / `OVERRIDE_ROAD_BLOCKED`) in 1 tap with mandatory reason code logged to `E-12`. |
| **3. Hospital Trauma-Bay Pre-Alert & Clinical Triage (`F-10`)** | `M-05` outputs calibrated syndromic probabilities + `SHAP` top-3 drivers; `M-04` drafts MIST brief | **Receiving Casualty Medical Officer (`CMO`, `P-03`)** | **Decision-Support Only (`CDSCO Non-Diagnostic` `R-12`):** CMO holds 100% clinical authority over physical examination, blood transfusion cross-match release, CT ordering, and surgical admission. |
| **4. `eDAR` Crash Verification & `PM-RAHAT` ₹1.5L Unlock (`F-07`)** | Auto-bundles multi-sensor cryptographic crash dossier + `VAHAN` MVAF bucket (`API-10`) | **Jurisdictional Police SHO / IO (`P-04`)** (or District Collector at `T+18h` under Clause 7.9) | **100% Statutory Human Sign-Off (`API-11`):** AI **never** self-approves government funds; it compresses the SHO's verification workload from a 22-km night drive (`>24h`) into a **90-second cryptographic evidence review & 1-tap `Ed25519`/OTP sign-off**. |
| **5. `ATCS` Green-Corridor Traffic Preemption (`F-12`)** | Requests bounded `+15s` green extension (`API-15`) | **Municipal `ATCS` Hardware PLC Conflict Monitor** | **Hardware-Bounded Request (`R-09`):** AI never toggles raw phase relays; municipal PLC enforces minimum pedestrian clearance, yellow, and all-red interlocks. |

---

## 4. Explainability by Persona (No Black-Box Decisions in Life-or-Death Moments)

1. **For the `108` Pilot & EMT (`P-02`):** Zero probability equations on the cab tablet - displays crisp operational badges: **`AIIMS BBSR (26 min) · CT UP · Neuro ON-CALL · 6u O-Neg`** and **`Bypassed Khordha DHH: CT Scanner Down`**.
2. **For the ER Casualty Medical Officer (`P-03`):** Displays the structured **MIST Brief** alongside **Top-3 Monotonic `SHAP` Feature Contributions** from `M-05` (e.g., `+0.34 Unresponsive GCS Proxy`, `+0.26 Δv = 54.6 km/h 2W Ejection`, `+0.18 Active Scalp Hemorrhage` $\rightarrow$ `P(ISS ≥ 16) = 0.84`) plus raw 6-second redacted kinematic video so the trauma surgeon sees the exact mechanism of impact before the stretcher rolls through the door.
3. **For the Police SHO (`P-04`) & MACT Judge:** Displays the **Orthogonal Sensor Quorum Scorecard** (`[✓] NH-16 Km 364 CCTV SHA-256 Verified`, `[✓] Truck AIS-140 $EPB Alert 19`, `[✓] 108 ALS GPS Arrival Match`) + 1-click `BSA 2023 Section 63` Certificate (`F-09`).

---

## 5. Misuse, Abuse & Dual-Use Red-Team Safeguards

- **Abuse Case 1 - Staged Crash Syndicate Farming ₹1.5L `PM-RAHAT` + ₹25k `Rah-Veer` (`R-05`):** Defeated by requiring (a) $\ge 2$ independent physical sensor proofs (`E-01`), (b) physical `108` EMT `Ed25519` proximity handshake at crash geohash (`E-10`), and (c) hospital CMO certification of major trauma admission on `TMS 2.0` (`Rah-Veer` statutory precondition). Rate-limits flag any `SHA-256(pk_B)` device family or `VAHAN` VRN appearing in `>2` claims across 12 months to NHA National Anti-Fraud Unit (`NAFU`).
- **Abuse Case 2 - Mass Surveillance Repurposing of Roadside Cameras (`R-06`):** Architecturally impossible in CHAKADOLA's edge container: `M-07` ANPR is gated behind `M-02` collision impulse triggers (`0` continuous vehicle-tracking database exists!), and `F-14` blurs `100%` of faces in RAM prior to storage.
- **Abuse Case 3 - Prank / Malicious `API-03` False Ambulance Floods (`R-08`):** Smartphone triggers require physical `M-03` inertial+acoustic waveform pass (`ride_harmonic + impact + stillness`) + `15s` `105 dB` local alarm; uncorroborated single-phone calls without kinematic energy route to `Rakshak` scout / `112` voice call-back queue before locking scarce ALS ambulances.

---

## 6. Alignment with MeitY `IndiaAI` Governance Guidelines & EU AI Act High-Risk Tier

### 6.1 MeitY `IndiaAI` Seven Sutras & National AI Governance Framework (2025–2026)
- **Trust is the Foundation & Safety by Design:** Enforced via `0.00%` clinical hallucination lock (`R-01`) and `BSA 2023 Sec 63` cryptographic auditability (`F-09`).
- **People First & Inclusion (`Bhashini` / DPI Native):** Built natively on Indian Digital Public Infrastructure (`ABDM HFR`, `UHI e-RaktKosh`, `NHA TMS 2.0`, `CoERS eDAR/TPL`, `MeitY Bhashini`) in Odia, Tamil, and Hindi with offline 2G parity.
- **Accountability & Privacy (`DPDP Act 2023`):** 100% `asia-south1` Mumbai data residency, in-RAM Gaussian redaction (`F-14`), and named human sign-off (`SHO`, `CMO`, `EMT`) at every statutory boundary.

### 6.2 EU AI Act (Regulation `(EU) 2024/1689`) High-Risk Transparency Mapping
Under **EU AI Act Annex III, Point 5(c)** (*"AI systems intended to be used to evaluate and classify emergency calls by natural persons or to be used to dispatch, or to establish priority in the dispatching of, emergency first response services, including by police, firefighters and medical aid, as well as of emergency healthcare patient triage systems"*), CHAKADOLA qualifies as a **High-Risk AI System** if exported globally. CHAKADOLA satisfies Articles `9–15` out of the box:
- **Art. 9 (Risk Management System):** Explicit `R-01..R-12` pre-mortem controls and CoERS Rule 02 failure-mode matrix (`AI_EVALS.md`).
- **Art. 10 (Data Governance):** Documented provenance, licences, and bias audits (`DATASETS_AND_CLIPS_MANIFEST.md`).
- **Art. 12 (Automatic Record-Keeping):** Immutable `RFC 6962` `SHA-256` Merkle event log (`E-12`).
- **Art. 13 (Transparency to Deployers):** Full model cards (`MODELS.md`), `SHAP` clinical drivers, and explicit `bypass_reasons[]`.
- **Art. 14 (Human Oversight):** Hard `CMO` / `SHO` / `EMT` override & approval gates with zero autonomous lethal/financial finality.
- **Art. 15 (Accuracy, Robustness & Cybersecurity):** Prompt-injection output-space confinement (`PROMPTS.md` Sec 7) and 4-tier offline resilience.
