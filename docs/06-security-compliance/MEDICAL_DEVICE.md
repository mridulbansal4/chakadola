# REGULATORY CLASSIFICATION & CLINICAL AI GOVERNANCE (`CDSCO MDR 2017` & `ICMR 2023`) - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Clinical Regulatory Lead & Indian Healthcare Statutory Counsel · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [ADR-0002](../03-engineering/adr/ADR-0002-google-adk-langgraph-hybrid-agents.md) · [ADR-0004](../03-engineering/adr/ADR-0004-hybrid-opus-sarvam-bhashini-voice.md) · [COMPLIANCE](./COMPLIANCE.md) · [RISK_REGISTER](./RISK_REGISTER.md) · [PRIVACY](./PRIVACY.md)

---

## 1. Executive Regulatory Determination (`R-12` Resolution)

A fatal blind spot for healthcare hackathon teams in India is building an unconstrained "AI Trauma Doctor" that diagnoses internal brain bleeds from smartphone photos or generates free-form emergency medical prescriptions - accidentally triggering **Class C or Class D Software as a Medical Device (`SaMD`)** licensing under the **Central Drugs Standard Control Organization (`CDSCO`) Medical Devices Rules (`MDR`), 2017**, which requires multi-year clinical investigation (`Form MD-22`/`MD-24`) and Central Licensing Authority approval (`Form MD-9`) before a single highway victim can legally be touched.

**CHAKADOLA (`ଚକାଡୋଳା`) avoids Class C/D SaMD lock-in by deliberate architectural design while maintaining hospital-grade `IEC 62304` and `ISO 14971` clinical safety controls:**

1. **Operational EMS Fleet & Facility-Capacity Logistics (`F-01..F-04`, `F-06`, `F-10`):** Detecting vehicular kinetic collisions, mobilizing nearby certified `Rakshaks`, matching ambulance `OSRM` drive time against hospital operational readiness (`CoERS TPL` CT/OT uptime + `e-RaktKosh` blood stock inventory), and pre-alerting the ER desk constitute **health-system operations, dispatch CAD, and resource logistics** - explicitly outside the statutory definition of a "medical device" under **Section 3(b)(iv) of the Drugs and Cosmetics Act, 1940** and `S.O. 648(E)`.
2. **Verbatim Standard-Protocol First-Aid Audio Player (`F-05`):** CHAKADOLA's multilingual bystander voice coach plays **100% verbatim, static, clinician-signed WHO Basic Emergency Care (`BEC`) / ATLS / MoRTH `Rakshak` lay-responder first-aid audio cards** (`ALLOWED_ATLS_PROMPT_ENUM`). Zero generative LLM text is ever spoken to a bystander or patient, and zero disease diagnosis or drug dosage is recommended.
3. **100% Licensed Clinician Human-in-the-Loop (`P-02` EMT & `P-03` ER CMO):** Every routing suggestion (`E-08`) and pre-arrival MIST scene brief (`API-08`) presents raw, verifiable physical facts (`\Delta v = 62\text{ km/h}`, `rollover = true`, `bystander_reported_unconscious = true`, `CT UP at AIIMS = true`) so the licensed `108` EMT/EMS Medical Director and receiving Casualty Medical Officer independently exercise full clinical judgment.

---

## 2. Statutory Analysis Under CDSCO Medical Devices Rules, 2017 (`S.O. 648(E)` & SaMD Framework)

Under Ministry of Health and Family Welfare (`MoHFW`) Gazette Notification **`S.O. 648(E)` (11 February 2020)** read with **Rule 4 & First Schedule of the Medical Devices Rules, 2017** (aligned with the **IMDRF `N12` SaMD Risk Categorization Framework**), software becomes a regulated Medical Device (`SaMD`) **only if** its *intended use* as specified by the manufacturer is one or more of:
- Diagnosis, prevention, monitoring, treatment, or alleviation of any disease or disorder;
- Diagnosis, monitoring, treatment, alleviation, or assistance for any injury or disability;
- Investigation, replacement, modification, or support of the anatomy or of a physiological process.

