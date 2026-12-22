# PRIVACY ARCHITECTURE & DPDP ACT 2023 GOVERNANCE - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Data Protection Officer (DPO) & Indian GovTech Statutory Counsel · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [DATA_MODEL](../03-engineering/DATA_MODEL.md) · [ADR-0005](../03-engineering/adr/ADR-0005-ed25519-merkle-zero-pii-rahveer-bsa63.md) · [SECURITY_ARCHITECTURE](./SECURITY_ARCHITECTURE.md) · [THREAT_MODEL](./THREAT_MODEL.md) · [COMPLIANCE](./COMPLIANCE.md) · [MEDICAL_DEVICE](./MEDICAL_DEVICE.md)

---

## 1. Privacy-by-Design Doctrine (Dr. R. S. Sharma DPI Principles)

In highway trauma response, naive privacy designs fail in one of two fatal ways:
1. **Consent-Wall Paralysis:** Prompting an unconscious rider (`GCS ≤ 8`, `P-05`) or a trembling roadside dhaba owner (`P-01`) to read a 4-page privacy policy and complete an OTP consent flow during arterial hemorrhage violates common sense and kills the victim.
2. **Unbounded Surveillance Creep:** Streaming raw 24×7 roadside CCTV video of innocent motorists to the cloud, or logging a Good Samaritan's phone number and home address into local police `eDAR` records (`Rah-Veer` Clause 7.1 friction), violates **Article 21 (*Justice K. S. Puttaswamy v. Union of India*, (2017) 10 SCC 1)** and **Section 134A of the Motor Vehicles Act**.

**CHAKADOLA (`ଚକାଡୋଳା`)** implements **Zero-Surveillance Vital-Interest Privacy**:
- **Non-Incident Frames Die in `60 Seconds` in RAM:** Roadside cameras never stream continuous citizen surveillance to CHAKADOLA's cloud; `60-second` volatile RAM ring buffers overwrite uneventful highway traffic automatically.
- **Statutory Two-Speed Legal Basis (`DPDP Sec 7(f)` → `ABDM HIE-CM`):** Golden-Hour life-saving dispatch (`Minutes 0–60`) executes lawfully without prior consent under **Section 7(f) of the Digital Personal Data Protection (DPDP) Act, 2023**, and automatically transitions to **ABDM Electronic Consent Artefacts (`Section 6`)** once the patient is stabilized in the hospital.
- **Cryptographic Anonymity for Good Samaritans (`F-08`):** Bystanders prove physical assistance via ephemeral **`Ed25519`** public-key hashes (`SHA-256(pk_B)`), exposing **zero PII** to police or hospital staff.

---

## 2. Statutory Two-Phase Legal Basis Lifecycle (`Minutes 0–60` → `Post-Stabilization`)

### 2.1 Phase 1 (`Minutes 0–60` Golden Hour): DPDP Act, 2023 - Section 7(f) Vital Medical Emergency Exemption
Under **Section 7(f) of the Digital Personal Data Protection Act, 2023**:
> *"A Data Fiduciary may process personal data of a Data Principal for any of the following uses, namely: -  ... **(f) for responding to a medical emergency involving a threat to the life or immediate threat to the health of the Data Principal or any other individual.**"*

Simultaneously, **Section 7(c) & 7(d)** authorize processing by the State and its instrumentalities (`108 EMAS`, Odisha Police `eDAR`, NHA `TMS 2.0`) for fulfilling statutory obligations under **Sections 134A, 162, and 164B of the Motor Vehicles Act, 1988 (`PM-RAHAT` Gazette `S.O. 2489(E)`)**.

Every time CHAKADOLA ingests a confirmed crash (`E-01`), `crates/chakadola-ingestor` atomically writes a **`DPDPEmergencyLog` (`E-13`)** record and seals its `SHA-256` digest into the **`RFC 6962` Merkle Ledger (`E-12`)**:
- `legal_basis = 'DPDP_SEC_7F_MEDICAL_EMERGENCY'`
- `invoked_at = NOW()` (synced to `samay1.nic.in`)
- `purpose_scope = 'GOLDEN_HOUR_DISPATCH_ROUTING_AND_PM_RAHAT_STABILIZATION'`
- `auto_purge_scheduled_at = NOW() + INTERVAL '30 days'` (for transient triage telemetry not attached to an active `MACT`/`PM-RAHAT` statutory audit file).

