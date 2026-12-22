# DATA PIPELINE, IN-RAM DPDP REDACTION & STATUTORY RAG ARCHITECTURE - CHAKADOLA (`ଚକାଡୋଳା`)
> Project: **CHAKADOLA** · Owner: Chief AI Scientist & Data Infrastructure Lead · Status: Locked v1.0 · Last updated: 2026-12-18
> Related: [MAP](../../MAP.md) · [PROJECT_BRIEF](../00-overview/PROJECT_BRIEF.md) · [ARCHITECTURE](../03-engineering/ARCHITECTURE.md) · [DATA_MODEL](../03-engineering/DATA_MODEL.md) · [PRIVACY](../06-security-compliance/PRIVACY.md) · [MODELS](./MODELS.md) · [PROMPTS](./PROMPTS.md) · [DATASETS_AND_CLIPS_MANIFEST](./DATASETS_AND_CLIPS_MANIFEST.md)

---

## 1. End-to-End Multimodal & DPI Data Flow

**CHAKADOLA (`ଚକାଡୋଳା`)** operates three tightly coupled data pipelines across roadside edge nodes, Rust sub-millisecond hot-path microservices, and Google Cloud `asia-south1` (Mumbai):
1. **Real-Time Cyber-Physical Telemetry Ingestion (`Minutes 0–2`):** Fuses roadside RTSP CCTV streams (`F-01`), Odisha STA `AIS-140` `$PVT`/`$EPB` commercial vehicle frames (`F-02`), and offline smartphone/beacon `IMU + Acoustic` or `160-byte` GSM 2G SMS triggers (`F-03`) into spatially deduplicated `CrashIncident` records (`E-01`).
2. **Live Clinical & DPI Capacity Synchronization (`Continuous`):** Ingests 8-hour shift `CoERS TPL` heartbeats (`API-07` $\rightarrow$ `E-05`), ABDM UHI `nic2008:86906` `e-RaktKosh` blood bank snapshots (`API-09` $\rightarrow$ `E-06`), and live `108 EMAS` / `VEERA` unit telemetry (`E-07`).
3. **Statutory & Clinical Grounding Store (Compile-Time & Audited RAG):** Grounds operator/CMO/SHO copilot explanations (`F-07`, `F-10`, `F-11`) strictly against authoritative Indian statutory gazettes (`PM-RAHAT` `S.O. 2489(E)`, `Rah-Veer` Apr 2025, `BSA 2023 Sec 63`, `DPDP Act 2023 Sec 7(f)`) and `ATLS 10th Ed` / WHO Basic Emergency Care / `CoERS TPL` criteria.

```mermaid
flowchart LR
    subgraph RawIngress["Edge & Telecom Ingress"]
        RTSP["RTSP Camera / Replay\n(25 FPS H.264)"]
        AIS["Odisha STA AIS-140\n(TCP ASCII / 160B GSM SMS)"]
        MOB["Rakshak PWA / Kavach-Tag\n(IMU+Audio / 2G SMS / BLE)"]
    end

    subgraph EdgePrivacy["Volatile RAM Guard (Zero Raw Disk Write)"]
        RAM_DEC["FFmpeg Ring Buffer\n(10s Rolling RAM-Only)"]
        BLUR["F-14 In-RAM Gaussian Blur\nFaces + Non-Involved Plates\n(DPDP Act 2023 Sec 7(f))"]
    end

    subgraph RustFusion["crates/chakadola-ingestor (<1.8 ms)"]
        NORM["AIS-140 & Geohash-7\nSpatio-Temporal Deduplicator\n(150m × 90s Window)"]
        MERKLE["crates/chakadola-crypto\nRFC 6962 SHA-256 Merkle Leaf\n+ Ed25519 Node Signature (E-12)"]
    end

    subgraph CloudMumbai["GCP asia-south1 (Mumbai Residency)"]
        WORM["GCS WORM Evidence Bucket\n(Redacted MP4/JPEG Only)"]
        PG["Cloud SQL PostgreSQL 16\n+ PostGIS 3.4 + pgvector 0.7"]
        FS["Firestore Live Command State\n& SSE Bus (API-18)"]
        SANJAYA["CoERS Sanjaya & Odisha RATH\nPost-Incident GeoJSON Sink (F-15)"]
    end

    RTSP --> RAM_DEC --> BLUR --> NORM
    AIS --> NORM
    MOB --> NORM
    BLUR -->|"SHA-256 Digest + Redacted Clip"| WORM
    NORM --> MERKLE --> PG
    NORM --> FS
    PG -->|"De-Identified MOI vs Outcome"| SANJAYA
```

---