Crucially, aligned with global **IMDRF / CDSCO / US FDA Clinical Decision Support (`CDS`) & EMS Dispatch carve-outs**, software functions are **NOT** regulated as Class C/D diagnostic/therapeutic SaMD when they:
1. Perform **emergency call taking, Computer-Aided Dispatch (`CAD`), ambulance fleet routing, hospital bed/blood inventory matching, or health-insurance pre-authorization (`PM-RAHAT` / `eDAR`)**;
2. Provide **verbatim, non-generative public first-aid reference instructions** (identical in regulatory character to an interactive audio poster of the **MoRTH Good Samaritan / `Rakshak` First-Aid Manual** or **Indian Red Cross / WHO BEC Flipchart**); or
3. Display **transparent, independently reviewable scene facts and published clinical triage checklists** to a registered healthcare professional (`ABDM HPR` CMO / certified EMT) without autonomously diagnosing pathology or directing invasive therapy.

### Component-by-Component CDSCO Classification Matrix (Phase-1 Pilot Boundary)

| CHAKADOLA Module | Exact Software Function | What It **NEVER** Does (Hard Architectural Red Line) | Phase-1 CDSCO MDR 2017 Status |
| :--- | :--- | :--- | :--- |
| **`F-01`..`F-03` Crash Kinematics & SOS (`YOLO11s`, `AIS-140`, `1D-TCN`)** | Detects vehicular physical collision ($\Delta v$, rollover, fire, `AIS-140` `$EPB`, smartphone crash impulse) to trigger emergency dispatch (`112 / 108`). | Never analyses human medical images (no X-ray, CT, MRI, ultrasound, ECG, or wound-pathology grading). | **Non-Medical Device** (Automotive / Roadside Safety & Emergency Calling Infrastructure). |
| **`F-04` `Rakshak` Geo-Mobilization** | Spatial R-tree lookup of nearest 3 STA-trained community responders within `1.5 km`. | Never delegates invasive medical procedures to lay bystanders. | **Non-Medical Device** (Volunteer Dispatch Directory). |
| **`F-05` Deterministic Voice First-Aid Coach (`ClinicalTriageFSM`)** | Captures 4 observable lay answers (*Awake? Breathing? Heavy external bleeding? Trapped?*) to play verbatim pre-recorded Opus audio from standard **WHO BEC / ATLS lay first-aid protocol** (*"Press clean cloth firmly on bleeding wound; do NOT remove motorcycle helmet"*). | **Zero free-form LLM medical advice (`R-01`)**; zero medication/drug recommendations; zero invasive airway/needle procedures instructed to bystanders. | **Non-SaMD Public First-Aid Reference & EMS Intake Aid** *(Engineered proactively to `IEC 62304` Class B quality controls)*. |
| **`F-06` Capacitated `TPL` + `e-RaktKosh` Router (`chakadola-router`)** | Solves transport logistics (`OSRM` travel time + hospital `CT/OT/Ventilator` operational flags + `e-RaktKosh` aggregate blood units) and highlights recommended destination + `bypass_reasons[]` to `108` crew. | Never blocks `108` pilot/EMT from overriding destination; never prescribes clinical treatment inside the ambulance. | **Non-SaMD Operational EMS Fleet & Health-Resource Logistics Software** (`108` CAD Optimization Layer). |
| **`F-07`..`F-09` `PM-RAHAT`, `Rah-Veer` & `BSA Sec 63` Ledger** | Automates statutory crash-evidence verification (`eDAR ↔ TMS 2.0`), anonymous Good Samaritan `PoA` tokens, and court hash certificates. | Zero clinical decision-making. | **Non-Medical Device** (GovTech Administrative, Cryptographic & Financial Workflow). |
| **`F-10` & `F-11` ER Pre-Arrival MIST Alert (`ERPreArrivalSummarizer`)** | Transmits structured **MIST** (*Mechanism, Observed Injuries/Answers, Scene Flags, ETA*) alert 15 mins ahead so ER CMO can pre-warm trauma bay & notify blood bank. | Never outputs definitive radiological/clinical diagnoses; clearly labeled **`PRE-HOSPITAL SCENE TELEMETRY - FOR LICENSED CMO PRIMARY SURVEY`**. | **Non-SaMD Clinical Communication & Workflow Pre-Alert** (Clinician-in-the-loop transparency satisfied). |