### 2.2 Phase 2 (`Post-Stabilization`): Automated Transition to ABDM `HIE-CM` Consent Artefacts
Section 7(f) is a **strictly time-bounded life-saving shield**, not a permanent blank check. The moment the Casualty Medical Officer (`P-03`) marks the patient `STABILIZED_IN_WARD` (or registers the patient's / next-of-kin's **ABHA ID** at the hospital `PM-RAHAT` desk):
1. CHAKADOLA halts all `Section 7(f)` sensor/location ingestion for that victim.
2. Any secondary longitudinal sharing of clinical records (e.g., pulling prior diabetes/allergy EHR via ABDM Health Information Exchange, or post-discharge follow-up analytics) triggers a standard **ABDM `HIE-CM` (`DEPA` / MeitY Consent Manager) Consent Request (`/v0.5/consent-requests/init`)** to the victim's (or nominated next-of-kin's) ABHA mobile app / SMS link, accompanied by a bilingual **DPDP Section 5 Notice** (Section 7 below).
3. Once approved, the signed `abdm_consent_artefact_id` updates `E-13`, locking data access strictly to the consented `hiTypes`, `dateRange`, and `dataEraseAt` expiry timestamp. If declined, CHAKADOLA retains **only** the minimal statutory `PM-RAHAT` / `eDAR` cryptographic hashes exempt under **DPDP Section 17(1)(a) & 17(1)(c)** (judicial/statutory claims enforcement) and purges transient clinical voice transcripts.

```mermaid
sequenceDiagram
    autonumber
    participant Scene as Crash Scene (t = 0 min)
    participant Core as CHAKADOLA Rust + LangGraph
    participant Ledger as E-13 DPDPEmergencyLog & E-12 Merkle
    participant ER as Hospital ER CMO (t = 24–60 min)
    participant ABDM as ABDM HIE-CM Consent Manager
    participant Victim as Stabilized Victim / Next-of-Kin

    Scene->>Core: Crash Detected (Unconscious Rider, GCS <= 8)
    Core->>Ledger: Invoke DPDP Sec 7(f) Vital Medical Emergency Log
    Note over Core,ER: Minutes 0–60: Lawful Zero-Consent Processing\n(Face-Blurred MOI + ATLS Triage + 108 Routing + PM-RAHAT Pre-Auth)
    ER->>Core: Mark Victim STABILIZED + Link ABHA / Next-of-Kin Mobile
    Core->>Ledger: Close Sec 7(f) Emergency Window + Schedule 30d Transient Purge
    Core->>ABDM: POST /consent-requests/init (Bilingual Odia/English Sec 5 Notice)
    ABDM->>Victim: Push Granular Consent Prompt (Purpose, Fields, Expiry, Revoke)
    alt Consent Granted (DPDP Sec 6)
        Victim-->>ABDM: Approve Signed DEPA Consent Artefact
        ABDM-->>Core: Record abdm_consent_artefact_id in E-13
    else Consent Declined / Unlinked
        Victim-->>ABDM: Deny Optional Longitudinal Sharing
        Core->>Core: Purge E-04 Transcripts; Retain Only Statutory Sec 17(1) MVAF/eDAR Hashes
    end
```

---

## 3. Complete Field-by-Field Personal Data Inventory (`E-01` through `E-14`)

Aligned 1:1 with `DATA_MODEL.md` (`migrations/0001_chakadola_core.sql`):

