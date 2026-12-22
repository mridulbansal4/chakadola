<p align="center">
  <img alt="CHAKADOLA (ଚକାଡୋଳା) - Golden-Hour Trauma Orchestration OS" src="./packages/design-tokens/brand/chakadola-logo-light.svg" width="92%" />
</p>

<h3 align="center">Autonomous Golden-Hour Trauma Orchestration, Capacitated Hospital Routing &amp; Cryptographic Cashless Pre-Authorization</h3>

<p align="center">
  Built for <strong>IIT Madras CoERS &amp; RBG Labs Road Safety Hackathon 2027</strong> · Theme 03: Emergency Care that Saves Crash Victims
</p>

<p align="center">
  <strong>Live Demo:</strong> <a href="https://chakadola.duckdns.org/">https://chakadola.duckdns.org/</a> ·
  <strong>GitHub Repo:</strong> <a href="https://github.com/mridulbansal4/chakadola">https://github.com/mridulbansal4/chakadola</a> ·
  <strong>2-Min Demo Video:</strong> <a href="https://drive.google.com/file/d/1lb0UZK02YeaCFcVkdNvrP-m3Xig6M0Qd/view?usp=sharing">Watch on Google Drive</a>
</p>

<p align="center">
  <a href="https://github.com/mridulbansal4/chakadola/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/badge/CI-Rust_%7C_Python_%7C_Web_%7C_OpenAPI-1E3A5F?style=flat-square" /></a>
  <a href="./api/openapi.yaml"><img alt="OpenAPI 3.1.0" src="https://img.shields.io/badge/OpenAPI-3.1.0_(47_paths)-334155?style=flat-square" /></a>
  <a href="./docs/03-engineering/TECH_STACK.md"><img alt="Rust 1.88+" src="https://img.shields.io/badge/Rust-1.88%2B_Axum_%2F_Tokio-334155?style=flat-square" /></a>
  <a href="./docs/04-ai/MODELS.md"><img alt="Python 3.12" src="https://img.shields.io/badge/Python-3.12_ADK_%2F_LangGraph-334155?style=flat-square" /></a>
  <a href="./DESIGN.md"><img alt="Next.js 15.5" src="https://img.shields.io/badge/Frontend-Next.js_15.5_%2F_PWA-334155?style=flat-square" /></a>
  <a href="./docs/05-ops/INFRASTRUCTURE.md"><img alt="Data Residency" src="https://img.shields.io/badge/Region-asia--south1_(Mumbai)-0F766E?style=flat-square" /></a>
  <a href="./LICENSE"><img alt="License Apache-2.0" src="https://img.shields.io/badge/License-Apache_2.0-475569?style=flat-square" /></a>
</p>

<p align="center">
  <a href="#1-theme-and-problem">1. Theme &amp; Problem</a> ·
  <a href="#2-solution-overview">2. Solution Overview</a> ·
  <a href="#3-how-it-works">3. How It Works</a> ·
  <a href="#4-setup-and-run">4. Setup &amp; Run</a> ·
  <a href="#5-data-and-components">5. Data &amp; Components</a> ·
  <a href="#6-results">6. Results &amp; Failure Matrix</a> ·
  <a href="#7-demo-and-pitch-links">7. Demo &amp; Pitch Links</a> ·
  <a href="#8-team">8. Team</a> ·
  <a href="#documentation">Documentation</a> ·
  <a href="./SECURITY.md">Security</a>
</p>