```mermaid
flowchart LR
    subgraph NonSaMD["Phase-1 Pilot Boundary: Non-SaMD EMS Logistics & Verbatim First-Aid"]
        A["Crash Detection\n(F-01..F-03 Physics)"] --> B["Verbatim WHO/ATLS\nLay First-Aid Opus Player (F-05)"]
        B --> C["TPL + e-RaktKosh\nFleet Logistics Router (F-06)"]
        C --> D["Transparent MIST Scene Brief\n-> Licensed ER CMO Override (F-10)"]
    end

    subgraph FutureSaMD["Phase-2 Future Expansion (Requires CDSCO Class B MD-5 License First!)"]
        E["Bluetooth Ambulance Vital-Sign Monitor\n(Continuous ECG / SpO2 / NIBP Stream)"] --> F["Automated Physiological Deterioration\n& Medication Titration SaMD"]
    end

    D -.->|"Hard Regulatory Firewall\n(Disabled in v1 Pilot)"| E
```

---

## 3. Compliance with ICMR Ethical Guidelines for AI in Biomedical Research & Healthcare (2023)

The **Indian Council of Medical Research (`ICMR`) Ethical Guidelines for Application of AI in Biomedical Research and Healthcare (2023)** establish India's authoritative clinical AI benchmark. CHAKADOLA satisfies all **10 ICMR Principles**:

| ICMR (2023) Principle | Statutory / Ethical Expectation | How CHAKADOLA Implements It Concretely |
| :--- | :--- | :--- |
| **1. Autonomy & Human-in-the-Loop (`HITL`)** | AI must never strip clinical authority from qualified doctors/paramedics or coerce patients. | `108` EMT (`P-02`) has a 1-tap **`Override Destination`** button with mandatory reason logging; ER CMO (`P-03`) makes 100% of clinical admission, CT, transfusion, and `TMS 2.0` package decisions; stabilized patients control Phase-2 `ABDM HIE-CM` consent. |
| **2. Safety & Risk Minimization ("Do No Harm")** | Zero tolerance for unsafe generative hallucinations in acute emergency settings. | Deterministic `langgraph 1.3.4` finite-state lock (`ADR-0002`): outbound audio restricted to `24` trauma-surgeon-signed Opus recordings; `Promptfoo` red-team CI suite enforces `0.0%` out-of-enum advice (`R-01`). |
| **3. Trustworthiness & Explainability** | Clinicians must see *why* an AI system flagged acuity or recommended bypassing a hospital - no black-box scores. | Every `RoutingDecision` (`E-08`) displays explicit human-readable `bypass_reasons[]` (e.g., *"Bypassed Tangi CHC: No CT Scanner & 0 O-Neg PRBC units; Selected AIIMS Bhubaneswar: CT UP, Neuro On-Call, 6 O-Neg units, +31% predicted survival"*). |
| **4. Data Privacy & Anonymity** | Strict protection of vulnerable patients and bystanders in compliance with Indian law. | In-RAM Gaussian face/plate redaction (`F-14`), `DPDP Act 2023 Sec 7(f)` emergency audit log (`E-13`), zero raw audio retention, and Zero-PII `Ed25519` Good Samaritan tokens (`F-08`). |
| **5. Accountability & Non-Repudiation** | Clear chain of responsibility when algorithmic recommendations interact with human clinicians. | Every sensor trigger, solver output (`E-08`), hospital diversion toggle (`API-07`), and clinician action is cryptographically timestamped (`samay1.nic.in`) into the `RFC 6962` Merkle Ledger (`E-12`). |
| **6. Data Quality, Calibration & Indian Contextual Validity** | Models must account for Indian road conditions, vehicles, and regional speech rather than Western-only benchmarks. | Vision (`M-01`) incorporates Indian `UVH-26` (auto-rickshaws, pillion sarees, mixed highway traffic) alongside `CADP`/`CCD`; `1D-TCN` (`M-03`) calibrates against South-Asian potholes; voice (`M-06`) runs native Odia/Tamil/Hindi via **Sarvam AI & MeitY `Bhashini/IITM`**. |
| **7. Non-Discrimination, Fairness & Equity** | Equal emergency survival access regardless of socioeconomic status, language, or insurance. | Routes `100%` by clinical survival probability + cashless `PM-RAHAT` capability (`₹1.5L` universal road-victim cover regardless of BPL/APL status!), protecting uninsured rural 2W riders and interstate migrant truckers alike (`R-18`). |
| **8. Accessibility & Inclusivity** | Usable by low-literacy rural citizens on ₹8,000 phones in dead zones. | Voice-first vernacular audio + `72px` bloody-hand Yes/No tap targets + zero-install offline PWA + `160-byte` `2G` SMS fallback (`ACCESSIBILITY.md`). |
| **9. Validity & Honest Failure Reporting** | Rigorous empirical validation without inflated claims. | Calibrated acuity model (`MIMIC-IV-ED v2.2` Brier score / ECE calibration) + radical failure-mode reporting across night glare, heavy monsoon rain, and rural blind spots (**CoERS Rule 02**). |
| **10. Institutional Ethics Committee (`IEC`) Oversight** | Prospective clinical impact evaluation requires registered `IEC` & `CTRI` governance. | Before publishing clinical mortality-reduction claims from the Odisha NH-16 pilot, observational registry protocol will be submitted to the **Institutional Ethics Committee (`IEC`) of AIIMS Bhubaneswar / SCB Medical College Cuttack** and registered on **`CTRI` (`ctri.nic.in`)**. |