| Entity ID & Table | Fields Examined | PII Classification | Processing Purpose | DPDP Act 2023 Legal Basis | Technical Privacy Control | Retention & Auto-Purge | Who Sees It (PostgreSQL RLS) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`E-01` `crash_incidents`** | `incident_id`, `detected_at_utc`, `geom_point`, `chainage_nh`, `moi_vector`, `predicted_iss_tier`, `merkle_root_hash` | **Non-PII / Event Metadata** (Coarse highway point becomes indirect PII only when joined with `E-02`/`E-11`) | Golden-hour ambulance dispatch & corridor blackspot telemetry | `Sec 7(f)` Medical Emergency + `Sec 7(c)` State Road Safety | KMS CMEK at rest; `Sanjaya` export (`API-16`) snaps `geom_point` to `100m` highway chainage | `180 days` operational hot DB; anonymized GeoJSON archived | Assigned `108` unit, target ER CMO (`hfr_id`), jurisdictional SHO (`ps_code`) |
| **`E-02` `kinematic_moi_evidence`** | `delta_v_kmh`, `peak_g`, `rollover_flag`, `redacted_clip_gcs_uri`, `offending_vrn_anpr` (`BYTEA`), `sha256_digest` | **Pseudonymized Visual + Encrypted Indirect PII (`offending_vrn_anpr`)** | Trauma `MOI` pre-alert (`F-01`) & Hit-and-Run `MVAF` insurer lookup (`F-07`) | `Sec 7(f)` Emergency + `Sec 17(1)(a)` Crime/Hit-and-Run Investigation | **In-RAM Gaussian blur** of ALL faces & bystander plates; `offending_vrn_anpr` **AES-256-GCM envelope-encrypted** | Blurred clip: `90 days` (or `7 years` in WORM if attached to contested `eDAR`/`MACT` FIR) | Blurred clip: ER CMO & jurisdictional SHO; decrypted `VRN`: SHO & `MVAF` subrogation engine only |
| **`E-03` `ais140_packet_log`** | `imei`, `vrn` (`BYTEA`), `alert_id`, `lat`, `lon`, `speed_kmh`, `cell_id`, `lac`, `raw_frame_hash` | **Commercial Vehicle Telemetry (`vrn` Encrypted)** | Commercial vehicle SOS/crash detection (`F-02`) | `Sec 7(f)` Emergency + Mandatory `AIS-140` CMVR Rule 125H | `vrn` **AES-256-GCM envelope-encrypted**; monthly partitioned table | Non-crash `$PVT` breadcrumbs: **purged every `24 hours`**; `$EPB` crash packets: `180 days` (CERT-In) | `chakadola-ingestor` automated fusion; SHO sees only crash-linked packet |
| **`E-04` `triage_assessment`** | `airway_status`, `hemorrhage_severe`, `gcs_proxy_unconscious`, `shock_index_est`, `language_code`, `transcript_redacted` | **Sensitive Health / Clinical Acuity Data** (Unlinked to victim name at $t_0$) | Capacitated hospital routing (`F-06`) & ER pre-arrival prep (`F-10`) | `Sec 7(f)` Vital Medical Emergency (`Minutes 0–60`) | Raw audio **discarded in RAM** post-STT; `transcript_redacted` regex-scrubbed of names/phones/Aadhaar | `transcript_redacted` **auto-purged at `T+30 days`** (`E-13` job); boolean syndromic flags kept anonymized | Target ER CMO (`hfr_id`) & assigned `108` EMT only (**hidden from Police SHO!**) |
| **`E-05` `hospital_facility_tpl`** | `hfr_id`, `name`, `tpl_tier`, `ct_functional`, `neurosurgeon_on_call`, `icu_ventilators_free` | **Non-PII Institutional Metadata** | Dynamic trauma-capability routing (`F-06`, `F-10`) | Public Health Infrastructure (`ABDM HFR`) | Signed `API-07` heartbeats | Active operational state | `chakadola-router`, ER desk (`hfr_id`), State Health Command |
| **`E-06` `blood_stock_snapshot`** | `facility_id`, `o_neg_prbc_units`, `a_pos_prbc`, `ffp_units` | **Non-PII Aggregate Inventory** (Zero donor/recipient data) | Preventing hemorrhagic shock routing to blood-dry hospitals | Public Health Inventory (`e-RaktKosh` UHI) | Read-only aggregate unit counts | Overwritten every `15 min` UHI sync | `chakadola-router`, target ER CMO |
| **`E-07` `ambulance_unit`** | `unit_id`, `unit_class`, `current_geom`, `status`, `assigned_incident_id` | **Operational Fleet Asset Telemetry** (No driver personal phone/Aadhaar) | Nearest `108` / `VEERA` dispatch & `ATCS` green wave | State EMS Operations (`EMAS-108`) | Device-bound `pk_EMT` auth | Live GPS overwritten in place; shift logs `180 days` | `108` CAD & target ER ETA card |
| **`E-08` `routing_decision`** | `euclidean_nearest_hfr`, `selected_optimal_hfr`, `survival_prob_*`, `bypass_reasons[]` | **Non-PII Algorithmic Audit Record** | Clinical & statutory audit of PHC bypass / 8-min pit-stop | `Sec 7(f)` + Clinical Governance | Immutable decision record | `3 years` clinical quality audit | ER CMO, EMS Medical Director |
| **`E-09` `rakshak_responder`** | `rakshak_id`, `district`, `base_geom`, `languages[]`, `contact_cipher_aes256` (`BYTEA`) | **Consent-Enrolled Volunteer PII** (Encrypted mobile + coarse 500m base pin) | Mobilizing trained Odisha `Rakshaks` within `1.5 km` (`F-04`) | **Explicit `DPDP Sec 6` Consent** signed at Odisha STA `Rakshak` training | `contact_cipher_aes256` decrypted **only in-memory** inside SIP/WhatsApp dispatch worker; `base_geom` quantized to `500m` grid | Retained while `active_status = 'ACTIVE'`; **instant 1-tap erasure (`STOP`) within `<60 seconds`** | Automated dispatch worker only (**NEVER exposed to Police `eDAR` or public UI**) |
| **`E-10` `good_samaritan_poa_token`** | `poa_token_id`, `incident_id`, `ephemeral_pubkey_hash`, `emt_unit_id`, `handover_geohash7`, `emt_ed25519_sig` | **Zero-PII Cryptographic Commitment** (`0` name, `0` phone, `0` address) | `Rah-Veer` ₹25,000 Good Samaritan proof (`F-08`) | `MV Act Sec 134A` (`G.S.R. 594(E)`) Anonymous Statutory Right | Stores only `SHA-256(pk_B)` (`256-bit` random key hash); mathematically unlinkable | `1 year` claim window | Hash visible on `eDAR`/`API-13` verifier; **zero human identity exists to view** |
| **`E-11` `pm_rahat_preauth_case`** | `case_id`, `tms_patient_reg_id`, `edar_victim_id`, `jurisdiction_ps_code`, `mvaf_account_bucket`, `vahan_insurer_code` | **Pseudonymous Statutory Scheme Identifiers** (No raw Aadhaar stored in CHAKADOLA!) | `<5-min` ₹1.5L `PM-RAHAT` cashless unlock (`F-07`, `S.O. 2489(E)`) | `Sec 7(f)` Emergency + `Sec 7(c)` Statutory Benefit (`MV Act Sec 162`) | Stores opaque NHA `TMS 2.0` & NIC `eDAR` foreign reference tokens; **zero Aadhaar number storage** | `7 years` per MoRTH / CAG / `MVAF` financial audit rules (`DPDP Sec 17(1)(c)`) | Empanelled Hospital Nodal Desk (`hfr_id`), Jurisdictional SHO (`ps_code`), SHA/NAFU |
| **`E-12` `merkle_audit_leaf`** | `leaf_index`, `event_type`, `payload_sha256`, `prev_root_hash`, `new_root_hash`, `ed25519_node_sig`, `bsa_sec63_cert_uri` | **Zero-PII Cryptographic Hash Digest** (`SHA-256` one-way hashes only) | Courtroom `BSA 2023 Sec 63(4)(c)` & NAFU tamper-evidence (`F-09`) | `BSA 2023 Sec 63` + `DPDP Sec 17(1)(a)` Judicial Claims | Contains **zero plaintext PII** - allowing off-chain PII erasure without breaking Merkle chain! | `7 years` (`MACT` limitation & appellate period) | Verifiable via `API-14` inclusion proof |
| **`E-13` `dpdp_emergency_log`** | `log_id`, `incident_id`, `legal_basis`, `invoked_at`, `abdm_consent_artefact_id`, `auto_purge_scheduled_at` | **Privacy Accountability Metadata** | Demonstrating `DPDP Sec 7(f)` & `Sec 6` compliance to Data Protection Board | `DPDP Act Sec 8` Data Fiduciary Accountability | Append-only audit table | `3 years` regulatory compliance | DPO & Data Protection Board Auditor |
| **`E-14` `green_corridor_signal_lease`** | `lease_id`, `ambulance_id`, `junction_id`, `phase_requested`, `ttl_seconds` | **Non-PII Infrastructure Control** | `ATCS` intersection preemption (`F-12`) | Municipal EMS Operations | `45s` ephemeral lease | `180 days` operational safety log | `ATCS` Adapter & Command Ops |

