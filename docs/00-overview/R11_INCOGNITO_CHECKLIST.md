# CHAKADOLA (`ଚକାଡୋଳା`) — Unstop `#1849206` Drive Manifest & `R-11` Incognito Checklist

> **Competition:** IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (`Unstop #1849206`, Theme 03)
> **Risk Mitigated (`R-11`):** Zero-tolerance guard against locked Google Drive ACLs, missing deliverables, `.env` leaks, `>120.0s` video disqualification, or broken mobile previews for CoERS reviewers.

---

## 1. Unstop `#1849206` Google Drive Folder Manifest (`dist-submission/`)

Create one clean top-level Google Drive folder named **`CHAKADOLA_Unstop_1849206_Theme03`** containing all **8 verified deliverables** generated in `dist-submission/` (plus `CARD_02_DEMO_VIDEO_120S.mp4` once recorded):

| # | Exact File in Google Drive Folder | CoERS Deliverable Role & Hard Specification | Generation / Source Command |
| :---: | :--- | :--- | :--- |
| **1** | **`CARD_01_IDEA_SUBMISSION.pdf`** | **Card 01 — 8-Point Idea Submission Document (A4 PDF):** Exact 8 CoERS headings (`Theme`, `Problem Definition`, `Road Users & Place`, `Proposed Solution`, `Novelty`, `Road Safety Impact`, `Evidence & Honest Limits`, `Feasibility & Post-Pilot Ownership`), byte-for-byte synced with `data/models/stratified_eval.json` (`47.1%` `8/17` 5-fold OOF vision recall, `0/797` unique real negative IMU windows, **Odisha AI Policy-2025 Res. 3227/E&IT** `₹8.40L` excl. GST PoC). | `python scripts/package_unstop_submission.py` |
| **2** | **`CARD_02_DEMO_VIDEO_120S.mp4`** | **Card 02 — Working Prototype Demo Video (`<= 120.0s` MP4):** `1920×1080` H.264 + AAC (`<= 120.000s` via `ffprobe`): `0:00–0:20` `/` problem & novelty hook, `0:20–1:30` pure live `just demo` screen capture (`/simulator?clip=B&run=1`, `/console`, `/vision`, `:3001`, `/er`, `/sho`, `/audit` `bsa63.pdf`), `1:30–2:00` `/benchmarks` Rule 02 + NH-16 close. | Recorded per [`DEMO_120S_LIVE_RUNBOOK.md`](./DEMO_120S_LIVE_RUNBOOK.md) |
| **3** | **`chakadola_repo.zip`** | **Card 03a — Clean Source Repository Archive (`< 35 MB` warn / `< 50 MB` cap):** `git archive HEAD` under `chakadola/` prefix; `0` `.env`/`.agent`/`.21st` files, `0` `node_modules`/`target`/`.venv` directories, `0` raw dataset bloat; boots offline via `docker compose up --build` (**CoERS Rule 03**). | `python scripts/package_unstop_submission.py` |
| **4** | **`README.md`** | **Card 03b — Self-Contained Loose Root `README.md` Alongside ZIP:** Google-Drive-safe copy of repository root `README.md` (with relative `./...` links rewritten to `chakadola/...` archive references) so judges can read architecture, 1-command setup, `NOTICE.md` credits (**Rule 01**), and Section 6 honest failure tables (**Rule 02**) without unzipping first. | `python scripts/package_unstop_submission.py` |
| **5** | **`CARD_04_PITCH_DECK_10_SLIDES.pdf`** | **Card 04 — 10-Slide Novelty-First Pitch Deck (`16:9` PDF):** Slide 01 leads immediately with **Novelty** (four first-in-India breakthroughs), followed by verified 2026 breakdowns, Rust + ADK + LangGraph architecture, `M-08` routing, Rule 02 honesty, `PM-RAHAT` + `BSA Sec 63` + Zero-PII `Rah-Veer`, `5.69 MB` offline PWA (`64` WAVs), CoERS DPI fit, actuarial ROI, and 90-day NH-16 **Odisha AI Policy-2025** pilot (`₹8.40L` excl. GST / `₹9.91L` incl. 18% GST). | `python scripts/package_unstop_submission.py` |
| **6** | **`IDEA_CARD.md`** | **Markdown Mirror of Card 01:** Exact 8 mandatory CoERS headings and Rule 02 benchmark numbers for plain-text review. | `python scripts/package_unstop_submission.py` |
| **7** | **`DEMO_120S_LIVE_RUNBOOK.md` & `R11_INCOGNITO_CHECKLIST.md`** | **Live Capture Cue Sheet & Submission Audit Checklist:** Frame-by-frame `120.0s` operator runbook and cold incognito verification protocol. | Mirrored from `docs/00-overview/` |
| **8** | **`SHA256SUMS.txt`** | **Cryptographic Integrity Manifest:** Exact `SHA-256` hex digests for every file in `dist-submission/` (verified automatically by `just verify-submission`). | `python scripts/package_unstop_submission.py` |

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
- [ ] **Per-File ACL Inheritance:** Click **Share** on each uploaded file individually (`CARD_01_IDEA_SUBMISSION.pdf`, `CARD_02_DEMO_VIDEO_120S.mp4`, `chakadola_repo.zip`, `README.md`, `CARD_04_PITCH_DECK_10_SLIDES.pdf`, `IDEA_CARD.md`, `DEMO_120S_LIVE_RUNBOOK.md`, `R11_INCOGNITO_CHECKLIST.md`, `SHA256SUMS.txt`) and confirm every file inherits **`Anyone with the link` → `Viewer`**.
- [ ] **Drive Video Transcode Ready:** Wait until Google Drive finishes processing `CARD_02_DEMO_VIDEO_120S.mp4` so inline `1080p` streaming plays immediately without *"Video is still being processed"*.

