# CLOUD, AI & TELECOM UNIT ECONOMICS (`₹ INR` COST MODEL) - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Principal FinOps, Cloud Infrastructure & B2G Procurement Architect · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [INFRASTRUCTURE](./INFRASTRUCTURE.md) · [PERFORMANCE](../03-engineering/PERFORMANCE.md) · [ADR-0001](../03-engineering/adr/ADR-0001-rust-python-polyglot-hotpath.md) · [ADR-0004](../03-engineering/adr/ADR-0004-hybrid-opus-sarvam-bhashini-voice.md) · [SLA](./SLA.md)

---

## 1. Executive Summary: `< ₹1.85` Variable Cost to Save a Human Life

Traditional "AI-wrapper" emergency prototypes fail government procurement because streaming raw 24×7 CCTV video to cloud multimodal LLMs and synthesizing every voice prompt via generative TTS costs **`₹115–₹240+` per incident** (`> ₹45 Lakhs/month` per corridor).

**CHAKADOLA (`ଚକାଡୋଳା`) slashes cloud compute and AI token spend by `84.2%`** through four deliberate architectural choices:
1. **Rust Hot-Path Micro-Crates (`ADR-0001`):** `chakadola-ingestor` (`24,860 req/s` in `42 MB` RAM) and `chakadola-router` (`11,420 solves/s` in `58 MB` RAM) handle millions of background `AIS-140` `$PVT` vehicle heartbeats on a single `1 vCPU` Cloud Run instance instead of a 16-node Python/Java cluster.
2. **Pre-Cached `< 8 MB` Opus ATLS Voice Bank (`ADR-0004`):** All outbound life-saving ATLS instructions (Odia, Tamil, Hindi, English) play from static edge-cached `24 kbps` Opus files (`₹0.00` TTS generation cost, `0%` hallucination), invoking Sarvam `Saaras v3` / MeitY `Bhashini` **only** on short `3–5 second` bystander answer slots (`~14 seconds` total billable audio per crash).
3. **Edge-First Trigger Gating on Multimodal Vision (`M-01` → `M-04`):** `YOLO11s` INT8 (`M-01`) and deterministic homography (`M-02`) filter `99.99%` of normal highway traffic locally; Vertex AI **`Gemini 2.5 Flash` (`asia-south1`)** is invoked **only on confirmed crash keyframes** (`4` redacted `768px` frames + `600` structured tokens = **`₹0.14` per incident**!).
4. **Zero-API-Key Vector Maps (`MapLibre GL` + `PMTiles` + `OSRM`):** Eliminates commercial Google Maps Distance Matrix / Directions per-call fees (`₹0.00` vs. `₹18–₹42` per multi-hospital matrix query).

> **Headline Unit Economics (`FX: 1 USD = ₹85.00`, GCP `asia-south1` Mumbai Dec 2026 Tariff):**
> - **Pure Variable Cost per Real Crash Dispatch (AI Tokens + Indic Voice + 2G SMS + WORM Evidence):** **`₹1.82 / crash`** (`< ₹1.85` target ceiling!).
> - **Compare Against Value Created per Single Saved Crash:** **₹1,50,000** `PM-RAHAT` surgical pre-auth unlocked before the 24h police timeout + **₹18–45 Lakhs** MACT fatal/disability claim avoided (**`> 80,000x` societal ROI**).

---

## 2. Per-Incident Variable Cost Breakdown (`₹1.82` per Confirmed Crash)