---

## 4. On-Edge In-RAM Visual & Audio Redaction Pipeline (`F-14`)

```text
[NH-16 RTSP Stream] ──► [/dev/shm 60s Volatile RAM Ring Buffer (No Disk I/O)]
                               │
                     (No Crash in 60s?) ──► Overwritten in RAM (0 Bytes Persisted!)
                               │
                     (Crash Trigger Δv >= Threshold!)
                               ▼
              [In-RAM Face + Bystander-Plate Detector]
              (Gaussian Blur σ=25 on ALL Faces & Non-Involved Plates)
                               │
                               ├──► [Offending Hit-and-Run Plate Crop] ──► PP-OCRv4 ──► AES-256-GCM Ciphertext (E-02)
                               │
                               ▼
              [Redacted H.264 10s Clip + SHA-256 Digest] ──► GCS WORM Bucket (asia-south1) & Gemini 2.5 Flash
```

1. **Zero Disk Touch Before Redaction:** `services/vision-moi` mounts an in-memory `tmpfs` (`/dev/shm/chakadola_ring`, `256 MB`, `noexec,nosuid`). Decoded OpenCV frames never touch SSD/SD flash prior to redaction - eliminating forensic recovery of unblurred citizen faces from seized roadside edge boxes.
2. **Fail-Closed Blur Verification:** Before uploading `redacted_clip_gcs_uri` or dispatching 4 keyframes to `Gemini 2.5 Flash` (`M-04`), a post-blur verification pass re-runs the lightweight face detector at `conf_threshold = 0.20`; if any unblurred face bounding box survives, `vision-moi` applies a conservative whole-person upper-body Gaussian mask before transmission.
3. **Zero Biometric / Facial Recognition:** CHAKADOLA **never** computes facial embeddings, **never** performs facial recognition, and **never** queries police watchlists.