### B. Cold Smartphone Incognito Audit (Logged Out · Wi-Fi OFF · Cellular Data ON)
- [ ] **1. Zero-Auth Folder Load:** Open a fresh **Incognito / Private** tab on a smartphone (verify **0** Google accounts signed in), paste the exact URL being submitted to Unstop `#1849206`, and confirm all items list immediately with zero sign-in prompt or *"Request access"* screen.
- [ ] **2. `CARD_01_IDEA_SUBMISSION.pdf` Mobile Render:** Tap `CARD_01_IDEA_SUBMISSION.pdf` → confirm all 3 pages render crisply with zero text overlap, all 8 mandatory CoERS headings appear in order, `Rs.` / ASCII currency glyphs render cleanly without `?` tofu boxes, and `47.1%` (`8/17`) OOF + `0/797` unique real negative IMU metrics match `README.md` §6.
- [ ] **3. `CARD_02` `<= 120.0s` Inline Playback:** Tap `CARD_02_DEMO_VIDEO_120S.mp4` → confirm inline player duration reads **`<= 02:00`**, voiceover audio is clear on phone speaker, `0:20–1:30` shows live `:3000` + `:3001` repo routes (zero slides), and `1:30–2:00` shows `/benchmarks` Rule 02 table.
- [ ] **4. `CARD_04_PITCH_DECK_10_SLIDES.pdf` Widescreen Check:** Tap `CARD_04_PITCH_DECK_10_SLIDES.pdf` → confirm **10 slides** render at `16:9`, **Slide 01 leads with Novelty**, and Slide 05 + Slide 10 display honest OOF benchmarks and **Odisha AI Policy-2025 (Res. 3227/E&IT)** (`₹8.40L` excl. GST PoC).
- [ ] **5. Loose `README.md` & `chakadola_repo.zip` Integrity:** Preview loose `README.md` in Drive (zero broken `<picture>` or dead `./...` links); on a second laptop Incognito window, download `chakadola_repo.zip` + `SHA256SUMS.txt`, verify SHA-256 match, extract `chakadola_repo.zip`, confirm `.env` is absent, and verify `docker compose config --quiet` exits `0`.
- [ ] **6. Independent Teammate Cross-Check & Unstop `#1849206` Final Lock:** Have a second person on a different phone/carrier open the pasted Unstop URL in Incognito and send back a screenshot of the unlocked Drive view before clicking **Submit** on Unstop `#1849206`.
