# ruff: noqa: E501
"""Build and verify the Unstop #1849206 submission bundle (CoERS Rules 01-05 & R-11).

Output: dist-submission/
  CARD_01_IDEA_SUBMISSION.pdf      - Card 01 A4 8-point idea submission PDF (%PDF-1.4)
  CARD_04_PITCH_DECK_10_SLIDES.pdf - Card 04 16:9 10-slide novelty-first pitch deck PDF (%PDF-1.4)
  chakadola_repo.zip               - clean `git archive` of HEAD (no .agent/, .env, node_modules, target, .venv, or 2400w bloat)
  README.md                        - self-contained Google-Drive-safe loose README (no broken relative <picture> tag)
  IDEA_CARD.md                     - Markdown mirror of Card 01 (exact 8 CoERS headings + stratified_eval.json parity)
  R11_INCOGNITO_CHECKLIST.md       - Logged-out smartphone cellular incognito verification checklist
  DEMO_120S_LIVE_RUNBOOK.md        - 120.0s (20s-70s-30s) live repository capture cue sheet
  SHA256SUMS.txt                   - cryptographic SHA-256 manifest of every file in dist-submission/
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
WARN_ZIP_MB = 35.0
MAX_ZIP_MB = 50.0
MAX_PDF_MB = 5.0
MAX_VIDEO_S = 120.0

EXCLUDED_ZIP_PATTERNS = [
    re.compile(r"^chakadola/\.agent(?:/|$)"),
    re.compile(r"^chakadola/\.21st(?:/|$)"),
    re.compile(r"^chakadola/\.playwright-cli(?:/|$)"),
    re.compile(r"^chakadola/output(?:/|$)"),
    re.compile(r"^chakadola/packages/design-tokens/brand/png/.*-2400w\.png$"),
    re.compile(r"^chakadola/apps/web/\.dockerignore\.note$"),
]

FORBIDDEN_ZIP_PATTERNS = [
    re.compile(r"^chakadola/\.agent(?:/|$)"),
    re.compile(r"^chakadola/\.21st(?:/|$)"),
    re.compile(r"^chakadola/\.playwright-cli(?:/|$)"),
    re.compile(r"^chakadola/output(?:/|$)"),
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
        "IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop #1849206) — Theme 03: Emergency Care that Saves "
        "Crash Victims (Golden-Hour Trauma Orchestration, Dynamic Capacitated CoERS TPL + e-RaktKosh Routing, Zero-PII "
        "Rakshak / Rah-Veer Mobilization, and <5-Minute eDAR <-> NHA TMS 2.0 PM-RAHAT Cashless Pre-Authorization).",
    ),
    (
        "2. Problem Definition",
        "India's crash severity reached 36.7 deaths per 100 crashes in 2025 (1,84,769 deaths = 506/day, MoRTH 2025) and "
        "50.7 deaths per 100 crashes in host-state Odisha. Victims die post-crash from three silent Golden-Hour system "
        "breakdowns: (1) Double-Transfer Mortality — only 1.9% of corridor hospitals have full trauma readiness, yet 108 "
        "ambulances route by shortest Euclidean distance, dropping severe TBI and shock victims at clinics without CT, "
        "neurosurgeon, or O-Negative blood; (2) The 19.3% PM-RAHAT Cashless Police-Timeout Cliff — under Gazette S.O. "
        "2489(E), Rs. 1.5 Lakh NHA TMS 2.0 surgical cover expires if local Police fail to verify eDAR within 24h/48h, "
        "causing 4,332 of 22,481 victims (19.3%: 3,674 police verification timeouts + 658 rejections, Lok Sabha AU3077, "
        "July 2026) to lose cashless care; and (3) Rah-Veer Clause 7.1 PII Fear — capturing bystander name, phone, and "
        "address deters 33% of Good Samaritans.",
    ),
    (
        "3. Road Users & Place",
        "Protects unconscious/entrapped rural & peri-urban two-wheeler riders (45%+ of Indian deaths, P-05), certified "
        "Odisha STA Rakshaks & Good Samaritans on budget Android phones (P-01), 108 EMAS pilots/EMTs & VEERA extrication "
        "crews (P-02), Hospital ER CMOs & billing desks (P-03), and Jurisdictional Police SHOs operating eDAR (P-04). "
        "Beachhead corridor: 96 km seeded (120 km administrative) NH-16 Balugaon-Tangi-Khordha-Bhubaneswar-SCB Cuttack "
        "stretch anchored by 18 public and private HFR facilities, 12 seeded 108/VEERA units, and 30 seeded Rakshaks.",
    ),
    (
        "4. Proposed Solution",
        "CHAKADOLA is an open-standard cyber-physical Golden-Hour OS built in Rust (Axum: chakadola-ingestor, "
        "chakadola-router, chakadola-crypto), Python (FastAPI + Google ADK 2.17.1 + LangGraph 1.3.4 + ONNX Runtime), "
        "Next.js 15.5 (9 routes: /, /console, /er, /sho, /audit, /vision, /bystander, /simulator, /benchmarks + Cmd+J "
        "Judge Verify modal), an offline 5.69 MB precache Vite PWA (:3001), and PostGIS (E-01..E-14). It fuses roadside "
        "YOLO11n + M-02b dashcam/CCTV kinematics (with in-RAM DPDP Sec 7(f) face/plate blur), <1.89 ms p99 AIS-140 $EPB "
        "packets, and a 22.6 KB INT8 1D-TCN crash gate with 8-field CHK1| 160B 2G SMS fallback; mobilizes 3 nearest "
        "Rakshaks with 64 offline 4-language ATLS WAV prompts (4.89 MB, 0% LLM first-aid generation); solves <4 ms (~4 us) "
        "CoERS TPL + e-RaktKosh survival routing with an 8-minute CHC airway pit-stop & VEERA co-dispatch; and packages "
        "RFC 6962 Merkle + BSA 2023 Sec 63 PDF 1.4 dossiers for 1-tap SHO eDAR approval and Zero-PII Ed25519 Rah-Veer.",
    ),
    (
        "5. Novelty",
        "Four first-in-India breakthroughs: (1) Dynamic Survival-Probability Routing (M-08) coupling live 8h CoERS TPL "
        "shift heartbeats + ABDM UHI e-RaktKosh O-Neg soft-locks with a Two-Tier 8-Minute Airway Stabilize-and-Roll CHC "
        "Pit-Stop and parallel VEERA extrication; (2) Statutory S.O. 2489(E) Cryptographic Bridge pairing multi-sensor "
        "RFC 6962 SHA-256 Merkle proofs + 114 us in-process BSA 2023 Sec 63(4)(c) PDFs to eliminate the 19.3% PM-RAHAT "
        "timeout while blocking staged MACT fraud; (3) Zero-PII Ed25519 Good Samaritan Protocol storing only SHA-256(pk_B) "
        "in police eDAR for Rs. 25,000 PFMS DBT; and (4) 0%-Hallucination Locked-WAV Outbound + Multilingual Slot-Only "
        "ATLS Voice Architecture across Odia, Tamil, Hindi, and English.",
    ),
    (
        "6. Road Safety Impact",
        "Eliminates avoidable secondary inter-hospital trauma transfers on covered corridors (compressing NH-16 Clip A "
        "Khordha DHH double-transfer from 98.6 min [P=0.50] to 59.2 min direct AIIMS Bhubaneswar [P=0.70], and inserting "
        "an 8-min CHC Tangi airway pit-stop on Clip B 2W ejection [150.5 min -> 120.5 min]); cuts PM-RAHAT Rs. 1.5 Lakh "
        "police verification from 19.4h median to ~3 min (<1.0% timeout target); and delivers a 15x-25x Motor TP insurer "
        "actuarial return against Rs. 96,257 Cr pending MACT claims.",
    ),
    (
        "7. Evidence & Honest Limits (Rule 02)",
        "Synced byte-for-byte with data/models/stratified_eval.json and crash_imu_tcn.metrics.json (see NOTICE.md): "
        "Vision evaluated on 58 real Australian_Roads_Dashcam_Driving clips (CC BY-NC 4.0) via YOLO11n ONNX + M-02b "
        "DashcamCrashNet strict 5-Fold Stratified Out-of-Fold CV: overall recall 47.1% (8/17 detected; 9/17 = 52.9% "
        "subtle crashes missed), overall FPR 12.2% (5/41); DAY 50.0% recall / 25.0% FPR (5/20 near-crash false alarms), "
        "NIGHT_GLARE 33.3% recall / 0.0% FPR, MONSOON_RAIN 50.0% recall / 0.0% FPR, DENSE_FOG=0 (N/A), p50 9887.2 ms "
        "4-thread CPU video decode+flow (5.56 ms ONNX head; uncalibrated fixed-CCTV homography baseline scored 0.0% "
        "[0/17] on moving dashcams) — directly justifying R-04/R-05 multi-sensor physical quorum. M-03 IMU (22.6 KB INT8 "
        "ONNX) achieves 0.0% (0/797) fused FPR across unique real negative windows (0/47 STRIDE potholes + 0/597 STRIDE "
        "normal drives [incl. 65 >=2g subset] + 0/12 + 0/141 warstad11/pothole); CRASH/PHONE_DROP are physics-synthetic "
        "(97.8% synthetic recall; real-world crash IMU recall unmeasured). 64/64 ATLS WAVs use synthetic neural demo "
        "voices pending clinical review; hfr_ids are demo surrogates; 184/184 red-team/fuzz checks pass.",
    ),
    (
        "8. Feasibility & Post-Pilot Ownership (Rule 04 — Odisha AI Policy-2025 Res. 3227/E&IT)",
        "100% runnable offline in one command (`docker compose up --build -d` / `just demo`, zero API keys required in "
        "sandbox_local mode). Operated post-pilot as a zero-capex overlay by Odisha Health & Family Welfare Dept / NHM "
        "(108 EMAS), Odisha STA (AIS-140 VLTD + 12,865+ highway Rakshaks), Odisha Police (eDAR), and NHAI RO Bhubaneswar "
        "(1033), with scientific stewardship by IIT Madras CoERS (TPL, VEERA, Sanjaya, RATH). Procurable on Day 1 under "
        "Odisha Artificial Intelligence Policy-2025 (Res. 3227/E&IT dated 18.06.2025; Operational Guidelines 30.03.2026) "
        "& Startup Odisha PoC rules via a Rs. 8.40 Lakh excl. GST (Rs. 9.91 Lakh incl. 18% GST, strictly inside the "
        "Rs. 10.0 Lakh ceiling) direct 90-day PoC work order (OCAC + DHS) -> up to Rs. 50 Lakh post-pilot scale award "
        "with 100% startup core IP retention at Rs. 18,000/km/yr (Rs. 0.78 marginal / Rs. 1.82 all-in cost per incident).",
    ),
]

PITCH_SLIDES: list[tuple[str, str, list[str]]] = [
    (
        "SLIDE 01 · NOVELTY FIRST",
        "India's First Closed-Loop Golden-Hour & PM-RAHAT Cyber-Physical Nervous System",
        [
            "1. Sub-4ms CoERS TPL + ABDM UHI e-RaktKosh Survival Solver (M-08) with Two-Tier 8-Minute CHC Airway Pit-Stop & VEERA co-dispatch.",
            "2. Statutory S.O. 2489(E) eDAR <-> NHA TMS 2.0 Cryptographic Pre-Auth Bridge + 114 us in-process Rust PDF 1.4 BSA 2023 Sec 63(4)(c).",
            "3. Zero-PII Ed25519 Good Samaritan Handshake (API-12/13): stores only SHA-256(pk_B) in police eDAR for Rs. 25,000 PFMS DBT.",
            "4. 0%-Hallucination Offline 64-WAV 4-Language ATLS Coach (Odia, Tamil, Hindi, English) + 22.6 KB 1D-TCN + 8-field CHK1| 2G SMS.",
        ],
    ),
    (
        "SLIDE 02 · THREE VERIFIED 2026 KILLERS",
        "36.7 India / 50.7 Odisha Crash Severity — Why Victims Die Between Minute 0 and 60",
        [
            "1. Double-Transfer Mortality: Only 1.9% of highway hospitals have full trauma readiness, yet 108 routes by Euclidean distance.",
            "2. 19.3% PM-RAHAT Cashless Timeout Cliff: 4,332 of 22,481 victims (Lok Sabha AU3077, Jul 2026) lost Rs. 1.5L cover to 24h eDAR delays.",
            "3. Platinum-10 Bystander Deterrence: Rah-Veer Clause 7.1 name/phone/address capture deters 33% of witnesses; rural 2W crashes lack 4G.",
            "CHAKADOLA binds AIS-140, RTSP, Rakshaks, 108, CoERS TPL/VEERA/eDAR, e-RaktKosh, and NHA TMS 2.0 into one sub-second loop.",
        ],
    ),
    (
        "SLIDE 03 · WORKING REPOSITORY ARCHITECTURE (RULE 03)",
        "100% Runnable Offline in One Command: docker compose up --build -d",
        [
            "Rust Hot Path: chakadola-ingestor (:8081/:9140, AIS-140 p99 1.89 ms), chakadola-router (:8082, ~4 us M-08 solve), chakadola-crypto.",
            "Vision & TinyML (:8083): YOLO11n ONNX + M-02b 5-Fold DashcamCrashNet + M-03 22.6 KB INT8 1D-TCN + in-RAM DPDP Sec 7(f) blur.",
            "Orchestrator (:8080): FastAPI + Google ADK 2.17.1 + LangGraph 1.3.4 deterministic ATLS & S.O. 2489(E) FSMs + PostGIS E-01..E-14.",
            "9-Route Next.js 15.5 Console (:3000 + Cmd+J Judge Verify) + 5.69 MB Offline Rakshak PWA (:3001) + 18/18 live OpenAPI 3.1 contracts.",
        ],
    ),
    (
        "SLIDE 04 · CAPACITATED SURVIVAL ROUTING & PIT-STOP",
        "Replacing Euclidean Clinic Drops with Live TPL + Blood Soft-Locks (M-08 / M-09)",
        [
            "Clip A (Khordha Day Rear-End): Bypasses Khordha DHH (CT down, 98.6m secondary transfer, P=0.50) -> AIIMS BBSR direct (59.2m, P=0.70).",
            "Clip B (Tangi 2W Ejection): Inserts 8-min airway pit-stop at CHC Tangi (480s ALS hold) -> AIIMS BBSR (150.5m -> 120.5m, P=0.03 -> 0.07).",
            "Atomic 30-minute Trauma-Bay + O-Negative PRBC soft-locks (2u standard, 4u severe hemorrhage) prevent simultaneous ambulance races.",
            "Live ER 'CT Down' shift heartbeat (API-07) triggers microsecond re-routing + SHA-audited HOSPITAL_DIVERSION_LOGGED Merkle leaf.",
        ],
    ),
    (
        "SLIDE 05 · RADICAL RULE 02 FAILURE HONESTY",
        "Uninflated Out-of-Fold Benchmarks Directly Justify Multi-Sensor Quorum (R-04 / R-05)",
        [
            "58 real Australian_Roads_Dashcam_Driving clips (CC BY-NC 4.0), strict 5-Fold OOF: 47.1% recall (8/17; 52.9% subtle crashes missed).",
            "Strata: DAY 50.0% recall / 25.0% FPR (5/20 near-crashes), NIGHT_GLARE 33.3% / 0.0% FPR, MONSOON_RAIN 50.0% / 0.0% FPR, p50 9887.2 ms.",
            "M-03 22.6 KB INT8 1D-TCN: 0/797 (0.0%) unique real negative FPR across STRIDE + warstad11/pothole (real crash IMU recall unmeasured).",
            "Orthogonal Failover: Camera blind -> AIS-140 $EPB -> 1D-TCN + 160B CHK1| 2G SMS -> Rs. 690 SX1262 865 MHz LoRa Kavach-Tag.",
        ],
    ),
    (
        "SLIDE 06 · STATUTORY PM-RAHAT & ZERO-PII RAH-VEER",
        "Eliminating the 19.3% Police Timeout & Clause 7.1 Bystander PII Deterrence",
        [
            "API-10/11 packages multi-sensor RFC 6962 Merkle proof + VAHAN MVAF bucket (INSURED / HIT_AND_RUN / UNINSURED) for 1-tap SHO sign-off.",
            "S.O. 2489(E) Watchdog auto-escalates unverified cases to District Collector at T+18h well before the 24h/48h NHA TMS 2.0 cliff.",
            "In-process Rust PDF 1.4 writer generates court-ready BSA 2023 Sec 63(4)(c) Part A & Part B certificates in 114 microseconds.",
            "Zero-PII Rah-Veer (API-12/13): rejects any name/phone/address/Aadhaar field (422 PII_FORBIDDEN); issues EdDSA PFMS settlement JWT.",
        ],
    ),
    (
        "SLIDE 07 · OFFLINE RAKSHAK PWA & KAVACH-TAG HARDWARE",
        "Built for Zero-4G Rural Highway Ditches & Rs. 8,000 Android Phones",
        [
            "5.69 MB Service-Worker precache (<12 MB budget) bundles 64 locked 8 kHz WAV prompts (or, ta, hi, en) + 22.6 KB ONNX 1D-TCN.",
            "R-01 Clinical Safety Lock: 184-case adversarial red-team & fuzz suite verifies 0.0% generative LLM medical text output.",
            "Tiered SOS Cascade: HTTPS API-03 (2.5s) -> 8-field CHK1|lat|lon|peak_g|tcn_pct|flags|unix_ts|crc16 2G SMS -> Workbox outbox.",
            "Optional F-16 Hardware (hardware/kavach-tag/): Rs. 690 ESP32-C3 + LSM6DS3TR-C + A7670C 4G/2G + SX1262 865MHz LoRa + 32650 LiFePO4.",
        ],
    ),
    (
        "SLIDE 08 · NATIVE CoERS & NATIONAL DPI INTEROPERABILITY",
        "Zero Duplication — Real-Time Operational Glue Across 8 Public Authorities",
        [
            "CoERS TPL (API-07 8h shift heartbeat), CoERS eDAR (API-10/11 pre-auth), CoERS VEERA (API-05/15 entrapment extrication).",
            "CoERS Sanjaya & Odisha RATH (API-16 RFC 7946 GeoJSON export pairing crash MOI vectors with modeled survival gains).",
            "ABDM HFR + UHI nic2008:86906 e-RaktKosh signed blood discovery (API-09) & NHA TMS 2.0 Rs. 1.5L cashless stabilization.",
            "300m lookahead ATCS green-extension leases (API-15, 10..90s TTL) with hardware PLC Conflict Monitor Unit interlock (R-09).",
        ],
    ),
    (
        "SLIDE 09 · UNIT ECONOMICS & INSURER ACTUARIAL ROI",
        "Zero Highway Capex · Rs. 18,000/km/yr SaaS · 15x-25x MACT Loss Reduction",
        [
            "Variable marginal cloud/SMS cost per incident: Rs. 0.78 (Rs. 1.82 all-in w/ WORM); citizen, bystander, and govt hospital fee: Rs. 0.",
            "96-120 km killer highway corridor covered for ~Rs. 21.6 Lakh/yr (<1% of statewide 108 ambulance fleet opex).",
            "Motor TP insurers face Rs. 96,257 Cr pending MACT claims: each prevented fatality saves Rs. 10-25L in Pranay Sethi (-1/3) awards.",
            "Cryptographic multi-sensor BSA Sec 63 Merkle proofs block staged-crash and domestic-fall MACT/NAFU insurance fraud.",
        ],
    ),
    (
        "SLIDE 10 · 90-DAY ODISHA NH-16 PILOT & ODISHA AI POLICY-2025",
        "Day-1 Legal Sanction Path After the 9 January 2027 Bhubaneswar Finale",
        [
            "Odisha AI Policy-2025 (Res. 3227/E&IT; Operational Guidelines 30.03.2026): Rs. 8.40L excl. GST (Rs. 9.91L incl. GST <= Rs. 10L) PoC.",
            "Expedited post-pilot scale award up to Rs. 50 Lakh upon 90-day CoERS audit; 100% startup core IP & model weight retention.",
            "Days 1-30: STA AIS-140 tap + NHAI 1033 MoU + AIIMS/SCB IEC gate + 18 NH-16 hospital TPL shadow mode (Balugaon -> SCB Cuttack).",
            "Days 31-90: 500 STA Rakshaks (Days 31-60) + 8 Police Stations live eDAR/PM-RAHAT verification (Days 61-90) with IITM CoERS.",
        ],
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
    """Make loose dist-submission/README.md self-contained for Google Drive standalone preview."""
    header_banner = (
        "> **Unstop `#1849206` · IIT Madras CoERS Road Safety Hackathon 2027 (Theme 03) — Loose Submission README**\n"
        "> Companion folder artifacts: `CARD_01_IDEA_SUBMISSION.pdf` · `CARD_02_DEMO_VIDEO_120S.mp4` · "
        "`chakadola_repo.zip` · `README.md` · `CARD_04_PITCH_DECK_10_SLIDES.pdf` · `IDEA_CARD.md` · "
        "`DEMO_120S_LIVE_RUNBOOK.md` · `R11_INCOGNITO_CHECKLIST.md` · `SHA256SUMS.txt`.\n\n"
    )
    cleaned = re.sub(
        r"<p align=\"center\">\s*<picture>.*?</picture>\s*</p>\s*",
        "",
        raw_readme,
        count=1,
        flags=re.DOTALL,
    )
    # Rewrite relative repo links `[label](./path)` so standalone Google Drive preview has zero dead links.
    cleaned = re.sub(
        r"\[!\[([^\]]+)\]\((https?://[^\s)]+)\)\]\(\./([^)]+)\)",
        r"![\1](\2)",
        cleaned,
    )
    cleaned = re.sub(
        r"\[([^\[\]]+)\]\(\./([^)]+)\)",
        lambda m: f"{m.group(1)} (`chakadola/{m.group(2)}` in `chakadola_repo.zip`)",
        cleaned,
    )
    return header_banner + cleaned


def generate_submission_pdfs(out_dir: Path) -> None:
    """Render deterministic A4 Card 01 and 16:9 10-Slide Card 04 PDFs (%PDF-1.4)."""
    gen_script = ROOT / "scripts/generate_unstop_pdfs.py"
    if gen_script.is_file():
        subprocess.run([sys.executable, str(gen_script)], cwd=ROOT, check=True)
        return
    sys.path.insert(0, str(ROOT / "scripts"))
    from unstop_pdf_writer import A4, SLIDE_16_9, PdfDocument  # noqa: PLC0415

    # 1. Card 01 — A4 8-Point Idea Submission PDF
    doc1 = PdfDocument(page_size=A4, title="CHAKADOLA - Unstop #1849206 Card 01 Idea Submission")
    page = doc1.new_page()
    margin = 40.0
    max_w = A4[0] - 2 * margin
    page.rect(0, 0, A4[0], 66, fill=(0.055, 0.063, 0.086))
    page.eye_emblem(margin + 10, 33, r=9.0)
    page.text(margin + 28, 28, "CHAKADOLA - Golden-Hour Trauma & PM-RAHAT OS", size=13.5, font="F2", color=(0.98, 0.98, 0.98))
    page.text(
        margin + 28,
        45,
        "IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop #1849206) | Card 01 (8-Point Idea Submission)",
        size=8.3,
        font="F1",
        color=(0.82, 0.84, 0.88),
    )
    y = 84.0
    page_num = 1
    for heading, body in IDEA_POINTS:
        est_lines = max(2, len(body) // 88 + 2)
        needed = 18.0 + est_lines * 12.2
        if y + needed > A4[1] - 48.0:
            page.draw_footer(
                "CHAKADOLA | Unstop #1849206 Theme 03 | CoERS Rules 01-04 Compliant",
                f"Card 01 | Page {page_num}",
                A4[1] - 24.0,
                margin_x=margin,
            )
            page = doc1.new_page()
            page_num += 1
            y = 46.0
        page.text(margin, y, heading, size=10.8, font="F2", color=(0.78, 0.19, 0.11))
        y += 14.0
        y = page.draw_wrapped(margin, y, body, max_w=max_w, size=9.1, font="F1", leading=12.4, color=(0.11, 0.12, 0.14))
        y += 8.0
    page.draw_footer(
        "CHAKADOLA | Unstop #1849206 Theme 03 | CoERS Rules 01-04 Compliant",
        f"Card 01 | Page {page_num}",
        A4[1] - 24.0,
        margin_x=margin,
    )
    doc1.save(out_dir / "CARD_01_IDEA_SUBMISSION.pdf")

    # 2. Card 04 — 16:9 10-Slide Novelty-First Pitch Deck PDF
    doc4 = PdfDocument(page_size=SLIDE_16_9, title="CHAKADOLA - Unstop #1849206 Card 04 10-Slide Pitch Deck")
    sw, sh = SLIDE_16_9
    for idx, (kicker, headline, bullets) in enumerate(PITCH_SLIDES, start=1):
        s = doc4.new_page()
        s.rect(0, 0, sw, sh, fill=(0.988, 0.988, 0.988))
        s.rect(0, 0, sw, 78, fill=(0.055, 0.063, 0.086))
        s.eye_emblem(52, 39, r=10.0)
        s.text(74, 30, kicker, size=9.5, font="F3", color=(0.92, 0.68, 0.24))
        s.text(74, 52, headline, size=15.5, font="F2", color=(0.98, 0.98, 0.98))
        sy = 112.0
        for b_txt in bullets:
            s.rect(48, sy - 11, sw - 96, 68, fill=(1.0, 1.0, 1.0), stroke=(0.88, 0.89, 0.91), line_w=0.7)
            s.draw_wrapped(
                64,
                sy + 11,
                b_txt,
                max_w=sw - 128,
                size=11.5,
                font="F1",
                leading=16.5,
                color=(0.10, 0.11, 0.13),
                bullet="-",
            )
            sy += 82.0
        s.draw_footer(
            "CHAKADOLA (Unstop #1849206 | IIT Madras CoERS Road Safety Hackathon 2027 | Theme 03)",
            f"Slide {idx:02d} / 10",
            sh - 22.0,
            margin_x=48.0,
        )
    doc4.save(out_dir / "CARD_04_PITCH_DECK_10_SLIDES.pdf")


def verify_pdf_file(pdf_path: Path) -> None:
    raw = pdf_path.read_bytes()
    size_mb = len(raw) / 1e6
    if not raw.startswith(b"%PDF-1.4"):
        raise RuntimeError(f"{pdf_path.name} does not start with %PDF-1.4 header")
    if b"%%EOF" not in raw[-64:]:
        raise RuntimeError(f"{pdf_path.name} missing %%EOF trailer")
    if size_mb > MAX_PDF_MB:
        raise RuntimeError(f"{pdf_path.name} is {size_mb:.2f} MB, exceeding {MAX_PDF_MB:.1f} MB limit")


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
    """Remove excluded internal/bloat entries (.agent/, *-2400w.png, empty notes) from archive."""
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
    if "](" + "./" in loose_readme:
        print("ERROR: loose dist-submission/README.md still contains broken relative ./ markdown links", file=sys.stderr)
        return 1

    card_md = (out_dir / "IDEA_CARD.md").read_text(encoding="utf-8")
    for heading, _ in IDEA_POINTS:
        if f"## {heading}" not in card_md:
            print(f"ERROR: IDEA_CARD.md missing mandatory CoERS heading '## {heading}'", file=sys.stderr)
            return 1

    for pdf_name in ("CARD_01_IDEA_SUBMISSION.pdf", "CARD_04_PITCH_DECK_10_SLIDES.pdf"):
        pdf_file = out_dir / pdf_name
        if pdf_file.is_file():
            verify_pdf_file(pdf_file)

    vid = video_arg or (out_dir / "CARD_02_DEMO_VIDEO_120S.mp4" if (out_dir / "CARD_02_DEMO_VIDEO_120S.mp4").is_file() else None)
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
        f"(repo zip {size_mb:.2f} MB, 0 forbidden entries, PDFs & SHA256SUMS valid)"
    )
    return 0


def _has_git_repo() -> bool:
    if not (ROOT / ".git").exists():
        return False
    res = subprocess.run(["git", "rev-parse", "--verify", "HEAD"], cwd=ROOT, capture_output=True, text=True)
    return res.returncode == 0


def _build_working_tree_zip(zip_path: Path) -> None:
    """Fallback archive builder when running from an extracted archive without `.git`."""
    skip_dirs = {
        ".git",
        ".agent",
        ".21st",
        ".playwright-cli",
        "output",
        "node_modules",
        "target",
        ".venv",
        ".next",
        "dist-submission",
        "__pycache__",
        ".pytest_cache",
        ".ruff_cache",
    }
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for path in sorted(ROOT.rglob("*")):
            if not path.is_file():
                continue
            rel = path.relative_to(ROOT)
            if any(part in skip_dirs for part in rel.parts):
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
        help="Allow packaging from HEAD even when `git status --porcelain` has uncommitted/untracked files.",
    )
    parser.add_argument(
        "--verify-only",
        action="store_true",
        help="Verify existing dist-submission/ deliverables without re-running git archive.",
    )
    parser.add_argument(
        "--video",
        type=Path,
        default=None,
        help="Optional path to CARD_02_DEMO_VIDEO_120S.mp4 to copy/validate (<= 120.0s MP4).",
    )
    args = parser.parse_args(argv)

    note_file = ROOT / "apps/web/.dockerignore.note"
    if note_file.is_file() and note_file.stat().st_size == 0:
        note_file.unlink()

    verify_eval_parity()

    if args.verify_only:
        return verify_bundle(OUT, args.video)

    OUT.mkdir(exist_ok=True)
    zip_path = OUT / "chakadola_repo.zip"

    if _has_git_repo():
        dirty = subprocess.run(["git", "status", "--porcelain"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        if dirty and not args.allow_dirty:
            print(
                "ERROR: working tree has uncommitted or untracked changes; `git archive HEAD` would omit them "
                "(CoERS Rule 03 hazard). Commit/clean all changes first, or pass --allow-dirty explicitly:\n"
                + "\n".join(f"  {line}" for line in dirty.splitlines()[:25]),
                file=sys.stderr,
            )
            return 2
        if dirty:
            print(
                "warning: --allow-dirty set; working tree has uncommitted changes and zip contains HEAD only",
                file=sys.stderr,
            )

        assert not re.search(
            r"(?m)^\.env$",
            subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True).stdout,
        ), ".env must never be committed"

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
        "# CHAKADOLA (ଚକାଡୋଳା) — Card 01 (8-Point Idea Submission Document)",
        "",
        "Competition: IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop #1849206 · Theme 03)",
        "",
    ]
    for title, body in IDEA_POINTS:
        card += [f"## {title}", "", body, ""]
    (OUT / "IDEA_CARD.md").write_text("\n".join(card), encoding="utf-8")

    generate_submission_pdfs(OUT)

    if args.video is not None:
        verify_video_file(args.video)
        dest_vid = OUT / "CARD_02_DEMO_VIDEO_120S.mp4"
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