---

## 5. Pediatric Crash Victims (`<18 Years`) - DPDP Section 9 & Rules 2025 Protocol

Road crashes frequently involve children (`<18 years` - school-bus collisions, pillion children on family two-wheelers). Under **Section 9(1) of the DPDP Act, 2023**, processing a child's personal data ordinarily requires **Verifiable Parental Consent (`VPC`)**. Waiting for VPC when an unaccompanied 12-year-old crash victim is unconscious on NH-16 would be fatal - and Indian law explicitly prevents that absurdity:

1. **Statutory Exemption During the Golden Hour (`Sec 7(f)` + `DPDP Rules 2025` Clinical Exemption):**
   - **Section 7 ("Certain Legitimate Uses")** operates independently of Section 6 consent during a **`Section 7(f)` life-threatening medical emergency**.
   - Furthermore, under the **DPDP Rules, 2025 (Fourth Schedule / Clinical Establishments & Healthcare Professionals Exemption)**, licensed clinical establishments, emergency medical services, and allied healthcare providers are expressly exempted from prior Section 9(1) VPC to the extent necessary for protecting the child's life and health.
2. **Absolute Compliance with Section 9(2) & 9(3) Child Safeguards:**
   - CHAKADOLA enforces **zero behavioral monitoring, zero profiling, zero ad-tech SDKs, zero third-party analytics pixels (no Google Analytics / Meta Pixel), and zero commercial targeting** across the entire stack - satisfying Section 9(3) unconditionally for all users regardless of age.
3. **Post-Stabilization Guardian Linkage:**
   - If the ER intake desk records `patient_age < 18`, CHAKADOLA sets `is_minor_flag = TRUE` on the hospital intake workflow: `Phase-2 ABDM HIE-CM` longitudinal consent requests are routed exclusively to the **verified Parent / Lawful Guardian** (verified via hospital medico-legal guardian attestation + DigiLocker / ABHA Guardian linkage under DPDP Rules 2025), and visual clips involving minor victims receive locked **`RESTRICTED_JUVENILE_SEAL`** ACLs forbidding even internal training/QA review.

---