## 2. Volatile-RAM On-Edge Face & Plate Privacy Redaction (`F-14`, `DPDP Act 2023`)

A major legal and social barrier to deploying AI on fuel-station, dhaba, and NHAI roadside cameras (`R-06`) is citizen surveillance anxiety and **Digital Personal Data Protection (DPDP) Act 2023** liability. CHAKADOLA enforces **Privacy-by-Physics in Volatile DRAM**:

1. **RAM-Only Circular Frame Buffer (`tmpfs` / `numpy` ring buffer):** Raw RTSP H.264 packets decode directly into a locked `10-second` volatile RAM ring buffer (`150` frames at `15 FPS`, `~138 MB` RAM). **Unredacted raw frames are never flushed to SD card, SSD, swap, or cloud storage.**
2. **Dual-Threshold Redaction Pass (`M-01` Classes `12: human_face`, `13: vehicle_license_plate`):**
   - Runs inside the same single-pass `M-01` `YOLO11s-RoadMOI-INT8` forward inference at an intentionally lowered high-recall threshold (`conf >= 0.18`, dilated by `+20%` bounding-box margin to handle motion blur).
   - **Every detected human face (`100%` of bystanders, passengers, and victims)** is immediately overwritten in-place in the NumPy frame buffer using an irreversible `31×31` Gaussian kernel (`sigma = 15.0`) followed by `4×` pixel-block down-up quantization (defeating Wiener deconvolution de-blurring attacks!).
   - **Every uninvolved passerby vehicle license plate** is identically redacted in RAM. *Narrow Statutory Carve-Out:* Only the bounding box of the **kinematically involved collision/hit-and-run vehicle** (`IoU_collision > 0.12` in `M-02`) has its plate crop passed in memory to `M-07` (`PP-OCRv4-ANPR-India`) to populate `offending_vrn_anpr` (`E-02`) for `PM-RAHAT` `MVAF` insurance routing and `eDAR` police investigation under **DPDP Act 2023 Section 7(f)** (*medical emergency involving threat to life*) and **Section 17(1)(c)** (*statutory offence investigation*).
3. **Cryptographic Pre-Storage Hash (`BSA 2023 Section 63`):** Immediately after in-RAM redaction, the `6-second` redacted evidence clip (`MP4`) and `4` keyframes (`JPEG`) are hashed (`SHA-256`) and signed with the edge node's `Ed25519` hardware/container key (`E-12`) *before* upload to the GCS Object-Lock WORM bucket (`asia-south1`), creating an admissible chain of custody without storing bystander PII.
4. **Automated `DPDPEmergencyLog` (`E-13`) & Retention Auto-Purge:**
   - Non-incident RAM buffer frames expire in **`10.0 seconds`**.
   - Verified incident clips without medico-legal/MACT hold auto-purge at **`T + 180 days`** (aligned with CERT-In log retention), while post-stabilization clinical follow-up transitions to standard **ABDM Health Data Management Consent Artefacts**.

---

## 3. `AIS-140` Telemetry Normalization & Multi-Sensor Spatio-Temporal Fusion

### 3.1 Odisha STA `AIS-140` (`MoRTH VLTD`) Stream Normalization (`F-02`, `E-03`)
Commercial trucks, buses, taxis, and `108` ambulances in Odisha transmit `AIS-140` ASCII frames over TCP (`vltd.odishatransport.gov.in`) and `160-byte` GSM SMS fallback. `crates/chakadola-ingestor` normalizes dirty telecom streams in **`<1.8 ms`**:
- **Supported Frame Types:** `$PVT` ( Normal Position-Velocity-Time) and `$EPB` (Emergency Panic / Crash Alert Packet) with `Alert ID 10` (Emergency Button), `Alert ID 19` ( harsh impact / rollover tilt `>45°`), `Alert ID 13` (Harsh Deceleration), and `Alert ID 03` (Main Battery Disconnect post-impact).
- **Coordinate & Clock Sanitization:** Converts `DDMM.MMMM` NMEA hemisphere strings to WGS-84 `EPSG:4326` decimal degrees, rejects `(0.0, 0.0)` null-island GPS unlocks by falling back to `MCC-MNC-LAC-CellID` tower centroid triangulation (`±450 m`), validates CRC-16 checksums, and flags clock skew `>5.0 s` against server NTP (`ntp_synced` in `E-01`).