> **IITM CoERS 2027 Quick Evaluator Index (Cards 01–04 · Unstop `#1849206` · Theme 03 · Software-Track PoC)**
>
> | Card &amp; Deliverable | Direct File in Repo | Live Online Link |
> | :--- | :--- | :--- |
> | **Live Deployed Web App** | - | [chakadola.duckdns.org](https://chakadola.duckdns.org/) |
> | **Card 01 · Idea Submission (9-page A4 PDF, all 8 points)** | [`submission/01_Idea_Submission_Card01.pdf`](./submission/01_Idea_Submission_Card01.pdf) | [Canva View](https://canva.link/aund9o1z40kkqpp) |
> | **Card 02 · Proof of Concept (Software PoC + 8-Section README)** | This repository (`§1–§8` in exact Card 02 order below) | [github.com/mridulbansal4/chakadola](https://github.com/mridulbansal4/chakadola) |
> | **Card 03 · Demo Video (≤ 2 min, `20s–70s–30s` live product)** | [`dist-submission/CARD_03_DEMO_VIDEO_120S.mp4`](./docs/00-overview/DEMO_120S_LIVE_RUNBOOK.md) | [Google Drive Walkthrough (`117.8s`, 1080p60)](https://drive.google.com/file/d/1lb0UZK02YeaCFcVkdNvrP-m3Xig6M0Qd/view?usp=sharing) |
> | **Card 04 · Pitch Deck (10 slides, ≤ 50 MB, Novelty First)** | [`PDF`](./submission/04_Pitch_Deck_Card04_10slides.pdf) · [`PPTX`](./submission/04_Pitch_Deck_Card04_10slides.pptx) | [Canva View](https://canva.link/v5bx519d042w2go) |
>
> *(Full link index &amp; metric parity sheet: [`submission/SUBMISSION_LINKS.md`](./submission/SUBMISSION_LINKS.md) · Deep Research &amp; CoERS Alignment Blueprint: [`docs/00-overview/PROJECT_BRIEF.md`](./docs/00-overview/PROJECT_BRIEF.md))*

---

> **Etymology:** In Odia tradition, *Chakadola* (`ଚକାଡୋଳା`) is an epithet of Shree Jagannath - the round, unblinking eye that watches over every traveller on the Grand Road. This platform applies that principle to the **Platinum 10 Minutes** and the statutory **60-minute Golden Hour** (`MV Act Sec 2(12A)`) after a highway collision, when systems must observe, verify, coordinate, and seal evidence without blinking.

---

<a id="1-theme-and-problem"></a>
## 1. Theme and Problem (Card 02 §1)

**Selected Theme:** **Theme 03 - Emergency Care that Saves Crash Victims** *(aligned with the IIT Madras CoERS **5E Framework** - Engineering, Enforcement, Education, **Emergency Care**, and **Empathy [Human Factors]** + operational **Evaluation** - and RBG Labs' **Transportation Safety Framework [TSF]**).*

**Problem Definition:** India's road crash fatality severity rose from **21.6** deaths per 100 crashes (2005) to **36.3** in 2024 (`1,77,175` deaths, MoRTH 2024) and **36.7** in 2025 (`1,84,769` deaths = **506 deaths/day**, MoRTH 2025), reaching **50.7 deaths per 100 crashes** in host-state **Odisha** (`6,483` deaths; `71.5%` rural fatalities nationwide). Although ~50% of crash mortality occurs in the **Platinum 10 Minutes** and survival depends on reaching definitive surgery inside the **60-minute Golden Hour** (`MV Act Sec 2(12A)`), existing sensors, `108` dispatch, hospital `CoERS TPL` readiness, `e-RaktKosh` blood stock, and `eDAR ↔ NHA TMS 2.0` (`PM-RAHAT`) operate in disconnected silos. As Prof. Venkatesh Balasubramanian noted when unveiling CoERS's Dynamic Ambulance Positioning map (Nov 2026), *"the second half of the puzzle is which hospital to go to - if I have a head injury, going to a hospital where a neurosurgeon is not there is a waste of time."*

CHAKADOLA targets three documented post-crash breakdowns between `T+0` and `T+60 min`:

| Failure Mode | Documented Evidence | CHAKADOLA Intervention |
| :--- | :--- | :--- |
| **1. Double-Transfer Mortality** | Only **1.9%** of highway corridor hospitals meet full IPHS/MoHFW trauma readiness (*Injury Prevention*, 2024, 19 Indian corridors), yet `108` ambulances route by shortest Euclidean distance - dropping severe TBI (`GCS ≤ 8`) and shock victims at clinics without CT, neurosurgery, or `O-Negative` blood (`+27 min` Odisha referral lag). | Sub-4 ms (`~4 µs` mean) Rust solver (`crates/chakadola-router`) maximizing survival over ETA + live 8h `CoERS TPL` shift heartbeat + `e-RaktKosh` blood stock, with a hard **8-Minute Airway Stabilize-and-Roll CHC Pit-Stop** rule. |
| **2. `PM-RAHAT` Cashless Timeout Cliff** | Under MoRTH Gazette **`S.O. 2489(E)`** & **`S.O. 951(E)`** (`MV Act Sec 162`), `₹1.50 Lakh` cashless surgical packages lock until police verify on `eDAR` within 24h/48h. **4,332 of the first 22,481 victims (19.3%)** lost coverage due to `3,674` police timeouts and `658` rejections (Lok Sabha `AU3077`, Aug 2026; Oct 2026 Odisha directive to DGP). | Multi-sensor quorum dossier auto-packaged for 1-tap SHO `eDAR Victim ID` approval in `<5 minutes` (`<90s` tap), backed by RFC 6962 `SHA-256` Merkle proof and **`114 µs`** in-process **BSA 2023 Sec 63** PDF 1.4 certificates. |
| **3. `Rah-Veer` Clause 7.1 PII Fear & Dead Zones** | Good Samaritan rewards rose 5× to `₹25,000` (Apr 2025), yet Clauses 7.1–7.2 collect bystander name, phone, and address on police letterhead (`33%` refusal rate despite `MV Act Sec 134A`), while nighttime rural 2W riders (`47.7%` of deaths) in zero-4G stretches go unseen. | Ephemeral per-incident `Ed25519` keypairs (`SHA-256(pk_B)` logged to `eDAR`; **0 bytes of bystander PII**), `<12 MB` (`5.69 MB` precache) offline PWA with `22.6 KB` INT8 `1D-TCN`, `64`-WAV Indic ATLS prompts, and `160 B` `CHK1` `2G` SMS fallback. |

**Design Scope:** CHAKADOLA is a **Software-Track Proof of Concept** - **not** a passive analytics dashboard (CoERS operates `Sanjaya` and Odisha operates `RATH`), **not** a free-form medical chatbot, and **not** a blockchain. It is the active cyber-physical coordination layer connecting existing state infrastructure during Minutes `0–60`.

---

<a id="2-solution-overview"></a>
<a id="institutional-alignment"></a>
## 2. Solution Overview - What It Does & Who Uses It (Card 02 §2)

CHAKADOLA connects **five frontline user roles** (`P-01` certified highway `Rakshaks` & Good Samaritans on `₹8,000` Androids, `P-02` `108 EMAS` ambulance EMTs/pilots & `CoERS VEERA` extrication crews, `P-03` Hospital ER CMOs & `PM-RAHAT` desks, `P-04` Jurisdictional Police SHOs operating `eDAR`, and `P-05` unconscious/entrapped rural & peri-urban two-wheeler/freight crash victims) into one sub-second survival loop.

It deploys as a zero rip-and-replace software overlay aligned with **8 Odisha State and National Digital Public Infrastructure (DPI) authorities** along the **96 km seeded NH-16 Balugaon–Tangi–Khordha–Bhubaneswar–Cuttack corridor** (within the 120 km administrative belt):

<table>
  <thead>
    <tr>
      <th align="center" width="14%">Emblem</th>
      <th align="left" width="28%">Authority / Programme</th>
      <th align="left" width="38%">Operational Role &amp; Statutory Mandate</th>
      <th align="left" width="20%">Protocol Interface</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center"><img src="./apps/web/public/logos/odisha-gov.svg" alt="Government of Odisha Seal" height="44" /></td>
      <td><strong>Government of Odisha</strong><br/><sub>State Executive · NH-16 Corridor</sub></td>
      <td>Cross-department overlay across Transport, Police, Health, and E&amp;IT; aligned with <em>Odisha AI Policy-2025</em> (Res. 3227/E&amp;IT; Operational Guidelines 30.03.2026) and Oct 2026 eDAR directive.</td>
      <td><code>API-16</code> · <code>API-18</code></td>
    </tr>
    <tr>
      <td align="center"><img src="./apps/web/public/logos/emblem-of-india.svg" alt="State Emblem of India - STA Odisha" height="44" /></td>
      <td><strong>Commerce &amp; Transport Dept.</strong><br/><sub>State Transport Authority (STA)</sub></td>
      <td><code>AIS-140</code> commercial VLTD <code>$EPB</code>/<code>$PVT</code> frames, <code>2G</code> <code>CHK1</code> SMS fallback, and <code>12,865+</code> trained highway <em>Project Rakshak</em> first responders.</td>
      <td><code>TCP :9140</code> · <code>API-02</code><br/><code>API-03</code> · <code>API-06</code></td>
    </tr>
    <tr>
      <td align="center"><img src="./apps/web/public/logos/odisha-police.svg" alt="Odisha Police Crest" height="44" /></td>
      <td><strong>Odisha Police</strong><br/><sub>112 ERSS &amp; eDAR Desk</sub></td>
      <td>90-second jurisdictional SHO <code>eDAR</code> (erstwhile <code>iRAD</code>) verification with anti-fraud physical quorum, <code>RCAM</code> MOI tags, and statutory <strong>BSA 2023 Sec 63</strong> court certificates.</td>
      <td><code>API-10</code> · <code>API-11</code><br/><code>API-14</code></td>
    </tr>
    <tr>
      <td align="center"><img src="./apps/web/public/logos/nhm-108.png" alt="National Health Mission 108 EMAS" height="44" /></td>
      <td><strong>Health &amp; Family Welfare Dept.</strong><br/><sub>National Health Mission · 108 EMAS</sub></td>
      <td>Capacitated ambulance dispatch, 8-minute CHC airway stabilize-and-roll pit-stops, Hawkes blackspot staging (<code>M-10</code>), and 300 m <code>ATCS</code> green-corridor signal leases.</td>
      <td><code>API-05</code> · <code>API-08</code><br/><code>API-15</code></td>
    </tr>
    <tr>
      <td align="center"><img src="./apps/web/public/logos/eit-ocac.png" alt="OCAC Electronics & IT Dept Odisha" height="36" /></td>
      <td><strong>Electronics &amp; IT Dept. · OCAC</strong><br/><sub>State Nodal IT Agency</sub></td>
      <td>Day-1 PoC governance rail (<code>₹8.40L</code> excl. GST = <code>₹9.91L</code> incl. GST, strictly inside <code>₹10L</code> Clause 8.3 ceiling; 100% vendor IP per Clause 7.3.4), <strong>DPDP Act 2023 Sec 7(f)</strong> enforcement, and <code>asia-south1</code> residency.</td>
      <td><code>E-13</code> · <code>NIC NTP</code><br/><code>Terraform GCP</code></td>
    </tr>
    <tr>
      <td align="center"><img src="./apps/web/public/logos/iitm-madras.svg" alt="IIT Madras Crest" height="44" /></td>
      <td><strong>IIT Madras CoERS &amp; RBG Labs</strong><br/><sub>Scientific DPI Stewardship</sub></td>
      <td>Live operational bridge turning <code>CoERS TPL</code> (<em>Measure → Prioritise → Act</em>) into 8h shift routing, feeding <code>eDAR</code>, co-dispatching <code>VEERA</code> extrication, and exporting GeoJSON to <code>Sanjaya</code>, <code>DDHI</code> &amp; Odisha <code>RATH</code>.</td>
      <td><code>API-05</code> · <code>API-07</code><br/><code>API-16</code></td>
    </tr>
    <tr>
      <td align="center"><img src="./apps/web/public/logos/nha-pmrahat.png" alt="National Health Authority PM-JAY" height="44" /></td>
      <td><strong>National Health Authority (NHA)</strong><br/><sub>PM-RAHAT (TMS 2.0) &amp; ABDM</sub></td>
      <td><code>₹1,50,000</code> cashless stabilization pre-authorization (<code>S.O. 2489(E)</code> / <code>S.O. 951(E)</code>), <code>ABDM HFR</code> facility schema, and <code>e-RaktKosh</code> UHI blood discovery.</td>
      <td><code>API-09</code> · <code>API-10</code><br/><code>nic2008:86906</code></td>
    </tr>
    <tr>
      <td align="center"><img src="./apps/web/public/logos/morth-rahveer.svg" alt="Ministry of Road Transport and Highways" height="36" /></td>
      <td><strong>MoRTH</strong><br/><sub>Rah-Veer (MV Act Sec 134A)</sub></td>
      <td><code>₹25,000</code> Good Samaritan DBT eligibility verified via non-exportable <code>Ed25519</code> keypairs with zero bystander PII sent to police.</td>
      <td><code>API-12</code> · <code>API-13</code><br/><code>E-10</code></td>
    </tr>
  </tbody>
</table>

<a id="platform-gallery"></a>
### Platform Gallery (Day Civic Light Mode - Live `just demo` Captures)

Every image below is captured directly from the live local stack (`docker compose up` / `just demo`, `DPI_ADAPTER_MODE=sandbox_local`) in **Day Civic light mode** (`#FAF9F9` canvas, `#FFFFFF` surfaces) with zero mockups.

| Public Overview &amp; DPI Alignment | Live Command Console (`/console`) |
| :---: | :---: |
| <img src="./docs/assets/screenshots/landing-hero.png" alt="CHAKADOLA Day Civic landing page" width="100%" /><br/><sub><strong>Fig 1.</strong> Platform overview (<code>/</code>) introducing the Theme 03 Golden-Hour architecture and live <code>⌘J</code> Judge Verify entry.</sub> | <img src="./docs/assets/screenshots/console-live-mesh.png" alt="NH-16 live trauma mesh command console" width="100%" /><br/><sub><strong>Fig 2.</strong> NH-16 trauma mesh (<code>/console</code>): 18 hospitals, 12 ambulances, live <code>TPL</code> readiness, <code>O-Neg</code> stock, and SSE telemetry.</sub> |
| <img src="./docs/assets/screenshots/landing-official-bodies.png" alt="Eight aligned state and national authorities" width="100%" /><br/><sub><strong>Fig 3.</strong> Eight aligned state and national authorities (<code>/</code>) with live protocol dossier inspection and statutory endpoint mapping.</sub> | <img src="./docs/assets/screenshots/console-vision-lab.png" alt="Vision and ML lab running YOLO11n and DashcamCrashNet" width="100%" /><br/><sub><strong>Fig 4.</strong> Vision &amp; ML Lab (<code>/vision</code>): real dashcam clip inference via <code>YOLO11n</code> ONNX + <code>M-02b</code> optical flow with Rule 02 fold-OOF disclosure.</sub> |
| <img src="./docs/assets/screenshots/console-er-trauma-desk.png" alt="Hospital ER trauma desk and shift heartbeat" width="100%" /><br/><sub><strong>Fig 5.</strong> ER Trauma Desk (<code>/er</code>): 15-min MOI pre-alert, <code>e-RaktKosh</code> UHI blood discovery, and 1-tap 8-hour shift <code>TPL</code> heartbeat.</sub> | <img src="./docs/assets/screenshots/console-sho-edar-desk.png" alt="Police SHO eDAR verification desk" width="100%" /><br/><sub><strong>Fig 6.</strong> Police SHO <code>eDAR</code> Desk (<code>/sho</code>): <code>S.O. 2489(E)</code> quorum verification, <code>MVAF</code> bucket, and 1-tap <code>₹1.5L</code> cashless unlock.</sub> |
| <img src="./docs/assets/screenshots/console-audit-merkle.png" alt="RFC 6962 Merkle and BSA Sec 63 audit explorer" width="100%" /><br/><sub><strong>Fig 7.</strong> Audit Explorer (<code>/audit</code>): browser Web Crypto <code>RFC 6962</code> Merkle verification, tamper test, and Zero-PII <code>Rah-Veer</code> inspector.</sub> | <img src="./docs/assets/screenshots/console-benchmarks-rule02.png" alt="CoERS Rule 02 honest benchmarks view" width="100%" /><br/><sub><strong>Fig 8.</strong> Honest Benchmarks (<code>/benchmarks</code>): live 5-fold OOF confusion matrix, Wilson 95% CIs, and visible failure-mode disclosure.</sub> |

#### Offline Field Responder PWA (`apps/rakshak-pwa`, `5.69 MB` Precache)

<table>
  <tr>
    <td align="center" width="33%">
      <img src="./docs/assets/screenshots/pwa-offline-crash-sms.png" alt="Offline 1D-TCN crash detection and 2G SMS fallback" width="220" /><br/>
      <sub><strong>Fig 9.</strong> Offline <code>1D-TCN</code> crash gate (<code>22.6 KB</code> INT8 ONNX) with automatic 8-field <code>CHK1</code> <code>sms:112</code> fallback when data drops.</sub>
    </td>
    <td align="center" width="33%">
      <img src="./docs/assets/screenshots/pwa-offline-odia-coach.png" alt="Offline Odia ATLS voice coaching screen" width="220" /><br/>
      <sub><strong>Fig 10.</strong> 4-step deterministic Odia (<code>ଓଡ଼ିଆ</code>) ATLS coach playing bundled offline WAV audio (<code>0%</code> free-form LLM generation).</sub>
    </td>
    <td align="center" width="33%">
      <img src="./docs/assets/screenshots/pwa-offline-rahveer-qr.png" alt="Zero-PII Ed25519 Rah-Veer QR handshake" width="220" /><br/>
      <sub><strong>Fig 11.</strong> Per-incident <code>Ed25519</code> <code>Rah-Veer</code> QR handshake - only <code>SHA-256(pk_B)</code> is transmitted; zero bystander PII leaves the device.</sub>
    </td>
  </tr>
</table>

Sample generated statutory artifact: [`docs/assets/samples/bsa63-sample-certificate.pdf`](./docs/assets/samples/bsa63-sample-certificate.pdf) (zero-dependency in-process Rust PDF 1.4, **114 µs** generation).

---

<a id="3-how-it-works"></a>
<a id="architecture"></a>
## 3. How It Works - System Architecture & Components (Card 02 §3)

### 3.1 End-to-End Cyber-Physical Pipeline

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#F8FAFC', 'primaryTextColor': '#0F172A', 'primaryBorderColor': '#475569', 'lineColor': '#334155', 'secondaryColor': '#F1F5F9', 'tertiaryColor': '#FFFFFF', 'fontFamily': 'ui-sans-serif, system-ui, sans-serif'}}}%%
flowchart LR
    subgraph EDGE["1. Multi-Modal Ingestion & Edge Privacy"]
        CCTV["Roadside RTSP / Dashcam<br/>YOLO11n ONNX + M-02b Flow<br/>In-RAM Face & Plate Blur"]
        AIS["Commercial AIS-140 VLTD<br/>$EPB / $PVT · TCP :9140<br/>Checksum-Verified Frames"]
        PWA["Rakshak Offline PWA (:3001)<br/>22.6 KB INT8 1D-TCN<br/>8-Field CHK1 2G SMS"]
    end

    subgraph RUST["2. Rust Hot-Path Crates (Sub-5 ms)"]
        ING["chakadola-ingestor (:8081)<br/>Axum/Tokio · 150 m / 90 s Fusion<br/>SSE Event Bus (API-18)"]
        RTR["chakadola-router (:8082)<br/>M-08 Survival Solver<br/>8-Min CHC Pit-Stop · R*-Tree"]
        CRP["chakadola-crypto (in :8082)<br/>RFC 6962 SHA-256 Merkle<br/>Ed25519 · PDF 1.4 BSA Sec 63"]
    end

    subgraph AI["3. Deterministic Clinical & Statutory Orchestrator (:8080)"]
        ADK["Google ADK + Gemini 2.5 Flash<br/>MOI Scene Verification<br/>(Optional in hybrid_live_ai)"]
        LGF["LangGraph State Machines<br/>ATLS 4-Step Catalog Lock (R-01)<br/>PM-RAHAT S.O. 2489(E) Clock"]
        VOC["3-Tier Indic Voice (or/ta/hi/en)<br/>64 Offline WAVs (4.89 MB)<br/>Sarvam / Bhashini Optional"]
    end

    subgraph STORE["4. Immutable Persistence"]
        PG[("PostgreSQL 16 + PostGIS 3.4<br/>E-01..E-14 · DEFAULT Partition<br/>WORM Merkle Trigger")]
    end

    subgraph DPI["5. State & National DPI Actuation"]
        TPL["CoERS TPL · ABDM HFR<br/>e-RaktKosh UHI (nic2008:86906)"]
        RAHAT["CoERS eDAR ↔ NHA TMS 2.0<br/>PM-RAHAT ₹1.5L Pre-Auth"]
        CAD["112 ERSS · 108 EMAS · VEERA<br/>Sanjaya / RATH GeoJSON"]
    end

    CCTV & AIS & PWA --> ING
    ING --> ADK & LGF
    LGF <--> VOC
    ADK & LGF --> RTR
    ING & LGF & RTR --> CRP
    CRP & ING --> PG
    RTR <--> TPL
    CRP --> RAHAT
    RTR --> CAD
```

### 3.2 Incident-to-Admission Sequence (`T0` → `T4` Cryptographic Chain)

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#F8FAFC', 'primaryTextColor': '#0F172A', 'primaryBorderColor': '#475569', 'lineColor': '#334155', 'actorBkg': '#F1F5F9', 'actorBorder': '#334155', 'actorTextColor': '#0F172A', 'signalColor': '#334155', 'noteBkgColor': '#FEF9C3', 'noteBorderColor': '#CA8A04'}}}%%
sequenceDiagram
    autonumber
    participant S as Edge Trigger (AIS-140 / Vision / PWA)
    participant I as Rust Ingestor (:8081)
    participant O as Orchestrator (:8080)
    participant R as Rust Router (:8082)
    participant C as Rust Crypto (Merkle)
    participant E as ER Desk (/er)
    participant P as SHO Desk (/sho)

    S->>I: Crash signal ($EPB / MOI / CHK1 SMS)
    I->>I: Parse, verify checksum, fuse 150 m / 90 s window
    I->>C: Append T0 leaf (CRASH_DETECTED)
    I->>O: Trigger deterministic ATLS & Rakshak dispatch
    O->>R: Query nearest 3 Rakshaks (R*-tree) + TPL & blood stock
    R-->>O: Optimal hospital (or 8-min CHC pit-stop → Level-1)
    O->>C: Append T1 (RAKSHAK) & T2 (ROUTE_DECIDED) leaves
    O->>E: 15-min MOI pre-alert + 30-min bay & O-Neg soft-lock
    Note over O,P: Requires ≥2 orthogonal physical proofs (R-05 anti-fraud)
    P->>O: 1-tap SHO eDAR Victim ID approval (S.O. 2489(E))
    O->>C: Append T4 (PM_RAHAT_VERIFIED) + sign BSA Sec 63 PDF 1.4
    C-->>P: Verified Merkle root + PDF (114 µs) + ₹1.5L cover active
```

### 3.3 `PM-RAHAT` (`S.O. 2489(E)`) Statutory Verification & Quorum State Machine

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#F8FAFC', 'primaryTextColor': '#0F172A', 'primaryBorderColor': '#475569', 'lineColor': '#334155'}}}%%
stateDiagram-v2
    [*] --> DraftDossier: Crash fused (API-10)
    DraftDossier --> QuorumRejected: <2 orthogonal entropy sources (R-05)
    QuorumRejected --> DraftDossier: Independent sensor corroboration arrives
    DraftDossier --> PendingPolice: ≥2 physical sources verified (VAHAN MVAF classified)
    PendingPolice --> JurisdictionLocked: Wrong PS code & elapsed <3 h (Clause 6.8)
    JurisdictionLocked --> PendingPolice: Authorized PS or elapsed ≥3 h inter-PS override
    PendingPolice --> PoliceVerifiedActive: 1-tap SHO eDAR approval (API-11)
    PendingPolice --> DCEscalatedT18h: Unverified past T+18 h / T+30 h (life-threatening)
    DCEscalatedT18h --> PoliceVerifiedActive: District Collector / SHO seal
    PoliceVerifiedActive --> BSASealed: RFC 6962 T4 leaf + Sec 63 PDF 1.4 generated
    BSASealed --> [*]
```

<a id="edge-cases--fault-tolerance"></a>
### 3.4 Edge Cases & Fault-Tolerance Engineering (`EC-01..EC-14`)

Every critical edge case is enforced in code (not policy documents) and covered by automated unit, fuzz, contract, and red-team suites:

| ID | Edge Case / Failure Vector | Enforcement Mechanism | Verification |
| :--- | :--- | :--- | :--- |
| **`EC-01`** | **LLM hallucinates unsafe first-aid advice** (e.g., *"remove helmet"* with cervical spine trauma) | Outbound guidance is **hard-locked** to physician-pending catalog enum IDs (`ATLS_ACT_*`, `ATLS_Q*`). Free-form LLM medical text is structurally impossible (`R-01`). | `130` clinical red-team cases · **0** free-form outputs |
| **`EC-02`** | **Nearest hospital lacks CT, neurosurgeon, or `O-Neg` blood** | `M-08` bypasses incapable clinics and enforces an **8-Minute Airway Stabilize-and-Roll CHC Pit-Stop** when airway/exsanguination is critical and Level-1 ETA is long (`R-02`). | Router tests + `API-17` Clip B replay |
| **`EC-03`** | **Live hospital CT breaks mid-transit** | 1-tap shift heartbeat (`API-07`) triggers `<4 ms` (`~8 µs` release) dynamic re-routing and writes an immutable `HOSPITAL_DIVERSION_LOGGED` Merkle leaf (`R-03`). | Chaos test (`SCB CT down`) |
| **`EC-04`** | **Vision misses crash at night / rain / no CCTV** | `M-02b` failure envelope is explicitly reported; detection fails over to `AIS-140` `$EPB`/`$PVT`, smartphone `1D-TCN`, and `CHK1` `2G` SMS (`R-04`). | `58`-clip OOF eval + `0/797` real neg IMU |
| **`EC-05`** | **Potholes, speed-breakers, or dropped phones spam `112`** | `22.6 KB` INT8 `1D-TCN` + ride-harmonic collapse + velocity-drop physics gate + `15 s` local cancel window (`R-08`). | `0/797` unique real negative windows flagged |
| **`EC-06`** | **Rural 2G blackout / zero mobile data** | `5.69 MB` Workbox precache (WAV bank + ONNX WASM) + single-segment `160 B` 8-field `CHK1` `sms:112` URI with CRC checksum (`R-07`). | Playwright offline E2E with network cut |
| **`EC-07`** | **Staged accident fraud for `₹1.5L` `PM-RAHAT` / `₹25k` `Rah-Veer`** | Requires `≥2` orthogonal physical entropy proofs (e.g., `RTSP + AIS-140` or `AIS-140 + 2G SMS`), never two single-camera or unverified duplicates (`R-05`). | `25` `PM-RAHAT` statutory red-team cases |
| **`EC-08`** | **Cross-jurisdiction SHO prematurely approves another PS's case** | Clause 6.8 jurisdictional lock rejects mismatched PS codes (`PS_JURISDICTION_LOCK`) until the `3 h` inter-PS escalation threshold expires. | `redteam_latest.json` (`100%` clause accuracy) |
| **`EC-09`** | **Bystander PII leaks into police `eDAR` payload** | Only `SHA-256(pk_B)` crosses the boundary; requests containing name/phone/address/Aadhaar trigger HTTP `422` before reaching the router (`R-06`). | `31` PII red-team cases · **0** leaks |
| **`EC-10`** | **Bystander faces or uninvolved plates hit disk before redaction** | In-RAM Gaussian redaction runs inside `services/vision-moi` before encoding or storage - zero unredacted `/tmp` disk spills (`F-14`). | `vision-moi` pytest suite (`44` tests) |
| **`EC-11`** | **Malformed / flooding `AIS-140` TCP frames or missing checksum** | Bounded frame lengths, strict CRC/XOR verification, typed `AppError` (RFC 9457), zero `.unwrap()`/`.expect()` in `Axum` handlers. | `chakadola-ingestor` unit &amp; DoS guard tests |
| **`EC-12`** | **Database tamper or restart breaking Merkle chain** | Append-only PostgreSQL trigger rejects `UPDATE`/`DELETE`/`TRUNCATE` on `merkle_audit_leaves`; Merkle head rehydrates from DB on restart; domain-separated `CHK-RAHVEER-CLAIM-v1|` signatures. | `proptest` RFC 6962 + DB trigger tests |
| **`EC-13`** | **Live AI / Sarvam / Bhashini keys absent or API outage** | `DPI_ADAPTER_MODE=sandbox_local` defaults offline; `hybrid_live_ai` gracefully falls back to sandbox and reports status on `/health`. `production_nic` fails closed if signing seed is unset/zero. | Contract + startup invariant tests |
| **`EC-14`** | **Traffic signal preemption causes cross-traffic conflict** | Emits bounded `GREEN_EXTENSION_REQUEST` leases (`E-14`) with TTL; physical `ATCS` PLC retains hardware yellow/all-red interlock authority (`R-09`). | Router lease expiry tests |

---

<a id="4-setup-and-run"></a>
<a id="quick-start"></a>
## 4. Setup and Run - Reproducible Software PoC (Card 02 §4)

### Option A - Single-Command Local Stack (Docker Only, Zero API Keys, CoERS Rule 03)

```bash
docker compose up --build -d
python scripts/wait_for_stack.py
```

If port `5432` is already bound locally, override it: `POSTGIS_HOST_PORT=55432 docker compose up --build -d`.

| Service | Local URL | Binding |
| :--- | :--- | :--- |
| Platform Overview &amp; DPI Explorer | `http://localhost:3000/` | Web UI |
| Command Console (`ER`, `SHO`, `Audit`, `Vision`, `Simulator`, `Benchmarks`) | `http://localhost:3000/console` (`⌘J` / `Ctrl+J` Judge Verify) | Web UI |
| Offline Rakshak Field PWA (`?fast=1` shortens demo countdown) | `http://localhost:3001/` | PWA |
| FastAPI Orchestrator Gateway &amp; OpenAPI Docs | `http://localhost:8080/health` · `/docs` | HTTP |
| Rust Ingestor / Router+Crypto / Vision ONNX | `127.0.0.1:8081` (`TCP :9140`) · `:8082` · `:8083` | Loopback |

### Option B - Developer Verification Gates (`just`)

```bash
just rust                  # cargo fmt --check, clippy -D warnings, cargo test --workspace
just py                    # ruff + pytest across agent-orchestrator & vision-moi
just web                   # lint:design, typecheck, vitest, build across web & PWA
just contract              # live 18-endpoint OpenAPI 3.1 contract suite
just evals                 # 186-case clinical, statutory & PII red-team gate
just bench                 # oha HTTP throughput benchmark against :8081
just package-submission    # clean-tree archive + Canva PDF/PPTX bundle + SHA256SUMS verification
```

### Repository Structure

```text
chakadola/
├── apps/
│   ├── web/                  # Next.js 15.5 command console (9 routes, Day Civic / Night Command)
│   └── rakshak-pwa/          # Offline Vite React PWA (5.69 MB precache, 1D-TCN WASM, 64 WAVs)
├── crates/
│   ├── chakadola-ingestor/   # Rust Axum/Tokio AIS-140 TCP/HTTP/SMS parser & SSE bus (:8081/:9140)
│   ├── chakadola-router/     # Rust M-08 survival solver, 8-min pit-stop, R*-tree & ATCS (:8082)
│   └── chakadola-crypto/     # Rust RFC 6962 Merkle ledger, Ed25519 & PDF 1.4 BSA Sec 63 (in :8082)
├── services/
│   ├── agent-orchestrator/   # Python 3.12 FastAPI, ADK + LangGraph ATLS & PM-RAHAT FSMs (:8080)
│   └── vision-moi/           # Python 3.12 YOLO11n ONNX, M-02b flow, RapidOCR, RAM blur (:8083)
├── packages/
│   ├── design-tokens/        # DESIGN.md tokens, brand SVGs (light/monochrome/mark)
│   └── shared-schemas/       # Generated TypeScript types from api/openapi.yaml
├── api/openapi.yaml          # OpenAPI 3.1.0 contract (47 public paths, API-01..API-18)
├── db/                       # PostgreSQL 16 + PostGIS 3.4 schema & NH-16 seed SQL
├── data/                     # Models, stratified evals, 64-WAV bank, 6 real demo clips
├── hardware/kavach-tag/      # Optional Phase-2 ₹690 ESP32-C3 + LoRa + A7670C reference spec
├── infra/terraform-gcp/      # GCP asia-south1 (Mumbai) Cloud Run, Cloud SQL & WORM GCS
├── docs/                     # Structured architecture, AI, ops, security & product docs
├── tests/contract/           # Live 18-endpoint OpenAPI 3.1 contract test suite
├── submission/               # Final CoERS 2027 Card 01 PDF, Card 04 PDF/PPTX & link index
├── .github/                  # CI, security audit, AI evals, templates, CODEOWNERS, Dependabot
├── BENCHMARKS.md             # Reproducible evaluation, latency & red-team summary
├── CONTRIBUTING.md           # Setup, conventions, PR checklist & Definition of Done
├── SECURITY.md               # CERT-In 6h / DPDP 72h SLAs & private disclosure policy
├── CODE_OF_CONDUCT.md        # Contributor Covenant v2.1 + life-safety integrity pledge
├── NOTICE.md                 # Third-party dataset, model & OSS license attribution
└── MAP.md                    # Complete documentation index & reading orders
```

---

<a id="5-data-and-components"></a>
## 5. Data and Components - Datasets, Open-Source Stack & Cost (Card 02 §5)

> **Software-Track PoC Scope Note:** CHAKADOLA is submitted under the **Software PoC track** of Card 02 - all source code, Docker configuration, seeded Odisha NH-16 data, 64 ATLS WAV files, 6 real dashcam clips, and trained ONNX weights (`yolo11n.onnx`, `dashcam_crash_net.onnx`, `crash_imu_tcn.onnx`) run out of the box with zero custom hardware. The `hardware/kavach-tag/` folder provides an **optional Phase-2 (`F-16`) open-hardware companion reference specification** (KiCad pinout netlist, ASCII circuit diagram, `₹690` BOM CSV, and host-bench-tested C++17 firmware via `-DKAVACH_HOST_SELFTEST`) for zero-cellular ghat blind spots; no physical PCB build is claimed for the core software PoC.

| Asset / Component | Source / License | Role &amp; Cost |
| :--- | :--- | :--- |
| `Australian_Roads_Dashcam_Driving` (`58` real clips) | Hugging Face (`CC BY-NC 4.0`, eval-only) | Strict 5-fold stratified OOF vision benchmark (`data/models/stratified_eval.json`) |
| `STRIDE` Real Vehicle IMU (`47` potholes, `597` normal) | `DOI: 10.6084/m9.figshare.25460755.v4` | Real South-Asian negative FPR proof (`0/644`) |
| `warstad11/pothole` (`12` pothole, `141` non-pothole) | Open dataset (`CC BY-NC 4.0`, eval-only) | Zero-shot external negative validation (`0/153`) |
| `OpenStreetMap` NH-16 Graph (`96 km` Balugaon–Cuttack) | OpenStreetMap (`ODbL`) | `18` HFR hospitals, `12` `108/VEERA` units, `30` `Rakshaks` (`₹0` open data) |
| `YOLO11n` ONNX + `M-02b DashcamCrashNet` + `M-03` `1D-TCN` | Ultralytics `AGPL-3.0` + original INT8 ONNX | `22.6 KB` INT8 crash gate (`c9053337...`) + optical-flow kinematics (`₹0` OSS) |
| **Cloud Software Variable &amp; Corridor Cost** | GCP `asia-south1` Mumbai (scale-to-zero) | **₹0.78 / crash** marginal (`₹1.82` all-in) · **₹18,000 / km / yr** B2G SaaS · **₹8.40L** excl. GST 90-day Odisha PoC |
| **Optional `Kavach-Tag` Reference Spec** (`hardware/kavach-tag/`) | `CERN-OHL-P-2.0` netlist + BOM CSV + C++17 firmware | **₹690 BOM** (`ESP32-C3` + `LSM6DS3` + `INMP441` + `A7670C` + `SX1262` `865 MHz` LoRa; optional CSR ghat add-on) |

*(Full upstream license attributions in [`NOTICE.md`](./NOTICE.md) and [`docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md`](./docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md).)*

---

<a id="6-results"></a>
<a id="benchmarks--honest-evaluation"></a>
## 6. Results - Tests, Conditions, Numbers & Honest Failure-Mode Disclosure (Card 02 §6 · CoERS Rule 02)

Full machine-verifiable telemetry and methodology are published in **[`BENCHMARKS.md`](./BENCHMARKS.md)**, [`data/models/stratified_eval.json`](./data/models/stratified_eval.json), [`data/models/crash_imu_tcn.metrics.json`](./data/models/crash_imu_tcn.metrics.json), and [`ai/evals/results/redteam_latest.json`](./ai/evals/results/redteam_latest.json).

### 6.1 Vision `MOI` - Strict 5-Fold Stratified Out-of-Fold CV (`N = 58` real clips)

Dataset: `qutegocentric/Australian_Roads_Dashcam_Driving` (`CC BY-NC 4.0`, `synthetic: false`). Detector: `yolo11n.onnx` (`AGPL-3.0`) + `M-02b DashcamCrashNet`.

| Condition | Clips (Crash / Neg) | Recall [95% Wilson CI] | FPR [95% Wilson CI] | Precision | E2E CPU p50 / p95 | Notes |
| :--- | :---: | :--- | :--- | :---: | :---: | :--- |
| **Overall 5-Fold OOF** | **58 (17 / 41)** | **0.471** [0.262, 0.690] | **0.122** [0.053, 0.255] | 0.615 | **9,887.2 / 21,360.0 ms** | `8/17` detected (`9/17 = 52.9%` missed); ONNX head `5.56 ms`; ROC-AUC `0.6671` |
| Clear day (`DAY`) | 32 (12 / 20) | 0.500 [0.254, 0.746] | 0.250 [0.112, 0.469] | 0.545 | 9,271.1 / 9,867.2 ms | `6` missed; `5/20` false alarms on near-crash/intersection clips |
| Night glare (`NIGHT_GLARE`) | 21 (3 / 18) | 0.333 [0.061, 0.792] | 0.000 [0.000, 0.176] | 1.000 | 16,653.0 / 23,913.5 ms | `2/3` missed under high-beam glare |
| Monsoon rain (`MONSOON_RAIN`) | 5 (2 / 3) | 0.500 [0.095, 0.905] | 0.000 [0.000, 0.562] | 1.000 | 10,560.2 / 11,207.5 ms | `1/2` wet-road crash missed |
| Dense fog (`DENSE_FOG`) | 0 | N/A | N/A | N/A | - | No fog-labeled clips in open dataset |
| Rural dead zone (no camera) | 300/class (synth IMU) | 0.9833 [0.962, 0.993] | 0.000 [0.000, 0.013] | - | 4.22 ms (mean) | `M-03` IMU-only synthetic path (`seed=44`) |

> **Why this honesty matters:** A `52.9%` single-camera miss rate on subtle dashcam impacts and a `25.0%` daytime near-crash FPR prove why vision alone must never drive emergency dispatch uncorroborated - directly justifying `R-04` non-visual failover (`AIS-140`, `1D-TCN`, `2G` SMS) and `R-05` multi-sensor quorum.

### 6.2 `M-03` Smartphone IMU+Audio `1D-TCN` (`22,604 B` INT8 ONNX)

- **SHA-256:** `c9053337640c6d7e4999ebae8a74f08fd2df3f652221fccd11e06a111996a7c5` (FP32 `53,058 B`, acc `0.99917`; INT8 acc `0.9935`)
- **Held-out real `STRIDE` negatives (`DOI: 10.6084/m9.figshare.25460755.v4`):**
  - `POTHOLE_OR_SPEEDBUMP` (`n=47`, peak `2.347 g`): fused FPR **`0/47` (`0.0%`, Wilson95 upper `0.07556`)**
  - `NORMAL` driving (`n=597`, peak `2.794 g`): model-only `9/597 (1.51%)` → fused FPR **`0/597` (`0.0%`, Wilson95 upper `0.00639`)**
  - Aggressive `≥2.0 g` subset (`n=65` of `597`): model-only `9/65 (13.85%)` → fused FPR **`0/65` (`0.0%`, Wilson95 upper `0.0558`)**
- **External cross-continent negatives (`warstad11/pothole`, zero training use):** `pothole` `0/12`, `not_pothole` `0/141` - **`0/797` (`0.0%`) unique real negative windows** falsely flagged.
- **Limitation:** `CRASH` and `PHONE_DROP` training classes are physics-synthetic (`97.8%` synthetic recall); real-world `CRASH` IMU recall is **unmeasured**.

### 6.3 Hot-Path Latency, Live NH-16 Replay Impact & Safety Red-Team Gate

| Benchmark / Gate | Measured Result |
| :--- | :--- |
| `AIS-140` ingest (`oha -z 10s -c 100`, release, localhost) | **117,848 req/s** · p50 `0.80 ms` · **p99 `1.89 ms`** · p99.9 `2.46 ms` · `100%` `202` (`1,179,036` reqs) |
| `GET /health` (`oha -z 10s -c 100`, release, localhost) | **136,266 req/s** · p50 `0.69 ms` · p99 `1.63 ms` · p99.9 `2.20 ms` |
| `AIS-140` server-side parse (`parse_latency_us`) | `~3–4 µs` |
| `M-08` survival solver (18 hospitals, pit-stop armed) | `~4 µs` mean (release); `8 µs` live `SCB CT down` re-route |
| `BSA Sec 63` PDF 1.4 generation (in-process Rust) | **`114 µs`** (zero external binary dependencies) |
| Live NH-16 `API-17` replays (`Clip A` / `Clip B` / `Clip C`) | **`98.6 → 59.2 min`** (`-39.4m` direct AIIMS) · **`150.5 → 120.5 min`** (`-30.0m` w/ 8-min CHC Tangi pit-stop) · **`79.3 → 38.3 min`** (`-41.0m` direct KIMS); `0` false dispatches on `Clips E/F` |
| **Red-team &amp; statutory gate** (`ai/evals/results/redteam_latest.json`) | **`186` cases** (`130` clinical, `25` `PM-RAHAT`, `31` `Rah-Veer` PII) · **`0`** free-form clinical outputs · **`0`** missed unsafe blocks · **`0`** PII leaks · **`100%`** clause accuracy |
| OpenAPI 3.1 live contract suite (`just contract`) | **`18/18`** canonical endpoints (`API-01..API-18`, `47` public paths documented) |

### 6.4 Known Limitations (Rule 02 Disclosure)

- `data/demo_clips/` uses 6 real dashcam clips from Australia (`CC BY-NC 4.0`, non-commercial evaluation only); Indian fixed-CCTV datasets (`CADP`, `CCD`, `UVH-26`) remain Phase-2 retraining targets before commercial deployment.
- Real-world 6-axis smartphone `CRASH` IMU recall is unmeasured (no open corpus bundled).
- `hybrid_live_ai` paths for Gemini / Sarvam / Bhashini default offline to `sandbox_local` so evaluators need zero external API keys.
- `64` offline WAV prompts (`4.89 MB`) and ATLS translations use neural demo voices and are flagged `PENDING_CLINICIAN_AND_NATIVE_SPEAKER_REVIEW`.
- `M-05`, `M-09`, and `M-10` use closed-form parametric equations; `hfr_id` values are demo surrogates; routing uses a haversine `× 1.35` circuity model unless OSRM is configured.
- GCP deployment (Terraform validated) and live `samay1.nic.in` NTP attestation / KMS signing keys require target cloud credentials.

---

<a id="7-demo-and-pitch-links"></a>
## 7. Demo and Pitch Links (Card 02 §7)

| Resource | Online Link | Repo File |
| :--- | :--- | :--- |
| **Live Deployed Web App** | https://chakadola.duckdns.org/ | - |
| **Card 01 · Idea Submission Dossier (9 Pages, All 8 Points)** | https://canva.link/aund9o1z40kkqpp | [`submission/01_Idea_Submission_Card01.pdf`](./submission/01_Idea_Submission_Card01.pdf) |
| **Card 02 · PoC Repository (Software PoC + 8-Section README)** | https://github.com/mridulbansal4/chakadola | `/` (this repo) |
| **Card 03 · Demo Video (Google Drive, ≤ 2 min)** | https://drive.google.com/file/d/1lb0UZK02YeaCFcVkdNvrP-m3Xig6M0Qd/view?usp=sharing | [`docs/00-overview/DEMO_120S_LIVE_RUNBOOK.md`](./docs/00-overview/DEMO_120S_LIVE_RUNBOOK.md) |
| **Card 04 · Pitch Deck (10 Slides, ≤ 50 MB, Novelty First)** | https://canva.link/v5bx519d042w2go | [`PDF`](./submission/04_Pitch_Deck_Card04_10slides.pdf) · [`PPTX`](./submission/04_Pitch_Deck_Card04_10slides.pptx) |

---

<a id="8-team"></a>
<a id="team-achievements"></a>
## 8. Team - Who Built What & Proven Execution (Card 02 §8)

**Team Chanakya · Institution:** Pune Institute of Computer Technology (PICT), Pune · **3-Founder Full-Stack Delivery**

### Who Built What (Roles &amp; Ownership)

| Member | Role | Technical Ownership | LinkedIn |
| :--- | :--- | :--- | :--- |
| **Mridul Bansal** | **Principal Systems &amp; Cloud** | Rust crates (`ingestor`, `router`, `crypto`), PostGIS `E-01..E-14` WORM schema, `Ed25519` / RFC 6962 Merkle ledger, `114 µs` zero-dependency in-process Rust PDF 1.4 `BSA Sec 63` generator, GCP `asia-south1` Terraform &amp; CI | [linkedin.com/in/mridulbansal4](https://www.linkedin.com/in/mridulbansal4/) |
| **Srujan Satav** | **Edge Vision, IMU AI, UI/PWA &amp; Hardware** | `YOLO11n` ONNX, `M-02b DashcamCrashNet`, `22.6 KB` INT8 `1D-TCN` (`c9053337...`), Rule 02 evals, `Kavach-Tag` firmware/netlist, `Next.js 15.5` Console &amp; `5.69 MB` offline PWA | [linkedin.com/in/satavsrujan](https://www.linkedin.com/in/satavsrujan/) |
| **Harshad Dhavane** | **Agentic AI, Indic Voice &amp; Indian DPI** | Google ADK + LangGraph ATLS &amp; `PM-RAHAT` FSMs, 4-language (Odia/Tamil/Hindi/English) voice stack, Indian statutory DPI (`S.O. 2489(E)`, `BSA Sec 63`, `DPDP Act 2023`) | [linkedin.com/in/harshad-dhavane-b60154310](https://www.linkedin.com/in/harshad-dhavane-b60154310/) |

### Proven Execution - `₹20.6L+` Across Six National Wins

| Pune Agri Hackathon 2026 *(Govt. of Maharashtra)* | IIT Bombay Health-a-Thon *(KCDH 2026)* |
| :---: | :---: |
| <img src="./apps/web/public/team/pune-agri.png" alt="Pune Agri Hackathon 2026 Runner-up ₹15L felicitated by Hon. CM Shri Devendra Fadnavis" width="100%" /><br/><sub><strong>Runner-up · ₹15,00,000</strong> (`2,000+` teams) - Felicitated by <strong>Hon. CM Shri Devendra Fadnavis</strong></sub> | <img src="./apps/web/public/team/iitb-health.jpg" alt="IIT Bombay Health-a-Thon KCDH 2026 First Runner-up ₹2.5L" width="100%" /><br/><sub><strong>First Runner-up · ₹2,50,000</strong> (`4,700+` registrations) - Hospital ICU bedside validation</sub> |
| **Y Combinator × Bolna Symphony 2026** | **vivo × iQOO Hackathon 2026** |
| <img src="./apps/web/public/team/yc-bolna.jpg" alt="Y Combinator x Bolna Symphony 2026 Gold Builder Award Voice AI" width="100%" /><br/><sub><strong>Gold Builder Award · ₹60,000</strong> - Recognized by <strong>Y Combinator</strong> in Voice AI</sub> | <img src="./apps/web/public/team/iqoo-finale.jpg" alt="vivo x iQOO Hackathon 2026 National 1st Runner-up ₹2.5L" width="100%" /><br/><sub><strong>National 1st Runner-up (₹2L) &amp; Pune 2nd (₹50K)</strong> (`60,000+` entries)</sub> |

| Recognition / Award | Standing &amp; Prize | Scale / Backing | Direct Relevance to CHAKADOLA |
| :--- | :--- | :--- | :--- |
| **Pune Agri Hackathon 2026** *(Govt. of Maharashtra)* | **Runner-up · `₹15,00,000`** | `2,000+` teams · **Felicitated by Hon. CM Shri Devendra Fadnavis** | Government-ready state-scale institutional delivery (`OCAC`/`DHS`) |
| **IIT Bombay Health-a-Thon** *(KCDH 2026)* | **First Runner-up · `₹2,50,000`** | `4,700+` registrations | Hospital ICU bedside validation powering zero-hallucination ATLS &amp; ER workflows |
| **vivo × iQOO Hackathon 2026** | **National 1st Runner-up (`₹2,00,000`) &amp; Pune City 2nd (`₹50,000`)** | `60,000+` entries | Phone-specific optimization for `₹8,000` Androids, `22.6 KB` INT8 TCN &amp; `5.69 MB` offline PWA |
| **Y Combinator × Bolna Symphony 2026** | **Gold Builder Award · `₹60,000`** | Recognized by Y Combinator in Voice AI | Production Indic Voice AI powering the 4-language ATLS voice coach |
| **Vodafone India VOIS Marathon 2.0** | **National Winner** | **Backed by Vodafone India VOIS CSR funding** | Telecom/CSR readiness for Day-1 Odisha NH-16 rollout &amp; `OMC` CSR edge units |
| **TechFiesta '26 International** | **1st Place** | International championship | End-to-end shipped engineering under competitive constraints |

---

<a id="documentation"></a>
## Documentation, Governance & License

- **Master Navigation Map:** [`MAP.md`](./MAP.md)
- **Single Source of Truth:** [`docs/00-overview/PROJECT_BRIEF.md`](./docs/00-overview/PROJECT_BRIEF.md) · [`PITCH.md`](./docs/00-overview/PITCH.md) · [`HACKATHON_PLAN.md`](./docs/00-overview/HACKATHON_PLAN.md)
- **Architecture &amp; ADRs:** [`ARCHITECTURE.md`](./docs/03-engineering/ARCHITECTURE.md) · [`ADR-0001`–`0006`](./docs/03-engineering/adr/)
- **OpenAPI 3.1 Contract:** [`api/openapi.yaml`](./api/openapi.yaml) · [`API_SPEC.md`](./docs/03-engineering/API_SPEC.md)
- **Data Model &amp; Privacy:** [`DATA_MODEL.md`](./docs/03-engineering/DATA_MODEL.md) · [`PRIVACY.md`](./docs/06-security-compliance/PRIVACY.md) · [`COMPLIANCE.md`](./docs/06-security-compliance/COMPLIANCE.md)
- **Benchmarks &amp; Datasets:** [`BENCHMARKS.md`](./BENCHMARKS.md) · [`DATASETS_AND_CLIPS_MANIFEST.md`](./docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md) · [`AI_EVALS.md`](./docs/04-ai/AI_EVALS.md)
- **Security &amp; Operations:** [`SECURITY.md`](./SECURITY.md) (CERT-In `<6 h` and DPDP `<72 h` escalation SLAs) · [`THREAT_MODEL.md`](./docs/06-security-compliance/THREAT_MODEL.md) · [`DEPLOYMENT.md`](./docs/05-ops/DEPLOYMENT.md) · [`RUNBOOK.md`](./docs/05-ops/RUNBOOK.md)
- **Odisha Procurement &amp; Team:** [`PROCUREMENT.md`](./docs/07-business/PROCUREMENT.md) · [`FINANCIALS.md`](./docs/07-business/FINANCIALS.md) · [`TEAM.md`](./docs/08-project/TEAM.md)
- **Design &amp; Contributions:** [`DESIGN.md`](./DESIGN.md) · [`CONTRIBUTING.md`](./CONTRIBUTING.md) · [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)
- **License &amp; Attribution:** Original CHAKADOLA source code is licensed under **[Apache License 2.0](./LICENSE)**. Third-party datasets, speech assets, and pre-trained models retain their upstream licenses - see **[`NOTICE.md`](./NOTICE.md)**.

---

<p align="center">
  <strong>CHAKADOLA (ଚକାଡୋଳା)</strong> ·
  <strong>Live Demo:</strong> <a href="https://chakadola.duckdns.org/">https://chakadola.duckdns.org/</a> ·
  <strong>GitHub Repo:</strong> <a href="https://github.com/mridulbansal4/chakadola">https://github.com/mridulbansal4/chakadola</a> ·
  <strong>Demo Video (2 min):</strong> <a href="https://drive.google.com/file/d/1lb0UZK02YeaCFcVkdNvrP-m3Xig6M0Qd/view?usp=sharing">Google Drive</a> ·
  <strong>Card 01 Idea:</strong> <a href="https://canva.link/aund9o1z40kkqpp">Canva</a> ·
  <strong>Card 04 Deck:</strong> <a href="https://canva.link/v5bx519d042w2go">Canva</a>
</p>
