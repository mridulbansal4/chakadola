# CHAKADOLA (`ଚକାଡୋଳା`) - Unstop `#1849206` Drive Manifest & `R-11` Incognito Checklist

> **Competition:** IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (`Unstop #1849206`, Theme 03)
> **Risk Mitigated (`R-11`):** Zero-tolerance guard against locked Google Drive ACLs, missing deliverables, `.env` leaks, `>120.0s` video disqualification, or broken mobile previews for CoERS reviewers.

---

## 1. Unstop `#1849206` Google Drive Folder Manifest (`dist-submission/`)

Create one clean top-level Google Drive folder named **`CHAKADOLA_Unstop_1849206_Theme03`** containing all verified deliverables packaged in `dist-submission/` (plus `CARD_03_DEMO_VIDEO_120S.mp4` once recorded):

| # | Exact File in Google Drive Folder | CoERS Card & Hard Specification | Generation / Source Command |
| :---: | :--- | :--- | :--- |
| **1** | **`01_Idea_Submission_Card01.pdf`** | **Card 01 - 8-Point Idea Submission Document (9-Page A4 PDF, `<= 50 MB`, Required):** Covers all 8 mandatory Card 01 points (`1. Theme`, `2. Problem Definition` [with 3-sentence executive summary], `3. Road Users & Place`, `4. Proposed Solution`, `5. Novelty`, `6. Road Safety Impact`, `7. Evidence & Honest Limits`, `8. Feasibility & Post-Pilot Ownership`), byte-for-byte synced with `data/models/stratified_eval.json` (`47.1%` `8/17` 5-fold OOF vision recall, `0/797` unique real negative IMU windows, `186/186` red-team pass, **Odisha AI Policy-2025 Res. 3227/E&IT** `₹8.40L` excl. GST PoC). | `just package-submission` (from `submission/01_Idea_Submission_Card01.pdf`) |
| **2** | **`chakadola_repo.zip`** | **Card 02a - Clean Software PoC Repository Archive (`< 40 MB` warn / `< 50 MB` cap, 20% weight):** Clean repository archive under `chakadola/` prefix including `README.md` (`§1–§8` in exact Card 02 order), source code, Docker config, sample data, and trained ONNX models; `0` `.env`/`.agent`/`research_notes` files, `0` `node_modules`/`target`/`.venv` directories; boots offline via `docker compose up --build -d` (**CoERS Rule 03**). | `just package-submission` |
| **3** | **`README.md`** | **Card 02b - Self-Contained Loose Root `README.md` Alongside ZIP:** Google-Drive-safe copy of repository root `README.md` (with all Markdown & HTML relative `./...` paths rewritten to live GitHub / `chakadola_repo.zip` references) so evaluators can read all 8 Card 02 sections without unzipping first. | `just package-submission` |
| **4** | **`CARD_03_DEMO_VIDEO_120S.mp4`** | **Card 03 - Working Product Demo Video (`<= 120.0s` MP4, 10% weight):** `1920×1080` H.264 + AAC (`<= 120.000s` via `ffprobe`): `0:00–0:20` real-road problem hook, `0:20–1:30` (`70s`) pure live working software capture (zero slides), `1:30–2:00` (`30s`) safety impact, `/benchmarks` Rule 02 disclosure & next steps. | Recorded per [`DEMO_120S_LIVE_RUNBOOK.md`](./DEMO_120S_LIVE_RUNBOOK.md) |
| **5** | **`04_Pitch_Deck_Card04_10slides.pdf` & `.pptx`** | **Card 04 - 10-Slide Novelty-First Pitch Deck (`16:9` PDF & PPTX, `<= 50 MB`):** Slide 01 leads immediately with **Novelty**, covering all 8 Card 04 topics (`1. Novelty`, `2. The Solution`, `3. Current Stage [Working PoC]`, `4. Road Safety Impact`, `5. Feasibility & Adoption`, `6. Scalability`, `7. Team`, `8. Roadmap & Support Needed`). | `just package-submission` (from `submission/04_Pitch_Deck_Card04_10slides.*`) |
| **6** | **`IDEA_CARD.md`** | **Markdown Mirror of Card 01:** Exact 8 mandatory CoERS headings and Rule 02 benchmark numbers for plain-text review. | `just package-submission` |
| **7** | **`DEMO_120S_LIVE_RUNBOOK.md` & `R11_INCOGNITO_CHECKLIST.md`** | **Live Capture Cue Sheet & Submission Audit Checklist:** Frame-by-frame `120.0s` operator runbook and cold incognito verification protocol. | Mirrored from `docs/00-overview/` |
| **8** | **`SHA256SUMS.txt`** | **Cryptographic Integrity Manifest:** Exact `SHA-256` hex digests for every file in `dist-submission/` (verified automatically by `just verify-submission`). | `just package-submission` |