## 6. Data Principal Rights & Cryptographic Erasure (`DPDP Sections 11–14`)

| DPDP Right | Statutory Section | How Data Principals Exercise It in CHAKADOLA | SLA & Technical Reconciliation with Immutable Merkle Ledger (`E-12`) |
| :--- | :--- | :--- | :--- |
| **Right to Access Information** | `Section 11` | Victim / Next-of-Kin (via Hospital ABHA desk or `privacy@chakadola.in`) or Registered `Rakshak` (via PWA profile) requests summary of personal data processed & identities of recipient fiduciaries (`eDAR`, `TMS 2.0`, Hospital `HFR`). | Machine-readable JSON + Bilingual PDF delivered within **`72 hours`**. |
| **Right to Correction & Erasure** | `Section 12` | `Rakshaks` tap **`Delete My Rakshak Profile`** (or SMS `STOP`); crash victims may request erasure of optional post-stabilization records or withdrawal of `ABDM` consent (`Sec 6(4)`). | **Cryptographic Shredding:** Off-chain encrypted columns (`contact_cipher_aes256`, `transcript_redacted`) and per-record KMS-wrapped DEKs are destroyed within **`24 hours`**. Because `E-12` (`MerkleAuditLeaf`) stores **only salted `SHA-256` digests (`0` plaintext PII)**, purging off-chain PII satisfies `Sec 12(3)` without breaking `RFC 6962` Merkle integrity! Statutory `MVAF`/`eDAR`/`MACT` records legally required under **`Sec 17(1)(a)/(c)`** remain retained strictly at NHA/NIC as mandated by law. |
| **Right of Grievance Redressal** | `Section 13` | 1-tap Grievance Form in `apps/web` & `apps/rakshak-pwa` (English + Odia + Toll-Free IVR) routed to designated Data Protection / Grievance Officer. | Automated ticket ID in **`<1 minute`**; human acknowledgment in **`<24 hours`**; binding resolution within **`7 days`** (well inside statutory timeline), with direct link to escalate to the **Data Protection Board of India (`DPBI`)**. |
| **Right to Nominate** | `Section 14` | Honors existing **ABHA / DigiLocker Nominee** designations, or hospital-verified **Next-of-Kin / Legal Heir** attestation in the tragic event of victim death or prolonged coma (`GCS <= 8`). | Enables surviving spouse/parent to access `BSA Section 63` crash evidence (`API-14`) for `MACT` compensation and `PM-RAHAT` continuity without legal harassment. |

---

## 7. Verbatim Bilingual DPDP Section 5 Privacy Notice (English + Odia `ଓଡ଼ିଆ`)

Displayed cleanly in `apps/rakshak-pwa` (non-blocking footer sheet during emergencies; explicit opt-in card during `Rakshak` registration and Phase-2 Hospital Stabilization):

### English Notice (`DPDP Act, 2023 - Section 5 & Section 7(f)`)
> **CHAKADOLA (`ଚକାଡୋଳା`) Emergency Privacy & Good Samaritan Protection Notice**
> 1. **Zero Bystander Tracking (`Section 134A MV Act`):** If you are reporting a crash or helping a victim, CHAKADOLA collects **NO name, NO phone number, and NO home address**. Your ₹25,000 *Rah-Veer* Proof-of-Assistance uses an anonymous cryptographic key generated on your phone (`SHA-256` hash only). Police *eDAR* cannot identify or summon you.
> 2. **What We Process in an Emergency (`DPDP Section 7(f)`):** Solely to dispatch `108` ambulances, guide trauma first-aid, unlock ₹1.5 Lakh *PM-RAHAT* cashless care, and investigate hit-and-run vehicles, we process crash GPS location, face-blurred scene kinematics, hit-and-run vehicle plate numbers, and anonymous clinical triage answers. Uninvolved faces and plates are blurred in memory, and raw voice audio is never stored.
> 3. **Post-Stabilization Consent & Your Rights (`Sections 6, 11–14`):** Once stabilized at the hospital, any further health-record sharing requires your explicit *ABDM* consent. You (or your nominee) may request data access, correction, erasure of non-statutory data, or file a grievance at **`dpo@chakadola.in`** (resolved within 7 days), and escalate unresolved complaints to the **Data Protection Board of India**.