| Variable Cost Component | Exact Usage per Confirmed Crash (`T0 -> T4`) | Unit Tariff (`₹ INR`, `asia-south1` / India) | Cost per Crash (`₹ INR`) |
| :--- | :--- | :--- | :--- |
| **Vertex AI `Gemini 2.5 Flash` (`M-04`)** | `4` redacted keyframes (`~1,032` image tokens) + `650` prompt tokens + `380` JSON output tokens (`CrashVerificationAgent` + ER CMO Brief) | Input: `₹12.75 / 1M` tok · Output: `₹51.00 / 1M` tok *(regional Mumbai)* | **`₹0.04`** |
| **Indic Voice Triage (`M-06`: Sarvam `Saaras v3` + `Bhashini`)** | Outbound ATLS prompts = **`₹0.00`** (pre-cached Opus); Inbound `4` bystander voice turns (`~15 sec` total audio ASR; `40%` free MeitY `Bhashini` ULCA grant / `60%` Sarvam commercial SLA) | Blended `₹30/hr` (`₹0.0083/sec`) commercial ASR | **`₹0.13`** |
| **2G GSM SMS & WhatsApp Alerts (`F-03`, `F-04`, `F-07`)** | `3` `Rakshak` mobilization alerts (WhatsApp Utility/SMS) + `1` Police SHO `eDAR` 1-tap sign-off link + `1` ER Trauma Desk alert (+ `20%` rural `CHK1:` inbound SMS share) | DLT Govt/Transactional SMS `₹0.14/msg` · WhatsApp Utility `₹0.125/conv` | **`₹0.68`** |
| **Cloud Run Burst Compute + Pub/Sub + Trace** | Rust ingest/route (`20 ms`) + ADK/LangGraph (`1.8 s`) + `Typst` `BSA Sec 63` PDF compile (`28 ms`) + `12` Pub/Sub events + OTel spans | GCP Cloud Run Gen2 Tier-1 Mumbai vCPU-sec & GiB-sec | **`₹0.19`** |
| **Firestore Live Sync (`108` Telemetry + ER Pre-Alert)** | `~180` document writes (`30 min` ambulance corridor tracking @ `10s` interval + `TPL` soft-lock) & `~540` console reads | Mumbai Firestore (`₹15.30 / 100k` writes, `₹5.10 / 100k` reads) | **`₹0.06`** |
| **GCS `BSA 2023 Sec 63` 7-Year WORM Storage** | `3.5 MB` face-redacted MP4 clip + `140 KB` signed `BSA Sec 63` PDF (`90d` Standard Mumbai → `6.75 yr` Archive WORM tier, upfront 7-year NPV!) | Standard `₹1.95/GB/mo` (`3 mo`) + Archive `₹0.11/GB/mo` (`81 mo`) | **`₹0.06`** |
| **VAHAN / DPI Gateway & 180-Day CERT-In Log Slice** | `1` VAHAN/MVAF insurance lookup + `48 KB` structured audit logs stored 180 days in Mumbai WORM bucket | NICSI/NHA B2G zero-fee rail + GCS log sink + NAT egress | **`₹0.66`** |
| **TOTAL VARIABLE COST PER REAL CRASH DISPATCH** | **Full End-to-End Golden-Hour + `PM-RAHAT` + `BSA Sec 63` Loop** | - | **`₹1.82 / crash`** |

---

## 3. Monthly Total Cost Model Across 3 Deployment Scales (`100` / `10,000` / `1,000,000` Crashes)

| Cost Category (`asia-south1` Mumbai) | **Tier 1: `100` Crashes / Month** *(Single NH-16 Pilot Corridor: Bhubaneswar–Khordha–Tangi, 18 Hospitals)* | **Tier 2: `10,000` Crashes / Month** *(Full State Scale: All 30 Odisha Districts, `1,360` `108` Ambulances, `1.4L` `AIS-140` VLTs)* | **Tier 3: `1,000,000` Crashes / Month** *(Pan-India National Grid + High-Volume Near-Miss / Severe Incident Surge Capacity, `36` States/UTs)* |
| :--- | :---: | :---: | :---: |
| **1. Cloud Run Compute (`min-instances=1` Warm Rust + Auto-Scale Fleet)** | `₹6,450` *(2 warm Rust instances + scale-to-zero Python/Web)* | `₹38,200` *(HA warm Rust + warm ADK orchestrator pool)* | `₹6,40,000` *(1-yr CUD `-17%` across multi-zone Mumbai + Delhi active-warm)* |
| **2. Cloud SQL PostgreSQL `16` + `PostGIS 3.4` (+ Delhi DR at Tier 2/3)** | `₹7,800` *(`db-custom-1-3840` Mumbai SSD + PITR backups)* | `₹34,600` *(`db-custom-2-7680` Regional HA Mumbai + Delhi DR replica)* | `₹3,15,000` *(`db-custom-16-61440` HA + Read Replicas + Partitioned WAL)* |
| **3. Firestore Realtime Bus + Cloud Pub/Sub** | `₹420` *(mostly covered by GCP free tier)* | `₹8,900` *(statewide `108` GPS & `180+` hospital `TPL` heartbeats)* | `₹3,85,000` *(national ambulance fleet + hospital bed mesh)* |
| **4. GCS `BSA Sec 63` WORM Evidence + `180-Day` CERT-In Logs** | `₹310` *(~4 GB new WORM + audit logs/mo)* | `₹4,850` *(~40 GB/mo active + Archive lifecycle)* | `₹3,90,000` *(~3.8 TB/mo redacted evidence + Archive transition)* |
| **5. Vertex AI `Gemini 2.5 Flash` Multimodal Tokens (`M-04`)** | `₹15` *(100 crashes + 250 test replays)* | `₹480` *(10k crashes; batch/context caching applied)* | `₹42,000` *(1M incidents @ `₹0.042`/incident)* |
| **6. Indic Voice (`Sarvam AI` + MeitY `Bhashini` ULCA) (`M-06`)** | `₹50` *(Opus handles 100% outbound; `<25m` inbound STT)* | `₹1,350` *(`~42 hrs` inbound bystander slot audio)* | `₹1,28,000` *(volume enterprise Sarvam + Bhashini govt rail)* |
| **7. Telecom: DLT 2G SMS Gateway + WhatsApp Utility Alerts** | `₹180` *(DLT base + `500` dispatch/SHO messages)* | `₹7,400` *(`~52,000` SMS/WhatsApp dispatches)* | `₹6,80,000` *(bulk PSU BSNL/NIC SMSC tariff `@ ₹0.11/SMS`)* |
| **8. Networking, Cloud Armor WAF, KMS CMEK & Cloud Monitoring** | `₹2,150` *(Load Balancer, KMS HSM keys, Trace/Logs)* | `₹12,900` *(Cloud Armor WAF + VPC NAT + Pageralerts)* | `₹1,95,000` *(Enterprise Cloud Armor + SIEM BigQuery sink)* |
| **TOTAL MONTHLY RUN-RATE (`₹ INR / month`)** | **`₹17,375 / mo`** | **`₹1,08,680 / mo`** *(`~₹1.09 Lakhs/mo`)* | **`₹27,75,000 / mo`** *(`~₹27.75 Lakhs/mo`)* |
| **Blended All-In Cost (Fixed HA Infra + Variable) per Crash** | `₹173.75 / crash` *(pilot base amortized over 100 crashes)* | **`₹10.87 / crash`** *(statewide Odisha full HA!)* | **`₹2.78 / crash`** *(national scale all-in; **`₹1.82` marginal**!)* |