### 3.2 Multi-Source Spatio-Temporal Incident Deduplication (`150 m × 90 s` Graph Merge)
A single highway collision on NH-16 often generates **4 simultaneous signals within 45 seconds**: (1) fuel-station RTSP camera `API-01`, (2) truck `AIS-140` `$EPB` `API-02`, (3) rider smartphone `M-03` `API-03`, and (4) dhaba `Rakshak` voice call `API-04`.
- Rather than spawning 4 duplicate ambulance dispatches, `chakadola-ingestor` projects events onto **PostGIS / `rstar` (`Geohash-7` `~153m × 153m` + adjacent 8 neighbors)** within a **`90-second` sliding window**:
  - Events matching `(haversine_m <= 150.0 && abs(dt_sec) <= 90)` **merge into the existing `CrashIncident` (`E-01`)**, appending to `trigger_sources[]` and **incrementing the Orthogonal Physical Entropy Score** (`R-05` anti-fraud proof for instant `PM-RAHAT` SHO sign-off!).

---

## 4. Statutory & Clinical Knowledge Grounding (`pgvector` RAG Design)

> **CRITICAL BOUNDARY:** RAG is **NEVER** used to generate bystander first-aid instructions (`F-05` is 100% locked to `AllowedOpusPromptID` in `PROMPTS.md`). RAG is used **exclusively** inside the **CMO / Police SHO / Policy Audit Co-Pilot (`F-07`, `F-10`, `F-11`)** so hospital `PM-RAHAT` nodal officers (`P-03`) and Police SHOs (`P-04`) receive verbatim clause citations (`S.O. 2489(E) Clause 6.8`, `Rah-Veer Clause 7.1`, `CoERS TPL Tier Definitions`) with zero legal hallucination.

### 4.1 Authoritative Corpus Inventory & Licences

| Corpus ID | Authoritative Document | Source & Legal Status | Chunk Count | Primary Consumer |
| :--- | :--- | :--- | :--- | :--- |
| **`DOC-STAT-01`** | **Gazette of India `S.O. 2489(E)` (`PM-RAHAT` Cashless Treatment of Road Accident Victims Scheme, MV Act Sec 162 & 164B)** | MoRTH Official Gazette Notification (Public Domain Statutory Law) | `68` clause chunks | `PMRahatComplianceFSM` (`F-07`, `E-11`) & Hospital `TMS 2.0` Desk (`P-03`) |
| **`DOC-STAT-02`** | **MoRTH `Rah-Veer` (Good Samaritan ₹25,000 Reward) Scheme Guidelines (April 2025) & MV Act Sec 134A** | MoRTH Notification (Public Domain Statutory Guideline) | `42` clause chunks | `Rah-Veer` DM/PFMS Verification (`F-08`, `E-10`) & Police SHO Card (`P-04`) |
| **`DOC-STAT-03`** | **Bharatiya Sakshya Adhiniyam (`BSA`) 2023 Section 63(4)(c) & DPDP Act 2023 Sections 7(f), 17(1)(c)** | Ministry of Law & Justice India Code (Public Domain Statute) | `34` section chunks | Automated `BSA Sec 63` Part A/B PDF Generator (`F-09`) & Privacy Audit (`F-14`) |
| **`DOC-CLIN-01`** | **WHO Basic Emergency Care (`BEC`: Approach to Acutely Ill and Injured, CC BY-NC-SA 3.0 IGO) & CDC Field Triage Guidelines (2022)** | World Health Organization / US CDC Open Guidelines | `115` protocol chunks | CMO MIST Audit Trail (`F-10`) & `M-05` Clinical Justification Citations |
| **`DOC-COERS-01`** | **IIT Madras CoERS Trauma Care Facility Assessment (`TPL` `tpl.coers.in`) Capability Matrix & `eDAR` Field Definitions** | CoERS Public Documentation & MoRTH `eDAR/iRAD` SOP | `54` specification chunks | `M-08` `bypass_reasons[]` Human-Readable Explanations & `F-15` GeoJSON Sink |

### 4.2 Chunking, Embedding, Hybrid Retrieval & Citation Verification
- **Clause-Preserving Structural Chunking:** Statutory documents are **never** split mid-clause by naive fixed character counts. Our parser (`services/agent-orchestrator/rag/chunker.py`) chunks strictly along statutory hierarchy (`Notification -> Section -> Clause (e.g., 6.3, 6.8, 7.9) -> Sub-clause + Proviso`, `180–420` tokens per chunk) preserving immutable metadata `{doc_id, gazette_no, clause_number, effective_date, sha256_source}`.
- **Embedding & Vector Store (`Cloud SQL PostgreSQL 16 + pgvector 0.7.4`):**
  - **Cloud Mode (`asia-south1`):** Vertex AI `text-embedding-005` (`768-dim`, cosine distance `HNSW` index `m=16, ef_construction=64`).
  - **Offline / `docker compose` Judge Parity (`Rule 03`):** Pre-computed `768-dim` vectors (`313` total statutory/protocol chunks `= 1.1 MB` SQL seed file `db/seeds/03_statutory_rag_vectors.sql`) + PostgreSQL `tsvector` `BM25` keyword search (`Reciprocal Rank Fusion k=60`) so exact clause queries like `"Clause 7.9"` or `"S.O. 2489(E)"` resolve in **`<4.5 ms`** with zero external API call!