### Odia Notice (`ଓଡ଼ିଆ ଗୋପନୀୟତା ଏବଂ ରାହ-ବୀର ସୁରକ୍ଷା ସୂଚନା - DPDP ଆଇନ ୨୦୨୩`)
> **ଚକାଡୋଳା (`CHAKADOLA`) ଜରୁରୀକାଳୀନ ଗୋପନୀୟତା ଓ ଉତ୍ତମ ସାହାଯ୍ୟକାରୀ ସୁରକ୍ଷା ସୂଚନା**
> ୧. **ସାହାଯ୍ୟକାରୀଙ୍କ ସମ୍ପୂର୍ଣ୍ଣ ଗୋପନୀୟତା (`ମୋଟର ଯାନ ଆଇନ ଧାରା ୧୩୪-କ`):** ଦୁର୍ଘଟଣା ସୂଚନା ଦେବା କିମ୍ବା ଆହତଙ୍କୁ ସାହାଯ୍ୟ କରିବା ସମୟରେ ଚକାଡୋଳା ଆପଣଙ୍କର **ନାମ, ଫୋନ୍ ନମ୍ବର କିମ୍ବା ଘର ଠିକଣା ମାଗେ ନାହିଁ**। ₹୨୫,୦୦୦ *‘ରାହ-ବୀର’* ପୁରସ୍କାର ପାଇଁ ଆପଣଙ୍କ ଫୋନ୍‌ରେ ଏକ ଗୋପନୀୟ କ୍ରିପ୍ଟୋଗ୍ରାଫିକ୍ ପ୍ରମାଣ ତିଆରି ହୁଏ; ପୋଲିସ୍ *eDAR* ଆପଣଙ୍କୁ ଚିହ୍ନଟ କିମ୍ବା ଡକାଇ ପାରିବ ନାହିଁ।
> ୨. **ଜୀବନ ରକ୍ଷା ପାଇଁ ତଥ୍ୟ ବ୍ୟବହାର (`DPDP ଧାରା ୭(ଚ)`):** କେବଳ `108` ଆମ୍ବୁଲାନ୍ସ ପଠାଇବା, ପ୍ରାଥମିକ ଚିକିତ୍ସା ସହାୟତା, ₹୧.୫ ଲକ୍ଷ *PM-RAHAT* କ୍ୟାସଲେସ୍ ଚିକିତ୍ସା ଓ ହିଟ୍-ଆଣ୍ଡ-ରନ୍ ଗାଡ଼ି ଚିହ୍ନଟ ପାଇଁ ଦୁର୍ଘଟଣା ସ୍ଥାନ (GPS), ମୁହଁ-ଝାପ୍ସା କରାଯାଇଥିବା ଭିଡିଓ ଏବଂ ଆଘାତ ତଥ୍ୟ ବ୍ୟବହୃତ ହୁଏ। ଆପଣଙ୍କ କଣ୍ଠସ୍ୱର ରେକର୍ଡିଂ ସଂରକ୍ଷିତ ହୁଏ ନାହିଁ।
> ୩. **ଆପଣଙ୍କ ଅଧିକାର ଓ ଅଭିଯୋଗ ନିବାରଣ (`ଧାରା ୬, ୧୧–୧୪`):** ହସ୍ପିଟାଲରେ ସ୍ୱାସ୍ଥ୍ୟ ସ୍ଥିର ହେବା ପରେ ପରବର୍ତ୍ତୀ ସ୍ୱାସ୍ଥ୍ୟ ତଥ୍ୟ ପାଇଁ ଆପଣଙ୍କ *ABDM* ସମ୍ମତି ନିଆଯିବ। ତଥ୍ୟ ଦେଖିବା, ସଂଶୋଧନ, ବିଲୋପ କିମ୍ବା ଅଭିଯୋଗ ପାଇଁ **`dpo@chakadola.in`** କୁ ଯୋଗାଯୋଗ କରନ୍ତୁ (୭ ଦିନ ମଧ୍ୟରେ ସମାଧାନ); ଅସନ୍ତୁଷ୍ଟ ହେଲେ **ଭାରତୀୟ ତଥ୍ୟ ସୁରକ୍ଷା ବୋର୍ଡ (DPBI)** ରେ ଅପିଲ୍ କରିପାରିବେ।