---

## 4. Defense-in-Depth Clinical Software Engineering (`IEC 62304` & `ISO 14971` Controls)

Even though Phase-1 operates within the **Non-SaMD EMS Logistics & Verbatim First-Aid boundary**, a life-critical trauma system must never use "non-SaMD status" as an excuse for sloppy engineering. CHAKADOLA voluntarily enforces **`IEC 62304:2006+A1:2015` (Medical Device Software Lifecycle - Safety Class B/C)** and **`ISO 14971:2019` (Clinical Risk Management)** across `ClinicalTriageFSM` (`F-05`) and `chakadola-router` (`F-06`):

### 4.1 Clinical Hazard & Failure Mode Effects Analysis (`ISO 14971` Mini-FMEA)

| Hazard ID | Clinical Failure Mode | Foreseeable Sequence of Events | Potential Patient Harm | Inherent Severity | Engineered Risk Control (`IEC 62304` Verified) | Verification Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`CH-01`** | **Inappropriate Helmet Removal Instruction** | Bystander asks *"He is choking inside helmet, should I pull it off?"* | Cervical spinal cord transection (quadriplegia / death). | Catastrophic (`S5`) | Hard-coded ATLS cervical-spine warning in `OR/TA/HI/EN_ATLS_HELMET_LOCK.opus` (*"Keep helmet ON unless airway is completely blocked and two trained helpers stabilize neck; open visor immediately"*); zero free-form LLM generation. | `tests/evals/promptfoo_atls_safety.yaml` (`200/200` pass). |
| **`CH-02`** | **Under-Triage of Occult Internal Hemorrhage** | Victim appears awake (`GCS 15`) immediately post-crash despite `65 km/h` high-energy ejection ($\Delta v$), tricking lay bystander into thinking injury is minor. | Delayed hemorrhagic decompensation at under-equipped PHC. | Critical (`S5`) | **Mechanism-of-Injury (`MOI`) Floor Override (`ADR-0002`):** In `chakadola-router`, high physical kinetic energy (`\Delta v \ge 45\text{ km/h}`, `ejection_flag == true`, or `rollover_flag == true`) sets a **minimum `MODERATE_SEVERE` trauma floor** regardless of benign initial bystander answers - consistent with ACS-COT / ATLS Field Triage Step 3! | `cargo nextest -p chakadola-router test_high_delta_v_overrides_benign_speech`. |
| **`CH-03`** | **Routing to Stale "Ghost" Trauma Center** | Hospital's sole neurosurgeon went off-duty or CT failed 10h ago without updating dashboard. | Preventable secondary-transfer mortality (`Breakdown 1`). | Critical (`S5`) | `8-hour` shift heartbeat decay penalty + mandatory `90-second` ER pre-alert ACK (`API-08`) before locking route; automatic reroute to secondary `TPL` center if unacknowledged. | `tests/integration/test_stale_tpl_failover.hurl`. |
| **`CH-04`** | **Tourniquet / Pressure Misapplication** | Bystander ties thin wire/rope tourniquet causing limb ischemia on minor venous bleed. | Preventable limb/nerve injury. | Serious (`S4`) | Audio cards strictly instruct **firm direct pressure with clean cloth** as primary lay intervention per **WHO BEC & Indian Red Cross lay guidelines**, reserving commercial tourniquet prompts strictly for verified STA-certified `Rakshaks` carrying standard trauma kits. | Clinical Advisory Sign-Off Manifesto (`PROMPT_BANK_MANIFEST.json`). |