- **Citation Guardrail:** Every statutory explanation returned to an ER Desk or SHO UI must attach an exact `clause_ref` matching a retrieved chunk's `clause_number` (`verbatim quote check`); ungrounded claims are stripped before render.

---

## 5. Refresh Cadence & SLA Table

| Data Domain | Target Entity | Refresh Mechanism & Cadence | Staleness Fallback (`R-03`, `R-07`) |
| :--- | :--- | :--- | :--- |
| **Roadside RTSP / `AIS-140` / Mobile SOS** | `E-01`, `E-02`, `E-03` | Streaming real-time (`<50 ms` ingest; `10s` RAM ring buffer) | Offline store-and-forward (`IndexedDB` + `160B` 2G SMS + BLE/LoRa) |
| **Hospital `CoERS TPL` Live Readiness** | `E-05` (`HospitalFacilityTPL`) | **Every `8 hours`** (1-tap shift-change heartbeat `API-07`) + **Instant event-driven decrement** on `108` soft-lock (`API-08`) or `CT Down` toggle | Facilities `>8h` stale get progressive confidence decay in `M-08`; `>24h` downgraded to stabilization-only until re-confirmed |
| **`e-RaktKosh` Blood Stock (`O-Neg / PRBC`)** | `E-06` (`BloodStockSnapshot`) | **Every `15 minutes`** background poll via ABDM UHI `nic2008:86906` + real-time query on `P1` hemorrhage alert (`API-09`) | Cached `PostgreSQL` snapshot (`TTL 60 min`) + conservative `-1 unit` safety reserve buffer |
| **`108 EMAS` & `VEERA` Fleet GPS** | `E-07` (`AmbulanceUnit`) | **Every `5 seconds`** (`AIS-140` `$PVT` stream) | Dead-reckoning along assigned `OSRM` corridor polyline for up to `120 s` |
| **Odisha `OSM` Road Graph & Speed Profiles** | `OSRM` MLD `.osrm` | **Weekly** automated Geofabrik `odisha-latest.osm.pbf` rebuild + live incident lane-blockage edge weight penalty | Bundled `odisha-nh16-corridor.osm.pbf` (`18.4 MB`) runs `100%` offline |
| **Statutory Gazettes & Opus ATLS Bank** | `pgvector` + PWA Cache | **Versioned Release-Gated** (on MoRTH Gazette amendment or Clinical Board sign-off) | Cryptographically pinned in `uv.lock` / Workbox Service Worker manifest |

---

## 6. Cryptographic Data Lineage (`RFC 6962` Merkle Tree & `BSA 2023 Sec 63`)

Every transformation across the data pipeline - from raw sensor trigger to `PM-RAHAT` ₹1.5L settlement - is cryptographically chained inside `crates/chakadola-crypto` (`E-12`):

$$\text{Leaf}_k = \text{SHA-256}\Big(\texttt{0x00} \;\|\; \texttt{incident\_id} \;\|\; \texttt{ntp\_timestamp\_ns} \;\|\; \texttt{model\_id\_version} \;\|\; \text{SHA-256}(\texttt{redacted\_payload})\Big)$$

1. **`T0` Sensor Leaf:** Binds `M-01@v1.0` + `M-02` redacted video digest (or `AIS-140` CRC frame hash / `M-03` IMU tensor hash).
2. **`T1` `Rakshak` Triage Leaf:** Binds `LG-ATLS-SLOT-01@v1.5.0` version hash + `E-04` slots + `AllowedOpusPromptID` played.
3. **`T2` `M-08` Routing Decision Leaf:** Binds exact `HospitalFacilityTPL` (`E-05`) and `BloodStockSnapshot` (`E-06`) state hashes observed at decision millisecond - proving mathematically why a hospital was selected or bypassed.
4. **`T3` `108` EMT `Ed25519` Handover Leaf:** Binds `SHA-256(pk_B)` Zero-PII `Rah-Veer` Proof-of-Assistance (`E-10`).
5. **`T4` SHO `eDAR` & CMO `TMS 2.0` Leaf:** Generates the court-admissible **Bharatiya Sakshya Adhiniyam (`BSA`) 2023 Section 63(4)(c) Part A & Part B Electronic Evidence Certificate PDF** via `Typst` (`API-14`) in `<35 ms`.
