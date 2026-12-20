# CHAKADOLA (`ଚକାଡୋଳା`) — 120.0s Live Repository Demo Runbook (`Card 02` · `Rule 03`)

> **Competition:** IIT Madras CoERS Road Safety Hackathon 2027 (`Unstop #1849206`, Theme 03)
> **Hard Gate:** `02:00.0` (`120.0s` ceiling, `7,200` frames @ `1920×1080p60`, H.264 + `48 kHz` AAC). `0:20–1:30` (`70.0s`) MUST be **100% live repository capture** from `just demo` — zero slides, zero Figma, zero mocked metrics.

---

## 1. Pre-Flight Stack & Tab Staging (`T-5 min` Before OBS Record)

1. **Boot clean local stack (`DPI_ADAPTER_MODE=sandbox_local`, zero cloud keys needed):**
   ```powershell
   docker compose up --build -d
   python scripts/wait_for_stack.py
   ```
2. **Pre-open & warm exact workspace tabs (`1920×1080`, `100%` zoom, notifications muted):**
   - **Tab 1 (`/`):** `http://localhost:3000/` — Platform overview, 3D orbital architecture & Odisha 8-authority DPI stage.
   - **Tab 2 (`/simulator`):** `http://localhost:3000/simulator?clip=B` — Ready to trigger `?clip=B&run=1` (`NH-16 Tangi` 2W ejection).
   - **Tab 3 (`/console`):** `http://localhost:3000/console` — Live NH-16 MapLibre mesh + SSE (`API-18`) telemetry.
   - **Tab 4 (`/vision`):** `http://localhost:3000/vision` — `YOLO11n` ONNX + `M-02b` optical flow + `RapidOCR` + `1D-TCN` lab.
   - **Tab 5 (`:3001` PWA):** `http://localhost:3001?fast=1` (`390×844` responsive pane; load once so `5.69 MB` SW + `64` WAVs precache).
   - **Tab 6 (`/er`):** `http://localhost:3000/er` — Hospital ER Trauma Desk (`CoERS TPL` shift heartbeat + 30-min bay/blood soft-lock).
   - **Tab 7 (`/sho`):** `http://localhost:3000/sho` — Police SHO `eDAR ↔ NHA TMS 2.0` (`S.O. 2489(E)`) 1-tap workbench.
   - **Tab 8 (`/audit`):** `http://localhost:3000/audit` — RFC 6962 `SHA-256` Merkle verifier + `bsa63.pdf` download.
   - **Tab 9 (`/benchmarks`):** `http://localhost:3000/benchmarks` — Live `stratified_eval.json` CoERS Rule 02 matrix.

---

## 2. Frame-Accurate `0:00.0 – 2:00.0` (`120.0s`) Cue Sheet

### Segment A · `0:00.0 – 0:20.0` (`20.0s` | Frames `0000–1200`) — Problem & Novelty Hook on `/`

| Timecode (`f@60`) | Live Route & Operator Action | Verified Metrics & Narration Cue |
| :--- | :--- | :--- |
| **`0:00.0 – 0:10.0`** (`f0000–0600`) | **Tab 1 (`/`):** Show hero & Odisha corridor telemetry ribbon on `#FAF9F9` / `#090B10` shell. | State the 3 verified post-crash killers: `36.7` India / `50.7` Odisha severity (`MoRTH 2025`), `1.9%` corridor trauma readiness causing Euclidean `108` double-transfers, `19.3%` (`4,332/22,481`: `3,674` police timeouts + `658` rejections, Lok Sabha `AU3077`) `PM-RAHAT` `₹1.5L` 24h `eDAR` losses, and `Rah-Veer` Clause `7.1` PII fear. |
| **`0:10.0 – 0:20.0`** (`f0600–1200`) | **Tab 1 (`/`):** Pan 3D orbital stage; press `Ctrl+J` / `⌘J` (`1.5s`) to flash Judge Verify modal, then hard-cut at `0:20.0`. | Introduce **`CHAKADOLA` (`ଚକାଡୋଳା`)**: sub-4ms Rust + ADK/LangGraph nervous system uniting `CoERS TPL`, `e-RaktKosh`, `eDAR ↔ PM-RAHAT`, and Zero-PII `Ed25519` `Rah-Veer` — running live from the repo. |

### Segment B · `0:20.0 – 1:30.0` (`70.0s` | Frames `1200–5400`) — Pure Live Repository Capture