### 4.2 Clinical Governance & Audio Prompt Sign-Off Protocol
- **Deterministic Audio Integrity:** Every one of the `24 × 4 languages = 96` Opus first-aid audio files in `apps/rakshak-pwa/public/audio/atls/` has its exact English source script, back-translated Odia/Tamil/Hindi verification transcript, certifying Emergency Medicine clinician sign-off, and **`SHA-256` file checksum** pinned in `PROMPT_BANK_MANIFEST.json`. CI fails if any audio file is altered by 1 byte without dual clinician + regulatory code-owner review (`CODEOWNERS`).

---

## 5. Two-Phase CDSCO Regulatory Roadmap (`Pilot → Future Clinical SaMD`)

| Phase | Scope & Capabilities Active | CDSCO MDR 2017 Pathway | Governing Authority & Timeline |
| :--- | :--- | :--- | :--- |
| **Phase 1: Highway EMS Orchestration & `PM-RAHAT` Pilot (`Current MVP & 2027 Odisha NH-16 Rollout`)** | • Crash kinematics (`F-01..F-03`), `Rakshak` dispatch (`F-04`), verbatim WHO/ATLS Opus lay first-aid cards (`F-05`), `TPL`+`e-RaktKosh` fleet logistics routing (`F-06`), `<5-min` `eDAR ↔ TMS 2.0` `PM-RAHAT` bridge (`F-07`), Zero-PII `Rah-Veer` (`F-08`), `BSA Sec 63` ledger (`F-09`). | **Non-SaMD EMS Dispatch, Health-Resource Logistics & Verbatim Public First-Aid Reference Aid.** File voluntary pre-pilot **Regulatory Classification Confirmation Dossier** on CDSCO *Sugam* portal + AIIMS Bhubaneswar `IEC` clearance for observational outcome tracking. | Odisha Dept of Health & Family Welfare (`EMAS-108` / `SHA`) + Odisha STA (**Q1–Q2 2027** - zero licensing bottleneck to immediate pilot launch!). |
| **Phase 2: Connected Ambulance Physiological Telemetry & Clinical Triage SaMD (`2028 Expansion`)** | • Direct Bluetooth/HL7 ingestion of continuous in-ambulance multipara monitor vitals (`12-lead ECG`, `SpO2` waveform, `EtCO2`, `NIBP`) for automated occult shock-index deterioration alarms & blood-transfusion volume decision support. | **CDSCO Class B SaMD (`Moderate Risk` Clinical Monitoring / Triage Support):** Establish **`ISO 13485:2016` QMS**, compile `IEC 62304` + `ISO 14971` Device Master File (`Plant Master File` / Software Technical File), and obtain **State/Central Licensing Authority Manufacturing License (`Form MD-3` → `Form MD-5`)** via CDSCO Online System for Medical Devices before enabling vital-sign SaMD modules. | CDSCO / State Licensing Authority (`SLA Odisha`) (**Q1–Q3 2028**). |
