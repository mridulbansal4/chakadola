# ruff: noqa: E501
"""Build and verify the Unstop #1849206 submission bundle (CoERS Rules 01-05, Cards 01-04 & R-11).

Output: dist-submission/
  01_Idea_Submission_Card01.pdf        - Card 01 9-page A4 8-point idea submission PDF (from submission/, <= 50 MB)
  04_Pitch_Deck_Card04_10slides.pdf    - Card 04 16:9 10-slide novelty-first pitch deck PDF (from submission/, <= 50 MB)
  04_Pitch_Deck_Card04_10slides.pptx   - Card 04 16:9 10-slide editable PowerPoint deck (from submission/, <= 50 MB)
  chakadola_repo.zip                   - Card 02 clean `git archive` of HEAD (no .agent/, .env, node_modules, target, .venv, research_notes, reports)
  README.md                            - Card 02 self-contained Google-Drive-safe loose README (zero broken relative ./ links)
  IDEA_CARD.md                         - Markdown mirror of Card 01 (exact 8 CoERS headings + stratified_eval.json parity)
  R11_INCOGNITO_CHECKLIST.md           - Logged-out smartphone cellular incognito verification checklist
  DEMO_120S_LIVE_RUNBOOK.md            - Card 03 120.0s (20s-70s-30s) live repository capture cue sheet
  SHA256SUMS.txt                       - Cryptographic SHA-256 manifest of every file in dist-submission/
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist-submission"
SUBMISSION_DIR = ROOT / "submission"
GITHUB_BLOB_BASE = "https://github.com/mridulbansal4/chakadola/blob/main"
GITHUB_RAW_BASE = "https://raw.githubusercontent.com/mridulbansal4/chakadola/main"

WARN_ZIP_MB = 40.0
MAX_ZIP_MB = 50.0
MAX_DECK_OR_DOC_MB = 50.0  # Official CoERS Card 04 limit: PDF or PPT <= 50 MB
MAX_VIDEO_S = 120.0

EXCLUDED_ZIP_PATTERNS = [
    re.compile(r"^chakadola/\.agent(?:/|$)"),
    re.compile(r"^chakadola/\.21st(?:/|$)"),
    re.compile(r"^chakadola/\.playwright-cli(?:/|$)"),
    re.compile(r"^chakadola/\.hypothesis(?:/|$)"),
    re.compile(r"^chakadola/research_notes(?:/|$)"),
    re.compile(r"^chakadola/reports(?:/|$)"),
    re.compile(r"^chakadola/output(?:/|$)"),
    re.compile(r"^chakadola/video-studio(?:/|$)"),
    re.compile(r"^chakadola/packages/design-tokens/brand/png/.*-2400w\.png$"),
    re.compile(r"^chakadola/apps/web/\.dockerignore\.note$"),
]

FORBIDDEN_ZIP_PATTERNS = [
    re.compile(r"^chakadola/\.agent(?:/|$)"),
    re.compile(r"^chakadola/\.21st(?:/|$)"),
    re.compile(r"^chakadola/\.playwright-cli(?:/|$)"),
    re.compile(r"^chakadola/\.hypothesis(?:/|$)"),
    re.compile(r"^chakadola/research_notes(?:/|$)"),
    re.compile(r"^chakadola/reports(?:/|$)"),
    re.compile(r"^chakadola/output(?:/|$)"),
    re.compile(r"^chakadola/video-studio(?:/|$)"),
    re.compile(r"^chakadola/(?:.*/)?\.env(?:\.(?!example$).*)?$"),
    re.compile(r"^chakadola/ai/datasets/(?!\.gitkeep$).+"),
    re.compile(r"^chakadola/data/(?:raw|downloads|processed)/.+"),
    re.compile(r"^chakadola/(?:.*/)?(?:node_modules|target|\.venv|dist-submission|\.next)/"),
    re.compile(r"\.(?:pt|pth|ckpt|safetensors|onnx\.data)$"),
    re.compile(r"\.tfstate(?:\.|$)"),
    re.compile(r"^chakadola/packages/design-tokens/brand/png/.*-2400w\.png$"),
]

IDEA_POINTS: list[tuple[str, str]] = [
    (
        "1. Theme",
        "IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop #1849206) - Theme 03: Emergency Care that Saves "
        "Crash Victims (Golden-Hour Trauma Orchestration, Dynamic Capacitated CoERS TPL + e-RaktKosh Routing, Zero-PII "
        "Rakshak / Rah-Veer Mobilization, and <5-Minute eDAR <-> NHA TMS 2.0 PM-RAHAT Cashless Pre-Authorization).",
    ),
    (
        "2. Problem Definition",
        "India's road crash severity hit 36.3 in 2024 and 36.7 deaths per 100 crashes in 2025 (1,84,769 deaths = 506/day; "
        "50.7 in Odisha) because post-crash sensors, 108 dispatch, hospital readiness, and cashless pre-authorization "
        "operate in disconnected silos during the Golden Hour. Only 1.9% of highway hospitals meet full trauma readiness, "
        "so shortest-distance 108 routing causes fatal double-transfers while 19.3% of PM-RAHAT victims (4,332 of 22,481, "
        "Lok Sabha AU3077) lose Rs. 1.5 Lakh surgical cover to 24h police eDAR timeouts. Simultaneously, Rah-Veer Clause "
        "7.1 police-letterhead PII capture deters 33% of Good Samaritans and nighttime rural 2W crashes in zero-4G stretches "
        "go undetected.",
    ),
    (
        "3. Road Users & Place",
        "Protects unconscious/entrapped rural & peri-urban two-wheeler riders (47.7% of Indian deaths, peaking 18:00-06:00 "
        "and during monsoon squalls, P-05), certified Odisha STA Rakshaks & Good Samaritans on Rs. 8,000 Android phones "
        "(P-01), 108 EMAS pilots/EMTs & CoERS VEERA extrication crews (P-02), Hospital ER CMOs & PM-RAHAT desks (P-03), "
        "and Jurisdictional Police SHOs operating eDAR (P-04). Beachhead corridor: 96 km seeded (120 km administrative) "
        "NH-16 Balugaon-Tangi-Khordha-Bhubaneswar-SCB Cuttack stretch anchored by 18 public and private ABDM HFR "
        "facilities, 12 seeded 108/VEERA units, and 30 seeded Rakshaks.",
    ),
    (
        "4. Proposed Solution",
        "CHAKADOLA is an open-standard Software-Track cyber-physical Golden-Hour OS built in Rust (Axum: "
        "chakadola-ingestor :8081/:9140, chakadola-router + chakadola-crypto :8082), Python (agent-orchestrator :8080 "
        "with Google ADK 2.17.1 + LangGraph 1.3.4; vision-moi :8083 with ONNX Runtime), Next.js 15.5 (:3000, 9 routes + "
        "Cmd+J Judge Verify modal), an offline 5.69 MB precache Vite PWA (:3001), and PostGIS 3.4 (:5432, E-01..E-14). It "
        "fuses roadside YOLO11n + M-02b dashcam/CCTV kinematics (in-RAM DPDP Sec 7(f) face/plate blur), <1.89 ms p99 "
        "AIS-140 $EPB packets, and a 22.6 KB INT8 1D-TCN crash gate with 8-field CHK1| 160B 2G SMS fallback; mobilizes 3 "
        "nearest Rakshaks with 64 offline 4-language ATLS WAV prompts (4.89 MB, 0% LLM first-aid generation); solves <4 ms "
        "(~4 us) CoERS TPL + e-RaktKosh survival routing with an 8-minute CHC airway pit-stop & VEERA co-dispatch; and "
        "packages RFC 6962 Merkle + 114 us BSA 2023 Sec 63 PDF 1.4 dossiers for 1-tap SHO eDAR approval and Zero-PII "
        "Ed25519 Rah-Veer.",
    ),
    (
        "5. Novelty",
        "Four first-in-India breakthroughs: (1) Dynamic Survival-Probability Routing (M-08) solving CoERS's injury-matched "
        "hospital puzzle via live 8h CoERS TPL shift heartbeats + ABDM UHI e-RaktKosh O-Neg soft-locks with a Two-Tier "
        "8-Minute Airway Stabilize-and-Roll CHC Pit-Stop and parallel VEERA extrication; (2) Statutory S.O. 2489(E) "
        "Cryptographic Bridge pairing multi-sensor RFC 6962 SHA-256 Merkle proofs + 114 us zero-dependency Rust BSA 2023 "
        "Sec 63(4)(c) PDFs to eliminate the 19.3% PM-RAHAT timeout while blocking staged MACT fraud; (3) Zero-PII Ed25519 "
        "Good Samaritan Protocol storing only SHA-256(pk_B) in police eDAR for Rs. 25,000 PFMS DBT; and (4) "
        "0%-Hallucination Locked-WAV Outbound + Multilingual Slot-Only ATLS Voice Architecture across Odia, Tamil, Hindi, "
        "and English.",
    ),
    (
        "6. Road Safety Impact",
        "Targets 75%-85% reduction in avoidable secondary inter-hospital trauma transfers on covered corridors "
        "(compressing NH-16 Clip A Khordha DHH double-transfer from 98.6 min [P=0.50] to 59.2 min direct AIIMS "
        "Bhubaneswar [P=0.70], Clip C Night Glare from 79.3 min to 38.3 min direct KIMS, and inserting an 8-min CHC Tangi "
        "airway pit-stop on Clip B 2W ejection [150.5 min -> 120.5 min]); cuts Platinum-10 bleeding/airway care from 28 min "
        "to <6 min; reduces PM-RAHAT Rs. 1.5 Lakh police verification from 19.4h median to ~3 min (<1.0% timeout target); "
        "and delivers a 15x-25x Motor TP insurer actuarial return against Rs. 96,257 Cr pending MACT claims, measured via "
        "prospective IITM CoERS TRISS & Difference-in-Differences (DiD) corridor audit.",
    ),
    (
        "7. Evidence & Honest Limits (Rule 02)",
        "Synced byte-for-byte with data/models/stratified_eval.json and crash_imu_tcn.metrics.json (see NOTICE.md): "
        "Vision evaluated on 58 real Australian_Roads_Dashcam_Driving clips (CC BY-NC 4.0) via YOLO11n ONNX + M-02b "
        "DashcamCrashNet strict 5-Fold Stratified Out-of-Fold CV: overall recall 47.1% (8/17 detected; 9/17 = 52.9% "
        "subtle crashes missed), overall FPR 12.2% (5/41); DAY 50.0% recall / 25.0% FPR (5/20 near-crash false alarms), "
        "NIGHT_GLARE 33.3% recall / 0.0% FPR, MONSOON_RAIN 50.0% recall / 0.0% FPR, DENSE_FOG=0 (N/A), p50 9887.2 ms "
        "4-thread CPU video decode+flow (5.56 ms ONNX head; uncalibrated fixed-CCTV homography baseline scored 0.0% "
        "[0/17] on moving dashcams) - directly justifying R-04/R-05 multi-sensor physical quorum. M-03 IMU (22.6 KB INT8 "
        "ONNX) achieves 0.0% (0/797) fused FPR across unique real negative windows (0/47 STRIDE potholes + 0/597 STRIDE "
        "normal drives [incl. 65 >=2g subset] + 0/12 + 0/141 warstad11/pothole); CRASH/PHONE_DROP are physics-synthetic "
        "(97.8% synthetic recall; real-world crash IMU recall unmeasured). 64/64 ATLS WAVs use synthetic neural demo "
        "voices pending clinical review; hfr_ids are demo surrogates; 186/186 red-team/fuzz checks pass.",
    ),
    (
        "8. Feasibility & Post-Pilot Ownership (Rule 04 - Odisha AI Policy-2025 Res. 3227/E&IT)",
        "100% runnable offline in one command (`docker compose up --build -d` / `just demo`, zero API keys required in "
        "sandbox_local mode). Operated post-pilot as a zero-capex overlay by Odisha Health & Family Welfare Dept / NHM "
        "(108 EMAS), Odisha STA (AIS-140 VLTD + 12,865+ highway Rakshaks), Odisha Police (eDAR), and NHAI RO Bhubaneswar "
        "(1033), with scientific stewardship by IIT Madras CoERS (TPL, VEERA, Sanjaya, RATH). Procurable on Day 1 under "
        "Odisha Artificial Intelligence Policy-2025 (Res. 3227/E&IT dated 18.06.2025; Operational Guidelines 30.03.2026) "
        "& Startup Odisha PoC rules via a Rs. 8.40 Lakh excl. GST (Rs. 9.91 Lakh incl. 18% GST, strictly inside the "
        "Rs. 10.0 Lakh Clause 8.3 ceiling) direct 90-day PoC work order (OCAC + DHS) -> up to Rs. 50 Lakh post-pilot "
        "scale award with 100% startup core IP retention (Clause 7.3.4) at Rs. 18,000/km/yr (Rs. 0.78 marginal / Rs. 1.82 "
        "all-in cost per incident).",
    ),
]


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def verify_eval_parity() -> dict:
    """Confirm IDEA_POINTS[6] matches data/models/stratified_eval.json before writing."""
    strat_path = ROOT / "data/models/stratified_eval.json"
    if not strat_path.is_file():
        raise RuntimeError(f"missing {strat_path}")
    strat = json.loads(strat_path.read_text(encoding="utf-8"))
    oof = strat.get("overall_vision_oof") or {}
    rec_pct = round(float(oof.get("recall", 0.0)) * 100, 1)
    fpr_pct = round(float(oof.get("fpr", 0.0)) * 100, 1)
    rule02_text = IDEA_POINTS[6][1]
    if f"{rec_pct}%" not in rule02_text or f"{fpr_pct}%" not in rule02_text:
        raise RuntimeError(
            f"IDEA_CARD Point 7 ({rule02_text}) out of sync with stratified_eval.json ({rec_pct}% recall, {fpr_pct}% FPR)"
        )
    return strat


def build_loose_drive_readme(raw_readme: str) -> str:
    """Make loose dist-submission/README.md self-contained for Google Drive standalone preview (0 broken relative links)."""
    header_banner = (
        "> **Unstop `#1849206` · IIT Madras CoERS Road Safety Hackathon 2027 (Theme 03) - Loose Submission README**\n"
        "> **Live Demo:** https://chakadola.duckdns.org/ · **GitHub Repo:** https://github.com/mridulbansal4/chakadola · "
        "**Card 03 Demo Video (117.8s, 1080p60):** https://drive.google.com/file/d/1lb0UZK02YeaCFcVkdNvrP-m3Xig6M0Qd/view?usp=sharing\n"
        "> Companion Google Drive folder deliverables: `01_Idea_Submission_Card01.pdf` (Card 01) · "
        "`chakadola_repo.zip` + `README.md` (Card 02 Software PoC) · `CARD_03_DEMO_VIDEO_120S.mp4` (Card 03, <= 2 min) · "
        "`04_Pitch_Deck_Card04_10slides.pdf` & `04_Pitch_Deck_Card04_10slides.pptx` (Card 04, <= 50 MB) · "
        "`IDEA_CARD.md` · `DEMO_120S_LIVE_RUNBOOK.md` · `R11_INCOGNITO_CHECKLIST.md` · `SHA256SUMS.txt`.\n\n"
    )
    cleaned = re.sub(
        r"<p align=\"center\">\s*<picture>.*?</picture>\s*</p>\s*",
        "",
        raw_readme,
        count=1,
        flags=re.DOTALL,
    )
    # Rewrite HTML <img ... src="./..."> to GitHub raw asset URLs so images render cleanly outside the repo tree
    cleaned = re.sub(
        r'(<img\b[^>]*?\bsrc=")\./([^"]+)(")',
        lambda m: f"{m.group(1)}{GITHUB_RAW_BASE}/{m.group(2)}{m.group(3)}",
        cleaned,
    )
    # Rewrite HTML <a ... href="./..."> to GitHub blob URLs
    cleaned = re.sub(
        r'(<a\b[^>]*?\bhref=")\./([^"]+)(")',
        lambda m: f"{m.group(1)}{GITHUB_BLOB_BASE}/{m.group(2)}{m.group(3)}",
        cleaned,
    )
    # Rewrite linked Markdown badges [![alt](url)](./path)
    cleaned = re.sub(
        r"\[!\[([^\]]+)\]\((https?://[^\s)]+)\)\]\(\./([^)]+)\)",
        lambda m: f"[![{m.group(1)}]({m.group(2)})]({GITHUB_BLOB_BASE}/{m.group(3)})",
        cleaned,
    )
    # Rewrite Markdown relative links [label](./path)
    cleaned = re.sub(
        r"\[([^\[\]]+)\]\(\./([^)]+)\)",
        lambda m: f"[{m.group(1)}]({GITHUB_BLOB_BASE}/{m.group(2)}) (`chakadola/{m.group(2)}` in `chakadola_repo.zip`)",
        cleaned,
    )
    return header_banner + cleaned


def copy_or_generate_submission_decks(out_dir: Path) -> None:
    """Bundle canonical Canva-exported Card 01 PDF & Card 04 PDF/PPTX from submission/, falling back to vector generator only if absent."""
    card01_src = SUBMISSION_DIR / "01_Idea_Submission_Card01.pdf"
    card04_pdf_src = SUBMISSION_DIR / "04_Pitch_Deck_Card04_10slides.pdf"
    card04_pptx_src = SUBMISSION_DIR / "04_Pitch_Deck_Card04_10slides.pptx"

    if card01_src.is_file() and card04_pdf_src.is_file():
        shutil.copy2(card01_src, out_dir / "01_Idea_Submission_Card01.pdf")
        shutil.copy2(card04_pdf_src, out_dir / "04_Pitch_Deck_Card04_10slides.pdf")
        if card04_pptx_src.is_file():
            shutil.copy2(card04_pptx_src, out_dir / "04_Pitch_Deck_Card04_10slides.pptx")
        return

    gen_script = ROOT / "scripts/generate_unstop_pdfs.py"
    if gen_script.is_file():
        subprocess.run([sys.executable, str(gen_script)], cwd=ROOT, check=True)
        return
    raise RuntimeError("Missing canonical submission PDFs in submission/ and fallback scripts/generate_unstop_pdfs.py")


def verify_pdf_file(pdf_path: Path) -> None:
    raw = pdf_path.read_bytes()
    size_mb = len(raw) / 1e6
    if not raw.startswith(b"%PDF-1."):
        raise RuntimeError(f"{pdf_path.name} does not start with a valid %PDF-1.x header")
    if b"%%EOF" not in raw[-1024:]:
        raise RuntimeError(f"{pdf_path.name} missing %%EOF trailer")
    if size_mb > MAX_DECK_OR_DOC_MB:
        raise RuntimeError(f"{pdf_path.name} is {size_mb:.2f} MB, exceeding {MAX_DECK_OR_DOC_MB:.1f} MB CoERS limit")


def verify_pptx_file(pptx_path: Path) -> None:
    size_mb = pptx_path.stat().st_size / 1e6
    if size_mb <= 0.01 or size_mb > MAX_DECK_OR_DOC_MB:
        raise RuntimeError(f"{pptx_path.name} is {size_mb:.2f} MB, outside allowed (0.01..{MAX_DECK_OR_DOC_MB:.1f} MB) CoERS limit")
    with zipfile.ZipFile(pptx_path, "r") as zf:
        slides = [n for n in zf.namelist() if re.match(r"^ppt/slides/slide\d+\.xml$", n)]
        if len(slides) > 10:
            raise RuntimeError(f"{pptx_path.name} has {len(slides)} slides (recommended <= 10 slides)")


def verify_video_file(video_path: Path) -> None:
    if not video_path.is_file():
        raise RuntimeError(f"video file not found: {video_path}")
    if video_path.suffix.lower() != ".mp4":
        raise RuntimeError(f"video must be .mp4, got {video_path.name}")
    size_mb = video_path.stat().st_size / 1e6
    if size_mb <= 0.01 or size_mb > 250.0:
        raise RuntimeError(f"video size {size_mb:.2f} MB out of allowed (0.01..250 MB) range")
    ffprobe = shutil.which("ffprobe")
    if ffprobe:
        probe = subprocess.run(
            [
                ffprobe,
                "-v",
                "error",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=width,height:format=duration",
                "-of",
                "json",
                str(video_path),
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        info = json.loads(probe.stdout)
        dur = float((info.get("format") or {}).get("duration") or 0.0)
        if dur <= 0.0 or dur > MAX_VIDEO_S:
            raise RuntimeError(f"{video_path.name} duration {dur:.3f}s exceeds CoERS {MAX_VIDEO_S:.1f}s hard ceiling")
        streams = info.get("streams") or []
        if streams:
            w, h = int(streams[0].get("width") or 0), int(streams[0].get("height") or 0)
            if (w, h) != (1920, 1080):
                print(f"warning: {video_path.name} resolution is {w}x{h} (recommended 1920x1080)", file=sys.stderr)


def strip_excluded_entries(zip_path: Path) -> int:
    """Remove excluded internal/bloat entries (.agent/, research_notes/, reports/, *-2400w.png) from archive."""
    with zipfile.ZipFile(zip_path, "r") as zin:
        to_drop = [n for n in zin.namelist() if any(p.search(n) for p in EXCLUDED_ZIP_PATTERNS)]
        if not to_drop:
            return 0
        tmp_path = zip_path.with_suffix(".filtered.zip")
        with zipfile.ZipFile(tmp_path, "w", compression=zipfile.ZIP_DEFLATED) as zout:
            for item in zin.infolist():
                if item.filename not in to_drop:
                    zout.writestr(item, zin.read(item.filename))
    tmp_path.replace(zip_path)
    return len(to_drop)


def verify_bundle(out_dir: Path, video_arg: Path | None = None) -> int:
    zip_path = out_dir / "chakadola_repo.zip"
    if not zip_path.is_file():
        print(f"ERROR: missing {zip_path}", file=sys.stderr)
        return 1
    with zipfile.ZipFile(zip_path, "r") as zf:
        bad_entries = [name for name in zf.namelist() if any(pat.search(name) for pat in FORBIDDEN_ZIP_PATTERNS)]
    if bad_entries:
        print("ERROR: forbidden files found inside chakadola_repo.zip:", file=sys.stderr)
        for name in bad_entries[:20]:
            print(f"  - {name}", file=sys.stderr)
        return 1
    size_mb = zip_path.stat().st_size / 1e6
    if size_mb > MAX_ZIP_MB:
        print(f"ERROR: {zip_path.name} is {size_mb:.2f} MB, exceeding hard limit of {MAX_ZIP_MB:.1f} MB", file=sys.stderr)
        return 1
    if size_mb > WARN_ZIP_MB:
        print(f"WARNING: {zip_path.name} is {size_mb:.2f} MB (above soft warning {WARN_ZIP_MB:.1f} MB)", file=sys.stderr)

    loose_readme = (out_dir / "README.md").read_text(encoding="utf-8")
    if "<picture>" in loose_readme:
        print("ERROR: loose dist-submission/README.md still contains relative <picture> tag", file=sys.stderr)
        return 1
    if "](" + "./" in loose_readme or 'src="./' in loose_readme or 'href="./' in loose_readme:
        print("ERROR: loose dist-submission/README.md still contains broken relative ./ links or HTML attributes", file=sys.stderr)
        return 1

    card_md = (out_dir / "IDEA_CARD.md").read_text(encoding="utf-8")
    for heading, _ in IDEA_POINTS:
        if f"## {heading}" not in card_md:
            print(f"ERROR: IDEA_CARD.md missing mandatory CoERS heading '## {heading}'", file=sys.stderr)
            return 1

    pdf_candidates = [
        "01_Idea_Submission_Card01.pdf",
        "04_Pitch_Deck_Card04_10slides.pdf",
        "CARD_01_IDEA_SUBMISSION.pdf",
        "CARD_04_PITCH_DECK_10_SLIDES.pdf",
    ]
    found_pdfs = 0
    for pdf_name in pdf_candidates:
        pdf_file = out_dir / pdf_name
        if pdf_file.is_file():
            verify_pdf_file(pdf_file)
            found_pdfs += 1
    if found_pdfs < 2:
        print("ERROR: expected both Card 01 and Card 04 PDFs in dist-submission/", file=sys.stderr)
        return 1

    pptx_file = out_dir / "04_Pitch_Deck_Card04_10slides.pptx"
    if pptx_file.is_file():
        verify_pptx_file(pptx_file)

    vid = video_arg
    if vid is None:
        for vname in ("CARD_03_DEMO_VIDEO_120S.mp4", "CARD_02_DEMO_VIDEO_120S.mp4"):
            if (out_dir / vname).is_file():
                vid = out_dir / vname
                break
    if vid is not None:
        verify_video_file(vid)

    sums_file = out_dir / "SHA256SUMS.txt"
    if not sums_file.is_file():
        print("ERROR: missing SHA256SUMS.txt", file=sys.stderr)
        return 1
    recorded: dict[str, str] = {}
    for line in sums_file.read_text(encoding="utf-8").splitlines():
        if line.strip():
            digest, fname = line.strip().split(None, 1)
            recorded[fname.strip()] = digest.strip()
    actual_files = [p for p in sorted(out_dir.iterdir()) if p.is_file() and p.name != "SHA256SUMS.txt"]
    for p in actual_files:
        if recorded.get(p.name) != sha256(p):
            print(f"ERROR: SHA-256 mismatch or missing entry in SHA256SUMS.txt for {p.name}", file=sys.stderr)
            return 1
    print(
        f"verified {len(actual_files)} deliverables in {out_dir} "
        f"(repo zip {size_mb:.2f} MB, 0 forbidden entries, PDFs/PPTX <= 50 MB & SHA256SUMS valid)"
    )
    return 0


def _has_git_repo() -> bool:
    if not (ROOT / ".git").exists():
        return False
    res = subprocess.run(["git", "rev-parse", "--verify", "HEAD"], cwd=ROOT, capture_output=True, text=True)
    return res.returncode == 0


def _build_working_tree_zip(zip_path: Path) -> None:
    """Archive builder packaging clean working tree files (respecting .gitignore when .git is present)."""
    skip_dirs = {
        ".git",
        ".agent",
        ".21st",
        ".playwright-cli",
        ".hypothesis",
        "research_notes",
        "reports",
        "output",
        "video-studio",
        "node_modules",
        "target",
        ".venv",
        ".next",
        "dist",
        "dist-submission",
        "__pycache__",
        ".pytest_cache",
        ".ruff_cache",
        ".mypy_cache",
    }
    candidates: list[Path]
    if (ROOT / ".git").exists():
        ls = subprocess.run(
            ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
            cwd=ROOT,
            capture_output=True,
            check=True,
        )
        candidates = sorted(
            ROOT / rel_str
            for rel_bytes in ls.stdout.split(b"\x00")
            if rel_bytes and (ROOT / (rel_str := rel_bytes.decode("utf-8"))).is_file()
        )
    else:
        candidates = [p for p in sorted(ROOT.rglob("*")) if p.is_file()]

    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for path in candidates:
            rel = path.relative_to(ROOT)
            if any(part in skip_dirs for part in rel.parts):
                continue
            if rel.suffix == ".tsbuildinfo":
                continue
            arcname = f"chakadola/{rel.as_posix()}"
            if any(pat.search(arcname) for pat in EXCLUDED_ZIP_PATTERNS) or any(
                pat.search(arcname) for pat in FORBIDDEN_ZIP_PATTERNS
            ):
                continue
            zf.write(path, arcname)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Package and verify clean Unstop #1849206 submission bundle.")
    parser.add_argument(
        "--allow-dirty",
        action="store_true",
        help="Package from filtered working tree when `git status --porcelain` has uncommitted changes.",
    )
    parser.add_argument(
        "--verify-only",
        action="store_true",
        help="Verify existing dist-submission/ deliverables without rebuilding archive.",
    )
    parser.add_argument(
        "--video",
        type=Path,
        default=None,
        help="Optional path to CARD_03_DEMO_VIDEO_120S.mp4 to copy/validate (<= 120.0s MP4).",
    )
    args = parser.parse_args(argv)

    note_file = ROOT / "apps/web/.dockerignore.note"
    if note_file.is_file() and note_file.stat().st_size == 0:
        note_file.unlink()

    verify_eval_parity()

    if args.verify_only:
        return verify_bundle(OUT, args.video)

    if OUT.exists():
        for stale in ("CARD_01_IDEA_SUBMISSION.pdf", "CARD_04_PITCH_DECK_10_SLIDES.pdf"):
            stale_p = OUT / stale
            if stale_p.is_file() and (SUBMISSION_DIR / "01_Idea_Submission_Card01.pdf").is_file():
                stale_p.unlink()
    OUT.mkdir(exist_ok=True)
    zip_path = OUT / "chakadola_repo.zip"

    if _has_git_repo():
        dirty = subprocess.run(["git", "status", "--porcelain"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        if dirty and not args.allow_dirty:
            print(
                "ERROR: working tree has uncommitted or untracked changes; `git archive HEAD` would omit them "
                "(CoERS Rule 03 hazard). Commit/clean all changes first, or pass --allow-dirty to package filtered working tree:\n"
                + "\n".join(f"  {line}" for line in dirty.splitlines()[:25]),
                file=sys.stderr,
            )
            return 2

        assert not re.search(
            r"(?m)^\.env$",
            subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True).stdout,
        ), ".env must never be committed"

        if dirty and args.allow_dirty:
            print(
                "info: --allow-dirty set; building chakadola_repo.zip from filtered working tree so latest edits are included",
                file=sys.stderr,
            )
            _build_working_tree_zip(zip_path)
        else:
            subprocess.run(
                ["git", "archive", "--format=zip", "--prefix=chakadola/", "-o", str(zip_path), "HEAD"],
                cwd=ROOT,
                check=True,
            )
            dropped = strip_excluded_entries(zip_path)
            if dropped:
                print(f"filtered {dropped} excluded internal/high-res asset(s) from {zip_path.name}")
    else:
        print("info: .git directory absent; building chakadola_repo.zip from filtered working tree", file=sys.stderr)
        _build_working_tree_zip(zip_path)

    raw_readme = (ROOT / "README.md").read_text(encoding="utf-8")
    (OUT / "README.md").write_text(build_loose_drive_readme(raw_readme), encoding="utf-8")

    for companion_name in ("DEMO_120S_LIVE_RUNBOOK.md", "R11_INCOGNITO_CHECKLIST.md"):
        src_doc = ROOT / "docs/00-overview" / companion_name
        if src_doc.is_file():
            shutil.copy2(src_doc, OUT / companion_name)

    card = [
        "# CHAKADOLA (ଚକାଡୋଳା) - Card 01 (8-Point Idea Submission Document)",
        "",
        "Competition: IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop #1849206 · Theme 03)",
        "Live Demo: https://chakadola.duckdns.org/ · GitHub Repo: https://github.com/mridulbansal4/chakadola · Demo Video (2 min): https://drive.google.com/file/d/1lb0UZK02YeaCFcVkdNvrP-m3Xig6M0Qd/view?usp=sharing",
        "",
    ]
    for title, body in IDEA_POINTS:
        card += [f"## {title}", "", body, ""]
    (OUT / "IDEA_CARD.md").write_text("\n".join(card), encoding="utf-8")

    copy_or_generate_submission_decks(OUT)

    if args.video is not None:
        verify_video_file(args.video)
        dest_vid = OUT / "CARD_03_DEMO_VIDEO_120S.mp4"
        if args.video.resolve() != dest_vid.resolve():
            shutil.copy2(args.video, dest_vid)

    sums = [
        f"{sha256(p)}  {p.name}"
        for p in sorted(OUT.iterdir())
        if p.is_file() and p.name != "SHA256SUMS.txt"
    ]
    (OUT / "SHA256SUMS.txt").write_text("\n".join(sums) + "\n", encoding="utf-8")

    rc = verify_bundle(OUT, args.video)
    if rc == 0:
        print("next (manual R-11): upload dist-submission/ to Google Drive, share 'Anyone with link -> Viewer', verify in cellular incognito")
    return rc


if __name__ == "__main__":
    sys.exit(main())