### Final Packaging & Verification Commands

```powershell
just package-submission
just verify-submission
```

---

## 2. `R-11` Logged-Out Smartphone Incognito Verification Checklist

> **Why Smartphone Cellular Incognito?** Desktop browsers often retain cached Google Workspace / institutional sessions or local LAN state. Testing on a **physical smartphone in an Incognito/Private tab with Wi-Fi turned OFF (4G/5G cellular only)** replicates an external CoERS reviewer opening the Unstop link cold.

### A. Google Drive Sharing & ACL Lock (`T-30 min` Before Submit)
- [ ] **Parent Folder ACL:** Right-click `CHAKADOLA_Unstop_1849206_Theme03` → **Share** → General access set strictly to **`Anyone with the link` → `Viewer`** (NEVER `Restricted` and NEVER `Indian Institute of Technology` / org-domain locked).
- [ ] **Per-File ACL Inheritance:** Click **Share** on each uploaded file individually (`01_Idea_Submission_Card01.pdf`, `chakadola_repo.zip`, `README.md`, `CARD_03_DEMO_VIDEO_120S.mp4`, `04_Pitch_Deck_Card04_10slides.pdf`, `04_Pitch_Deck_Card04_10slides.pptx`, `IDEA_CARD.md`, `DEMO_120S_LIVE_RUNBOOK.md`, `R11_INCOGNITO_CHECKLIST.md`, `SHA256SUMS.txt`) and confirm every file inherits **`Anyone with the link` → `Viewer`**.
- [ ] **Drive Video Transcode Ready:** Wait until Google Drive finishes processing `CARD_03_DEMO_VIDEO_120S.mp4` so inline `1080p` streaming plays immediately without *"Video is still being processed"*.

### B. Cold Smartphone Incognito Audit (Logged Out · Wi-Fi OFF · Cellular Data ON)
- [ ] **1. Zero-Auth Folder Load:** Open a fresh **Incognito / Private** tab on a smartphone (verify **0** Google accounts signed in), paste the exact URL being submitted to Unstop `#1849206`, and confirm all items list immediately with zero sign-in prompt or *"Request access"* screen.
- [ ] **2. `01_Idea_Submission_Card01.pdf` Mobile Render:** Tap `01_Idea_Submission_Card01.pdf` → confirm all **9 pages** render crisply with zero text overlap, all 8 mandatory Card 01 sections appear in order (`1..8` + Team Appendix), ports match `docker-compose.yml` (`:3000/:3001/:8080/:8081/:8082/:8083/:5432`), and `47.1%` (`8/17`) OOF + `0/797` unique real negative IMU + `186/186` red-team metrics match `README.md` §6.
- [ ] **3. `CARD_03_DEMO_VIDEO_120S.mp4` `<= 120.0s` Inline Playback:** Tap `CARD_03_DEMO_VIDEO_120S.mp4` → confirm inline player duration reads **`<= 02:00`**, voiceover audio is clear on phone speaker, `0:20–1:30` shows live `:3000` + `:3001` repo routes (zero slides), and `1:30–2:00` shows `/benchmarks` Rule 02 table & NH-16 impact.
- [ ] **4. `04_Pitch_Deck_Card04_10slides.pdf` Widescreen Check:** Tap `04_Pitch_Deck_Card04_10slides.pdf` → confirm **10 slides** render at `16:9` (`<= 50 MB`), **Slide 01 leads with Novelty**, all 8 Card 04 topics (`Novelty`, `Solution`, `Current Stage`, `Impact`, `Feasibility`, `Scalability`, `Team`, `Roadmap & Support Needed`) are covered, and Slide 06 reports `5.56 ms` ONNX head / `9.89 s` (`9,887.2 ms`) 4-thread CPU E2E latency.
- [ ] **5. Loose `README.md` & `chakadola_repo.zip` Integrity:** Preview loose `README.md` in Drive (zero broken `<picture>`, HTML `src="./"`, or dead `./...` links); on a second laptop Incognito window, download `chakadola_repo.zip` + `SHA256SUMS.txt`, verify SHA-256 match, extract `chakadola_repo.zip`, confirm `.env` is absent, and verify `docker compose config --quiet` exits `0`.
- [ ] **6. Independent Teammate Cross-Check & Unstop `#1849206` Final Lock:** Have a second person on a different phone/carrier open the pasted Unstop URL in Incognito and send back a screenshot of the unlocked Drive view before clicking **Submit** on Unstop `#1849206`.