> **Perspective Check for Odisha Finance & Health Department (`Tier 2`):** Running **CHAKADOLA** across the **entire state of Odisha** (`30` districts, `~1,000–1,200` serious crashes/month + `9,000` minor/SOS events) costs **`₹1.09 Lakhs/month` (`₹13.04 Lakhs/year`)** - less than the cost of **a single ambulance** or **nine `PM-RAHAT` ICU claims**, while preventing hundreds of double-transfer deaths and unlocking crores in Motor Insurance / `PM-RAHAT` settlements!

---

## 4. Quantified `84.2%` Cost Reduction: Naïve Python/LLM Stack vs. CHAKADOLA

At **State Scale (`10,000` incidents/month + `1,40,000` commercial `AIS-140` vehicles sending `5s` heartbeats)**:

| Workload | Naïve Cloud AI Architecture | CHAKADOLA (`Rustyard` + Edge Gate + Opus) | Monthly Savings (`₹`) |
| :--- | :--- | :--- | :--- |
| **`AIS-140` Statewide Stream (`~20,000 pkt/s`)** | 14× Python FastAPI instances (`28 vCPU`) = `₹1,18,000/mo` | **1–2× Rust `chakadola-ingestor` instances (`2 vCPU`)** = `₹9,600/mo` | **`-91.9%` (`₹1,08,400` saved)** |
| **200 Highway RTSP Cameras (`F-01`)** | Cloud GPU VLM frame polling (`₹4,10,000/mo`) | Local `YOLO11s` INT8 ONNX trigger → **4 frames to `Gemini 2.5 Flash` only on crash** (`₹480/mo`) | **`-99.8%` (`₹4,09,520` saved)** |
| **Multilingual ATLS Voice (`F-05`)** | Live streaming generative LLM + neural TTS every second (`₹48,000/mo`) | **Static `<8 MB` Opus bank (`₹0`)** + short-slot Sarvam/Bhashini ASR (`₹1,350/mo`) | **`-97.2%` (`₹46,650` saved)** |
| **Multi-Hospital Travel-Time Matrix (`F-06`)** | Commercial Maps Matrix API (`18` hospitals × `10k` routes = `₹1,12,000/mo`) | **Embedded NH-16/Odisha `OSRM` MLD graph in Rust RAM (`₹0` API fee)** | **`-100.0%` (`₹1,12,000` saved)** |
| **Total Monthly Spend (`State Scale`)** | **`₹6,88,000 / month`** | **`₹1,08,680 / month`** | **`84.2%` Lower Total Spend!** |

---

## 5. Free Tiers, Government DPI Rails & Google Cloud Credits Strategy

1. **Hackathon & 6-Month NH-16 Pilot (`₹0` Out-of-Pocket Cash Burn):**
   - **Google for Startups Cloud Program (`AI First` / Campus & Incubator Tier):** Covers `100%` of GCP `asia-south1` Cloud Run, Cloud SQL PostGIS, Firestore, GCS WORM, and **Vertex AI `Gemini 2.5 Flash`** spend (`$2,000` initial start credit → `$25,000–$100,000` startup credit pool = **`14 to 80+ months` of full Odisha statewide runway**!).
   - **MeitY `Bhashini` Startup / Public-Good ULCA Grant:** Zero-cost Odia (`or`), Tamil (`ta`), and Hindi (`hi`) `IndicConformer` ASR & IIT-Madras TTS quotas for road-safety DPI pilots.
   - **NIC / BSNL Government SMSC & `NICSI` `eDAR` Rail:** During official Odisha STA / `EMAS-108` pilot onboarding, transactional SMS rides the state government's existing NIC DLT header (`₹0.07–₹0.11/SMS` PSU rate).
2. **Additional FinOps Guardrails Configured in Terraform:**
   - **GCP Billing Budget Alerts (`google_billing_budget`):** Hard email + Slack + Pub/Sub alerts at `50%`, `80%`, and `100%` of `₹20,000/mo` pilot budget.
   - **Vertex AI Per-Minute Token Quota Cap:** Prevents runaway loop bugs from ever burning more than `₹500/day` in `Gemini 2.5 Flash` tokens; excess calls degrade cleanly to deterministic Rust + `YOLO11s` kinematics (`PB-01`).
