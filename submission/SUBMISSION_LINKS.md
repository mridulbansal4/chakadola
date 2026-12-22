# CHAKADOLA (ଚକାଡୋଳା) - Final Submission Links & Official Guidelines Checklist

**Competition:** IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop `#1849206`)
**Theme:** Theme 03 - Emergency Care that Saves Crash Victims *(Software-Track PoC)*
**Team:** Team Chanakya - Pune Institute of Computer Technology (PICT), Pune (`₹20.6L+` across 6 national wins)

---

## Verified Public Links (Confirm Every Link in Incognito Before Submitting!)

| Card | Official Guideline Title & Format | Link & Repo File |
| :--- | :--- | :--- |
| **Card 01** | **Idea Submission (9-Page A4 PDF, `2.75 MB`, Required - All 8 Points)** | https://canva.link/aund9o1z40kkqpp · [`01_Idea_Submission_Card01.pdf`](./01_Idea_Submission_Card01.pdf) |
| **Card 02** | **Proof of Concept (Software PoC Repository + 8-Section `README.md`, 20% weight)** | https://github.com/mridulbansal4/chakadola · `dist-submission/chakadola_repo.zip` + `README.md` |
| **Card 03** | **Demo Video (Google Drive, ≤ 2 min `20s–70s–30s` live product, 10% weight)** | https://drive.google.com/file/d/1lb0UZK02YeaCFcVkdNvrP-m3Xig6M0Qd/view?usp=sharing *(live `117.8s` `1080p60` recording per [`DEMO_120S_LIVE_RUNBOOK.md`](../docs/00-overview/DEMO_120S_LIVE_RUNBOOK.md))* |
| **Card 04** | **Pitch Deck (10 Slides, ≤ 50 MB, Novelty First - All 8 Topics)** | https://canva.link/v5bx519d042w2go · [`PDF (11.72 MB)`](./04_Pitch_Deck_Card04_10slides.pdf) · [`PPTX (5.51 MB)`](./04_Pitch_Deck_Card04_10slides.pptx) |
| **Live App** | **Deployed Web Application** | https://chakadola.duckdns.org/ |

---

## Metric & Guideline Parity Verified Byte-for-Byte Across All Deliverables

- **Official 100% Marking Criteria Coverage:** Road safety impact (`25%`), Proof of concept (`20%`), Novelty & innovation (`10%`), Solution & technical soundness (`10%`), Problem understanding & evidence (`10%`), Feasibility & pilot readiness (`10%`), Demo video (`10%`), Scalability & cost (`5%`).
- **Service Ports (`docker-compose.yml` Parity):** Web Console `:3000` · Offline Rakshak PWA `:3001` · Python Orchestrator `:8080` · Rust Ingestor `:8081` + TCP `:9140` · Rust Router+Crypto `:8082` · Python Vision ONNX `:8083` · PostGIS `:5432` (`DPI_ADAPTER_MODE=sandbox_local`, zero API keys required).
- **Rule 02 Honest Benchmarks (`stratified_eval.json` & `crash_imu_tcn.metrics.json`):** `58` real `Australian_Roads_Dashcam_Driving` (`CC BY-NC 4.0`) clips via `YOLO11n` ONNX + `M-02b DashcamCrashNet` strict 5-fold OOF (`47.1%` `8/17` recall, `12.2%` `5/41` FPR, `5.56 ms` ONNX head / `9.89 s` [`9,887.2 ms`] 4-thread CPU clip E2E) + `0/797` (`0.0%`) unique real negative IMU windows across `STRIDE` (`0/47` potholes, `0/597` normal) & `warstad11/pothole` (`0/153`).
- **Red-Team Gate (`redteam_latest.json`):** **`186/186` cases** (`130` clinical, `25` `PM-RAHAT`, `31` `Rah-Veer` PII; `0` hallucinations, `0` PII leaks, `100%` clause accuracy) + `114 µs` zero-dependency in-process Rust PDF 1.4 `BSA 2023 Sec 63`.
- **Odisha AI Policy-2025 & 3-Year Financials (`FINANCIALS.md`):** `Res. 3227/E&IT` (`18 Jun 2025`; Operational Guidelines `30 Mar 2026`) · **`₹8.40L` excl. GST (`₹9.91L` incl. 18% GST ≤ `₹10L` Clause 8.3 ceiling; 100% vendor IP per Clause 7.3.4)** · 3-yr trajectory: Y1 `₹6.08 Cr` (`+₹1.02 Cr` EBITDA) → Y2 `₹23.73 Cr` (`+₹9.00 Cr` EBITDA) → Y3 `₹58.07 Cr` (`+₹27.10 Cr` EBITDA), bridged by `₹1.40–2.18 Cr` non-dilutive grants.
- **Web & PWA:** **`Next.js 15.5.31`**, **`5.69 MB`** offline PWA precache (`4.89 MB` 64-WAV bank), **`47` public OpenAPI 3.1 paths** (`18/18` canonical `API-01..API-18`).
- **Final Checklist (`Guidelines Page 5`):**
  - [x] Idea submission (`01_Idea_Submission_Card01.pdf`) covers all 8 points in Card 01 (incl. 3-sentence Problem Definition).
  - [x] PoC (`chakadola_repo.zip`) holds all software files, configs, sample data, and trained ONNX models, and `README.md` covers all 8 sections (`§1–§8`) in exact sequential order.
  - [x] Pitch deck (`04_Pitch_Deck_Card04_10slides.pdf` & `.pptx`) is `<= 50 MB`, 10 slides, starts with **Novelty** on Slide 1, and covers all 8 topics (incl. **Team** & **Roadmap + Support Needed**).
  - [x] `README.md` (§7) and live Web Console (`⌘J` Judge Verify & Footer) link directly to Card 01, Card 02, Card 03 Demo Video, and Card 04 Pitch Deck.