| Timecode (`f@60`) | Live Route & Exact Click | Live System Output (`Rule 03` Verifiable) |
| :--- | :--- | :--- |
| **`0:20.0 – 0:32.0`** (`f1200–1920`, `12s`) | **Tab 2 (`/simulator?clip=B&run=1`) → Tab 3 (`/console`):** Execute Clip `B` (`2W ejection`, `API-17`), then switch to `/console`. | Legacy CHC Tangi secondary transfer (`150.5 min`, `P=0.03`) vs. CHAKADOLA **8-min CHC Tangi airway pit-stop → AIIMS Bhubaneswar** (`120.5 min`, `P=0.07`); `/console` streams Rust `AIS-140` `$EPB` ingest (`p99 = 1.89 ms`) & `ATCS` green-corridor lease (`API-15`) over SSE (`API-18`). |
| **`0:32.0 – 0:42.0`** (`f1920–2520`, `10s`) | **Tab 4 (`/vision`):** Run clip self-test & show `1D-TCN` waveform trace. | `YOLO11n` ONNX + `M-02b DashcamCrashNet` optical flow + `RapidOCR` ANPR + **in-RAM `DPDP Sec 7(f)` Gaussian face/plate blur** (`0` `/tmp` spills) + `22.6 KB` INT8 ONNX `1D-TCN` crash gate. |
| **`0:42.0 – 0:56.0`** (`f2520–3360`, `14s`) | **Tab 5 (`:3001?fast=1` Rakshak PWA):** Toggle Odia (`ଓଡ଼ିଆ`), play ATLS prompt, preview 8-field `CHK1` `sms:112`, show `Rah-Veer` QR. | Offline `5.69 MB` PWA precache (`64` WAVs, `4.89 MB` in `or/ta/hi/en`), `0%` LLM free-form first-aid generation (`R-01` catalog lock, `184` red-team prompts), 160B `CHK1` `2G` SMS fallback (`API-03`), and per-incident `Ed25519` QR (`API-12`/`API-13` domain-separated `CHK-RAHVEER-CLAIM-v1|`, `0` PII bytes in `eDAR`). |
| **`0:56.0 – 1:08.0`** (`f3360–4080`, `12s`) | **Tab 6 (`/er`):** Inspect 30-min Trauma-Bay + `O-Neg` soft-lock (`API-08`); click **`CT Down`** shift heartbeat (`API-07`). | Live `<4 ms` (`~4–8 µs` release) `M-08` Rust solver dynamically diverts `108` unit to capable Level-1 trauma bay and appends a SHA-audited `HOSPITAL_DIVERSION_LOGGED` Merkle leaf. |
| **`1:08.0 – 1:19.0`** (`f4080–4740`, `11s`) | **Tab 7 (`/sho`):** Inspect `S.O. 2489(E)` Clauses `6.3–7.9` clock & `MVAF` bucket (`API-10`); click 1-tap **`Approve eDAR`** (`API-11`). | Mints `eDAR Victim ID` and flips `PM-RAHAT` `₹1,50,000` cashless surgical status to `POLICE_VERIFIED_ACTIVE` in `~3 min` instead of expiring at the 24h police timeout cliff. |
| **`1:19.0 – 1:30.0`** (`f4740–5400`, `11s`) | **Tab 8 (`/audit`):** Show `T0 → T4` Merkle chain (`API-14`), click `Simulate 1-bit tamper` → `Restore`, open **`bsa63.pdf`**. | Browser Web Crypto verifies `RFC 6962` `SHA-256` root + `Ed25519` signatures; `/api/v1/incidents/{id}/bsa63.pdf` renders the zero-dependency **`<1 ms` (`114 µs`) Rust PDF 1.4** **BSA 2023 Sec 63(4)(c)** Part A & B court certificate. |

### Segment C · `1:30.0 – 2:00.0` (`30.0s` | Frames `5400–7200`) — CoERS Rule 02 `/benchmarks` & Odisha NH-16 Close

| Timecode (`f@60`) | Live Route & Visual Focus | Honest Failure Disclosure & Day-1 Pilot Close |
| :--- | :--- | :--- |
| **`1:30.0 – 1:46.0`** (`f5400–6360`, `16s`) | **Tab 9 (`/benchmarks`):** Scroll live `stratified_eval.json` & `crash_imu_tcn.metrics.json` tables. | **Rule 02 Honesty:** Across `58` real `Australian_Roads_Dashcam_Driving` (`CC BY-NC 4.0`) clips under strict **5-fold OOF CV**, `M-02b` vision recall is **`47.1%` (`8/17` detected; `9/17 = 52.9%` subtle crashes missed)**, `DAY` `50.0%` recall / `25.0%` FPR (`5/20`), `NIGHT_GLARE` `33.3%` / `0.0%` FPR, `MONSOON_RAIN` `50.0%` / `0.0%` FPR, `DENSE_FOG = N/A` (`0` clips), `9887.2 ms` p50 4-thread CPU video decode+flow (`5.56 ms` ONNX head). Meanwhile, `22.6 KB` `1D-TCN` achieves **`0/797` (`0.0%`) unique real negative FPR** (`0/47` `STRIDE` potholes + `0/597` normal drives + `0/153` `warstad11`; real crash IMU recall unmeasured) — proving why multi-sensor quorum (`R-04`/`R-05`) is essential. |
| **`1:46.0 – 2:00.0`** (`f6360–7200`, `14s`) | **Tab 1 (`/`):** Show Odisha 8-Authority Ecosystem & Launch Banner Footer; stop recording at `02:00.0`. | **90-Day Odisha NH-16 Pilot (`96 km` seeded / `120 km` Balugaon–Khordha–AIIMS BBSR–SCB Cuttack):** Plugs natively into `EMAS-108`, `STA Rakshaks`, and `CoERS TPL/eDAR/VEERA/Sanjaya/RATH` at `₹18,000/km/yr` — Day-1 procurable under **Odisha AI Policy-2025 (Res. 3227/E&IT dated 18.06.2025; Operational Guidelines 30.03.2026)** via a **`₹8.40L` excl. GST (`₹9.91L` incl. 18% GST, within `₹10L` DFPR ceiling) PoC → `₹50L` Scale (`100%` startup IP retained)**. |

---

## 3. Post-Capture `ffprobe` Verification Gate

```powershell
ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 dist-submission/CARD_02_DEMO_VIDEO_120S.mp4
# PASS criterion: numeric output <= 120.000, resolution 1920x1080, non-silent AAC audio, 0 slides between 00:20 and 01:30.
```