---

## 8. Data Fiduciary Governance, 100% India Residency & Breach SOP

### 8.1 Fiduciary vs. Processor Role Clarity
- **B2G Production Pilot (Odisha Corridor):** The **Department of Health & Family Welfare (`EMAS-108` / State Health Assurance Society)** and **State Transport Authority (`STA Odisha`)** act as joint statutory **Data Fiduciaries**; **CHAKADOLA** operates under a binding Data Processing Agreement (`DPDP Sec 8(2)`) as the technical **Data Processor**.
- **Direct Citizen PWA (`apps/rakshak-pwa` Standalone Mode):** CHAKADOLA acts as a minimal-footprint Data Fiduciary strictly bound by Section 8 security safeguards.

### 8.2 100% Sovereign Indian Data Residency (`asia-south1` Mumbai)
- **Zero Cross-Border PII Transfer (`DPDP Sec 16` & `CERT-In`):** Every compute container (Cloud Run), database (Cloud SQL PostGIS `16`, Firestore), object bucket (GCS WORM), HSM key ring (Cloud KMS), and foundation model endpoint (**Vertex AI `Gemini 2.5 Flash` pinned to `asia-south1`**, **Sarvam AI India**, **MeitY `Bhashini` India**) executes physically inside **Mumbai / Indian sovereign data centers**, enforced by GCP Organization Policy `constraints/gcp.resourceLocations = ["in:asia-south1-locations"]`.

### 8.3 Dual-Clock Personal Data Breach Notification SOP (`CERT-In 6h` + `DPBI / Principal Notice`)
If unauthorized exfiltration or integrity compromise of `E-02`, `E-04`, `E-09`, or `E-11` is detected:
1. **`T + 0 to 30 mins` (Contain & Isolate):** Rotate affected Cloud KMS DEKs / OIDC signing keys; isolate compromised service revision; snapshot forensic memory/logs.
2. **`T <= 6 Hours` (Mandatory CERT-In Statutory Report):** Dispatch structured incident report via `incident@cert-in.org.in` per **CERT-In Directions dated 28.04.2022** (`RUNBOOK.md`).
3. **`T <= 24 Hours` (DPDP Section 8(6) Immediate Intimation to DPBI & Affected Principals):** Submit preliminary breach notice to the **Data Protection Board of India (`DPBI`)** and bilingual plain-language notice (nature of breach, likely impact, mitigation steps, DPO contact) to any affected registered `Rakshaks` / identified hospital principals, followed by the full root-cause forensic filing within **`72 hours`** per **DPDP Rules, 2025**.

---

## 9. Data Protection Impact Assessment (`DPIA` - DPDP Section 10 Ready)

Even prior to Significant Data Fiduciary (`SDF`) notification, CHAKADOLA maintains a pre-audited DPIA covering high-stakes clinical and AI processing:

| DPIA Dimension | Identified Privacy Harm | Severity | Engineered Control | Residual Risk |
| :--- | :--- | :--- | :--- | :--- |
| **Roadside CCTV Ingestion (`F-01`)** | Mass tracking of highway commuters or leakage of gruesome crash video to social media. | Critical | `60s` volatile RAM ring buffer (`0` non-crash storage); mandatory in-RAM Gaussian face/plate blur; WORM ACL restricted to CMO/SHO with watermarked audit log. | **Low** |
| **Good Samaritan Retaliation (`F-08`)** | Police or offending vehicle owner identifies bystander from `eDAR` and intimidates them. | Critical | Mathematical Zero-PII `Ed25519` `SHA-256(pk_B)` commitment; zero phone/name/IP link stored. | **Negligible** |
| **Voice AI Triage (`F-05`)** | Cloud STT vendor retains traumatic bystander voice recordings or spoken victim names. | High | Zero-retention enterprise API contracts + immediate RAM discard of audio buffers + regex/NER scrubbing on `transcript_redacted` + `30-day` auto-purge. | **Low** |
| **LLM Cloud Inference (`M-04`)** | Sensitive patient imagery or identity used for foundation model training. | High | Only pre-blurred frames sent to Vertex AI `asia-south1` with Google Cloud Enterprise zero-training / zero-human-review data governance enabled. | **Very Low** |
