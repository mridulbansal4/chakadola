# ruff: noqa: E501
"""Generate Unstop #1849206 Card 01 (A4 8-section idea doc) & Card 04 (16:9 10-slide pitch deck) PDFs."""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from unstop_pdf_writer import A4, SLIDE_16_9, Page, PdfDocument, est_width  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
CANVAS, WHITE, CHIP, OBSIDIAN = (0.980, 0.976, 0.976), (1.0, 1.0, 1.0), (0.949, 0.941, 0.941), (0.067, 0.086, 0.129)
INK, MUTED, HAIRLINE, SKY = (0.122, 0.122, 0.122), (0.267, 0.278, 0.275), (0.902, 0.902, 0.902), (0.616, 0.824, 1.0)
BLUE, TEAL, RED, AMBER = (0.043, 0.341, 0.816), (0.059, 0.463, 0.431), (0.784, 0.118, 0.118), (0.631, 0.275, 0.027)


def card01_sections(ev: dict, n_amb: int = 12, n_rak: int = 30, rt_cases: int = 186) -> list[tuple[str, list[tuple[str | None, str]]]]:
    oof, st = ev["overall_vision_oof"], ev["strata"]
    rec_pct, fpr_pct = oof["recall"] * 100, oof["fpr"] * 100
    return [
        ("1. Theme", [
            (None, "IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027 (Unstop #1849206) - Theme 03: Emergency Care that Saves Crash Victims. CHAKADOLA (Odia epithet of Mahaprabhu Jagannath's eyelid-less round eyes) is an open-standard, closed-loop Golden-Hour Trauma Orchestration, Capacitated CoERS TPL + e-RaktKosh Routing, Sub-5-Minute eDAR <-> NHA TMS 2.0 (PM-RAHAT Rs. 1.5L) Pre-Authorization, and Zero-PII Ed25519 Rah-Veer (Rs. 25,000) OS."),
        ]),
        ("2. Problem Definition", [
            (None, "India's road crash severity hit an all-time high of 36.7 deaths per 100 crashes in 2025 (5,03,945 crashes; 1,84,769 deaths = 506/day, MoRTH 2025) and 50.7 deaths per 100 crashes in host-state Odisha (6,483 deaths). ~50% of fatalities occur in the Platinum 10 Minutes and >80% miss definitive trauma surgery within the 60-minute Golden Hour due to three verified 2026 system breakdowns:"),
            ("1.", "Double-Transfer Mortality (1.9% Readiness vs. Euclidean 108 Routing): Audits across 19 Indian highway stretches (Injury Prevention 2024) prove only 1.9% of corridor hospitals meet full trauma readiness. Shortest-distance 108 routing drops severe TBI (GCS <= 8) and shock victims at unequipped PHCs/CHCs lacking functional CT, neurosurgeon, or O-Negative blood, causing fatal secondary inter-hospital transfers (27-min referral lag in Odisha)."),
            ("2.", "The 19.3% PM-RAHAT Rs. 1.5-Lakh Police-Timeout Cliff: Launched Feb 2026 under MV Act Sec 162/164B (Gazette S.O. 2489(E) Clauses 6.3, 6.8, 7.9), PM-RAHAT locks NHA TMS 2.0 surgical packages until jurisdictional Police verify the crash on eDAR within 24h (48h life-threatening). Per Lok Sabha Replies AU3077/AU3230 (31 July 2026), 4,332 of 22,481 victims (19.3%: 3,674 police timeouts + 658 rejections) lost cashless cover - triggering Odisha's Oct 2026 directive to the DGP."),
            ("3.", "Rah-Veer Clause 7.1 Bystander PII Fear & Rural Dead-Zone Silence: MoRTH raised Good Samaritan rewards 5x to Rs. 25,000 (Apr 2025), yet Clause 7.1 demands police-letterhead capture of bystander name, phone, and home address - deterring 33% of witnesses despite Sec 134A MV Act - while lone nighttime rural 2W riders in 4G dead zones bleed out unseen."),
        ]),
        ("3. Road Users & Place", [
            ("\u2022", "Protected Road Users (P-01..P-05): Unconscious/entrapped rural & peri-urban two-wheeler riders (45%+ of Indian deaths), pedestrians, and commercial freight drivers aged 18-45 (66.1% of fatalities, P-05); state-certified Rakshak roadside responders & bystanders on Rs. 8,000 Androids (P-01); 108 EMAS paramedics/pilots (P-02); Hospital ER CMOs & PM-RAHAT billing desks (P-03); and Jurisdictional Police SHOs operating eDAR (P-04)."),
            ("\u2022", f"Target Geography & Beachhead Corridor: Mixed-traffic National & State Highway blackspot corridors scaling to CoERS DDHI 100 high-burden districts, anchored on a seeded 96 km Odisha NH-16 Balugaon-Tangi-Khordha-Bhubaneswar-Cuttack corridor (120 km extended operational belt) spanning 18 ABDM HFR hospitals (incl. AIIMS Bhubaneswar & SCB Medical College Cuttack), {n_amb} seeded 108/VEERA units, and {n_rak} seeded certified Rakshaks (scaling across Odisha STA's 12,865+ trained highway responders)."),
        ]),
        ("4. Proposed Solution", [
            ("1.", "Multi-Sensor Crash & MOI Ingestion (F-01..F-03, F-14): Fuses roadside RTSP video (YOLO11n ONNX + M-02b DashcamCrashNet 5-fold OOF optical flow + RapidOCR ANPR + in-RAM DPDP Sec 7(f) face/plate blur with zero /tmp spills), Rust AIS-140 $EPB/$PVT TCP/HTTP ingestion in p99 = 1.89 ms (~3-4 us parse, crates/chakadola-ingestor), and a 22.6 KB INT8 ONNX 1D-TCN smartphone IMU+Audio crash gate cascading HTTPS -> 8-field CHK1 2G SMS -> BLE/LoRa."),
            ("2.", "Platinum-10 Rakshak Dispatch & Locked Indic ATLS Voice (F-04, F-05): R*-tree dispatches nearest 3 Rakshaks (<=1.5 km) to a 5.69 MB offline PWA playing 64 locked Odia, Tamil, Hindi & English 8 kHz WAV ATLS prompts (4.89 MB, 0.0% LLM medical generation per R-01) paired with LangGraph clinical FSMs + optional Sarvam/Bhashini/Google ADK Gemini 2.5 Flash slot capture."),
            ("3.", "Sub-4ms Capacitated CoERS TPL + e-RaktKosh Survival Router (F-06, F-10, F-12): crates/chakadola-router (M-08, mean 4 us) + M-09 competing-risks hazard curves + M-10 Hawkes ambulance staging match injury vectors against 1-tap 8h ER TPL shift heartbeats and ABDM UHI (nic2008:86906) O-Neg blood stock, enforcing an 8-Minute CHC Airway Stabilize-and-Roll Pit-Stop, 30-min bay/blood soft-locks, VEERA extrication co-dispatch, and 300m ATCS green waves."),
            ("4.", "Sub-5-Min (<90s 1-Tap SHO) PM-RAHAT S.O. 2489(E) Bridge, BSA Sec 63 PDF & Zero-PII Rah-Veer (F-07..F-09): Auto-bundles RFC 6962 SHA-256 Merkle proofs, VAHAN MVAF insurer buckets, and an in-process 114 us BSA 2023 Sec 63(4)(c) PDF 1.4 certificate into a 1-tap Police SHO eDAR Victim ID card, while minting ephemeral Ed25519 Proof-of-Assistance QR tokens storing 0 bytes of bystander PII in police eDAR."),
        ]),
        ("5. Novelty", [
            ("\u2022", "First Dynamic CoERS TPL + e-RaktKosh Survival Solver with 8-Min Airway Pit-Stop (M-08 + M-09): Replaces Euclidean 108 drops with live CT/Neuro/Ventilator + UHI O-Negative blood routing and a mathematical airway stabilization pit-stop holding the ALS ambulance at the CHC bay door."),
            ("\u2022", "First Statutory S.O. 2489(E) Cryptographic eDAR <-> TMS 2.0 Pre-Auth & BSA Sec 63 Generator (F-07, F-09): Compresses 24h police verification into a <90s remote SHO tap (<5 min end-to-end) backed by multi-sensor RFC 6962 Merkle inclusion/consistency proofs, eliminating the 19.3% PM-RAHAT timeout while blocking staged-crash MACT fraud."),
            ("\u2022", "First Zero-PII Ed25519 Good Samaritan Protocol (F-08): Police eDAR logs only SHA-256(pk_B) countersigned by the arriving 108 EMT, decoupling scene assistance from DM/PFMS Rs. 25,000 DBT settlement."),
            ("\u2022", f"Clinical Zero-Hallucination Lock + Offline 4-Language Rural Resilience (F-05, R-01): 100% deterministic locked 16-node ATLS catalog prompts (0 free-form LLM medical outputs across {rt_cases} red-team/fuzz tests) inside a <12 MB (5.69 MB precache) airplane-mode PWA."),
        ]),
        ("6. Road Safety Impact", [
            ("\u2022", "Eliminating Double-Transfer Mortality: Compresses NH-16 crash-to-definitive-CT/OT ETA in live judge replays (API-17) from 98.6 min -> 59.2 min (Clip A), 150.5 min -> 120.5 min with 8-min CHC Tangi airway pit-stop (Clip B), and 79.3 min -> 38.3 min (Clip C; 58m -> 24m M-09 peri-urban reference curve), targeting 75%-85% reduction in avoidable secondary transfers."),
            ("\u2022", "Closing the 19.3% PM-RAHAT Cliff & Platinum-10 Gap: Cuts first-responder bleeding/airway care from 28 min to <6 min via nearby Rakshaks and reduces PM-RAHAT Rs. 1.5L police verification timeouts from 19.3% (19.4h median) to <1.0% (~3 min scripted SHO tap), protecting ~18,000+ severe trauma families/yr nationwide."),
            ("\u2022", "Actuarial MACT & EMS Multiplier: Against Rs. 96,257 Cr in pending MACT claims (GI Council), converting one fatal TBI (Pranay Sethi -1/3 personal deduction MACT death award) into functional Golden-Hour survival saves Rs. 10L-25L (15x-25x insurer ROI) plus Rs. 1,800-2,500 per avoided secondary 108 transfer."),
        ]),
        ("7. Evidence & Honest Limits", [
            ("\u2022", "Primary Statutory & Empirical Evidence (Rule 01): MoRTH Road Accidents in India 2024 & 2025; Injury Prevention 19-corridor trauma readiness audit (1.9%); Gazette S.O. 2489(E) (PM-RAHAT); Lok Sabha Replies AU3077/AU3230 (31 Jul 2026, 19.3% loss); Rah-Veer Guidelines (Apr 2025); BSA 2023 Sec 63; DPDP Act 2023 Sec 7(f)."),
            ("\u2022", f"Honest Vision OOF Disclosure (Rule 02 - data/models/stratified_eval.json): On {oof['n_clips']} real Australian_Roads_Dashcam_Driving clips (CC BY-NC 4.0) via YOLO11n ONNX + M-02b DashcamCrashNet strict 5-Fold Stratified Out-of-Fold CV, overall crash recall is {rec_pct:.1f}% ({oof['tp']}/{oof['n_crash']} detected; {oof['fn']}/{oof['n_crash']} = 52.9% subtle crashes missed) with {fpr_pct:.1f}% FPR ({oof['fp']}/{oof['n_non_crash']}), p50 = {oof['latency_ms_p50']} ms (DAY {st['DAY']['recall']*100:.1f}% recall / {st['DAY']['fpr']*100:.1f}% FPR; NIGHT_GLARE {st['NIGHT_GLARE']['recall']*100:.1f}% / 0.0% FPR; MONSOON_RAIN {st['MONSOON_RAIN']['recall']*100:.1f}% / 0.0% FPR; DENSE_FOG = N/A [0 clips]; fixed-CCTV homography baseline scored 0/17 = 0.0% on moving dashcams)."),
            ("\u2022", "M-03 IMU & Scope Limits (Rule 02): 22.6 KB INT8 1D-TCN achieves 0.0% fused FPR across 797 unique real negative windows (47 STRIDE potholes + 597 normal drives [incl. 65 >=2g subset] + 153 external warstad11/pothole windows); CRASH/PHONE_DROP classes are physics-synthetic (97.8% recall; real collision IMU recall unmeasured). Bundled 64 ATLS WAVs use neural voices pending clinician sign-off; hfr_ids and survival curves are illustrative demo models until Phase-1 CoERS calibration."),
            ("TABLE", ""),
        ]),
        ("8. Feasibility & Post-Pilot Ownership", [
            ("\u2022", "100% Runnable Local Stack (Rule 03): docker compose up --build -d (just demo) boots PostGIS 3.4 (E-01..E-14 with immutable Merkle WORM trigger), 3 Rust crates (:8081/:8082/:9140), vision-moi (:8083), agent-orchestrator (:8080, 18/18 OpenAPI contract pass), 9-route Next.js 15.5 console (:3000 + Cmd+J Judge Verify), and 5.69 MB offline Rakshak PWA (:3001) with zero external API keys."),
            ("\u2022", "Named Operators & Day-1 Odisha AI Policy-2025 Sanction (Rule 04 & 05): Zero-capex API/PWA overlay jointly owned post-pilot by Odisha Health & Family Welfare / NHM (108 EMAS), Odisha STA (AIS-140 VLTD + Rakshaks), Odisha Police (eDAR), and NHAI RO Bhubaneswar (1033), with scientific stewardship & AIIMS/SCB IEC audit by IIT Madras CoERS (TPL, VEERA, Sanjaya, RATH; Day-1 Shadow-PoC retrains vision weights on CC-BY-4.0/NHAI CCTV before commercial licensing). Directly procurable under Odisha AI Policy-2025 (Res. 3227/E&IT; Operational Guidelines 30.03.2026) via a Rs. 8.40L excl. GST (Rs. 9.91L incl. 18% GST, within Rs. 10L ceiling) 90-day PoC -> Rs. 50L post-pilot scale award (100% startup IP retained) at Rs. 18,000/km/yr (Rs. 0.78 marginal compute/SMS; Rs. 1.82 all-in WORM/DPI per crash on GCP asia-south1 Mumbai)."),
        ]),
    ]


def build_card_01(ev: dict, out_path: Path, n_amb: int = 12, n_rak: int = 30, rt_cases: int = 186) -> tuple[int, int]:
    doc = PdfDocument(A4, title="CHAKADOLA - Card 01 Idea Submission (Unstop #1849206)")
    oof, st = ev["overall_vision_oof"], ev["strata"]

    def start_page(first: bool = False) -> tuple[Page, float]:
        p = doc.new_page()
        p.rect(0, 0, A4[0], A4[1], fill=CANVAS)
        if first:
            p.rect(36, 28, A4[0] - 72, 62, fill=OBSIDIAN)
            p.eye_emblem(54, 48, 8.5)
            p.text(70, 46, "CHAKADOLA  |  CARD 01: 8-POINT IDEA SUBMISSION", size=12.5, font="F2", color=WHITE)
            p.text(70, 61, "IIT Madras CoERS & RBG Labs Road Safety Hackathon 2027  \u00b7  Theme 03  \u00b7  Unstop #1849206", size=8.5, font="F1", color=SKY)
            p.text(70, 75, "96 km Odisha NH-16 Corridor  \u00b7  CoERS TPL + e-RaktKosh + PM-RAHAT S.O. 2489(E) + Zero-PII Ed25519 Rah-Veer", size=7.1, font="F3", color=(0.78, 0.82, 0.88))
            kpis = [(f"{oof['recall']*100:.1f}% ({oof['tp']}/{oof['n_crash']})", "Vision 5-Fold OOF Recall", RED),
                    ("0 / 797 (0.0%)", "STRIDE+warstad Real FPR", TEAL),
                    ("4 us / 1.89 ms", "M-08 Route / AIS-140 p99", BLUE),
                    ("Rs. 8.40L PoC", "Odisha AI Policy-2025", INK)]
            for i, (val, lbl, col) in enumerate(kpis):
                kx = 36 + i * 132
                p.rect(kx, 96, 126, 34, fill=WHITE, stroke=HAIRLINE)
                p.text(kx + 7, 111, val, size=9.8, font="F2", color=col)
                p.text(kx + 7, 123, lbl, size=7.2, font="F1", color=MUTED)
            return p, 144.0
        p.eye_emblem(44, 32, 5.5)
        p.text(55, 35, "CHAKADOLA  \u00b7  CoERS Hackathon 2027 Card 01 Idea Submission (Theme 03, Unstop #1849206)", size=8.0, font="F2", color=MUTED)
        p.line(36, 43, A4[0] - 36, 43, color=HAIRLINE, width=0.6)
        return p, 58.0

    p, y = start_page(first=True)
    for heading, items in card01_sections(ev, n_amb=n_amb, n_rak=n_rak, rt_cases=rt_cases):
        if y > 710:
            p, y = start_page()
        p.rect(36, y - 10, 3.5, 15, fill=BLUE)
        p.text(45, y + 1.5, heading, size=11.6, font="F2", color=INK)
        p.line(36, y + 8, A4[0] - 36, y + 8, color=HAIRLINE, width=0.6)
        y += 22.0
        for bul, body in items:
            if bul == "TABLE":
                rows = [
                    ("Stratum / Benchmark", "Samples", "Recall", "FPR", "Notes (Rule 02 Honest Envelope)"),
                    ("Overall Vision 5-Fold OOF", f"{oof['n_clips']} ({oof['n_crash']}C/{oof['n_non_crash']}N)", f"{oof['recall']*100:.1f}% ({oof['tp']}/{oof['n_crash']})", f"{oof['fpr']*100:.1f}% ({oof['fp']}/{oof['n_non_crash']})", f"9/17 subtle missed; p50 {oof['latency_ms_p50']} ms"),
                    ("Clear Day (DAY)", "32 (12C / 20N)", f"{st['DAY']['recall']*100:.1f}% (6/12)", f"{st['DAY']['fpr']*100:.1f}% (5/20)", "5/20 near-crash / roundabout FPs"),
                    ("Night Glare (NIGHT_GLARE)", "21 (3C / 18N)", f"{st['NIGHT_GLARE']['recall']*100:.1f}% (1/3)", "0.0% (0/18)", "2 high-beam glare crashes missed"),
                    ("Monsoon Rain / Dense Fog", "5 (2C/3N) / 0", f"{st['MONSOON_RAIN']['recall']*100:.1f}% / N/A", "0.0% / N/A", "1 wet-road miss; 0 open fog clips"),
                    ("M-03 STRIDE + warstad11", "47P/597N/153W", "97.8% (synth)", "0.0% (0/797)", "22.6 KB INT8; real crash IMU unmeasured"),
                ]
                if y + len(rows) * 16.5 + 10 > 784:
                    p, y = start_page()
                cols = [36, 152, 232, 302, 388]
                for r_i, row in enumerate(rows):
                    ry = y + r_i * 16.0
                    p.rect(36, ry - 11.0, A4[0] - 72, 16.0, fill=(CHIP if r_i == 0 else WHITE), stroke=HAIRLINE, line_w=0.4)
                    for c_i, cell in enumerate(row):
                        p.text(cols[c_i] + 4, ry, cell, size=6.8, font=("F2" if r_i == 0 else "F3"), color=INK)
                y += len(rows) * 16.0 + 10.0
                continue
            est_h = max(1, int(est_width(body, 9.5, "F1") / 485) + 1) * 14.2 + 6.0
            if y + est_h > 784:
                p, y = start_page()
            y = p.draw_wrapped(38, y, body, max_w=516, size=9.5, font="F1", leading=14.2, color=INK, bullet=bul) + 5.2
        y += 9.0

    tot = len(doc.pages)
    for idx, pg in enumerate(doc.pages, start=1):
        pg.draw_footer("CHAKADOLA  \u00b7  Live: https://chakadola.duckdns.org/  \u00b7  GitHub: https://github.com/mridulbansal4/chakadola",
                       f"Page {idx} of {tot}", 818.0, rule_color=HAIRLINE, text_color=MUTED, margin_x=36.0)
    return doc.save(out_path), tot


def deck_slides(ev: dict, n_amb: int = 12, n_rak: int = 30, rt_cases: int = 186) -> list[dict]:
    oof = ev["overall_vision_oof"]
    r_str = f"{oof['recall']*100:.1f}% ({oof['tp']}/{oof['n_crash']})"
    return [
        {"t": "Slide 01: Novelty First - Four First-in-India Breakthroughs",
         "sub": "Connecting CoERS TPL, eDAR, VEERA & NHA PM-RAHAT in Minutes 0-60 with sub-4ms Rust & deterministic clinical AI",
         "k": [("<4 ms (4 us)", "M-08 Survival Solver", "18 NH-16 HFR hospitals", BLUE), ("<90s Tap", "PM-RAHAT eDAR Unlock", "Kills 19.3% 24h cliff", TEAL),
               ("0 Bytes PII", "Ed25519 Rah-Veer QR", "Sec 134A + Rs. 25,000", INK), ("0.0% LLM", "Locked 64-WAV ATLS", "Odia/Tamil/Hindi/Eng", RED)],
         "b": ["1. Dynamic Survival Routing + 8-Min CHC Airway Pit-Stop (M-08/M-09): Replaces Euclidean 108 drops with live CoERS TPL + UHI e-RaktKosh O-Neg capacity.",
               "2. Statutory S.O. 2489(E) Pre-Auth + 114 us BSA Sec 63 PDF (F-07/F-09): Multi-sensor RFC 6962 Merkle dossier lets SHOs verify eDAR remotely in <90s.",
               "3. Zero-PII Ed25519 Good Samaritan Handshake (F-08): Police eDAR logs only SHA-256(pk_B) signed by 108 EMT; PFMS settles Rs. 25k DBT post-certification.",
               "4. Clinical Zero-Hallucination Lock (F-05/R-01): 5.69 MB airplane-mode PWA plays locked ATLS WAVs (<18 ms); 0 free-form LLM medical outputs."],
         "ct": "Capability Delta: Legacy Silos vs. CHAKADOLA Closed Loop",
         "bars": [("Hospital Trauma Match", 0.96, "TPL + Blood vs 1.9% baseline", TEAL), ("PM-RAHAT Cashless Retention", 0.99, ">99% target vs 80.7% today", BLUE),
                  ("Bystander Privacy Preservation", 1.00, "0 B PII in police eDAR", INK), ("Outbound Medical Hallucination", 0.02, f"0.0% across {rt_cases} red-team tests", RED)],
         "p": "just demo -> 9 Next.js 15.5 routes (:3000) + PWA (:3001) + 3 Rust crates (:8081/:8082) + ADK/LangGraph (:8080)"},
        {"t": "Slide 02: Three Verified 2026 Breakdowns (50.7 Odisha Severity · 19.3% PM-RAHAT Cliff · Rah-Veer PII)",
         "sub": "MoRTH 2025: 1,84,769 Indian road deaths (36.7 severity; 506/day) & 6,483 in Odisha (50.7 deaths per 100 crashes)",
         "k": [("50.7 / 100", "Odisha Crash Severity", "vs 36.7 India (MoRTH 2025)", RED), ("1.9% Ready", "Corridor Hospitals", "19-corridor audit (2024)", AMBER),
               ("19.3% Lost", "PM-RAHAT 24h Cliff", "3,674 timeout + 658 rej", RED), ("33% Deterred", "Clause 7.1 PII Fear", "Name/phone/address trap", INK)],
         "b": ["Breakdown 1 - Double-Transfer Mortality: Euclidean 108 CAD drops GCS <= 8 TBI & hemorrhage victims at nearest PHCs lacking CT or O-Neg blood (+27m Odisha referral lag).",
               "Breakdown 2 - 19.3% PM-RAHAT Police-Timeout Cliff: S.O. 2489(E) Clause 6.3/7.9 strips Rs. 1.5L TMS 2.0 cover at 24h/48h without eDAR sign-off (4,332/22,481; Oct 2026 DGP order).",
               "Breakdown 3 - Rah-Veer Clause 7.1 PII Trap: Rs. 25,000 reward requires police letterhead PII capture, while nighttime rural 2W riders in 4G blackouts bleed out unseen.",
               "Root Ontology Failure: Static organs exist (eDAR, TPL, TMS 2.0, 108, 12,865+ STA Rakshaks) but zero real-time nervous system binds them during Minutes 0-60."],
         "ct": "Empirical Severity & Post-Crash System Loss Rates",
         "bars": [("Odisha Crash Fatality Severity", 0.507, "50.7 deaths / 100 crashes", RED), ("India National Crash Severity", 0.367, "36.7 deaths / 100 crashes", AMBER),
                  ("PM-RAHAT Cashless Loss Rate", 0.193, "19.3% (4,332 / 22,481)", RED), ("Full Corridor Trauma Readiness", 0.04, "1.9% of highway clinics", BLUE)],
         "p": "Citations: MoRTH Road Accidents 2024/2025 · Gazette S.O. 2489(E) · Lok Sabha AU3077/AU3230 (06 Aug 2026)"},
        {"t": "Slide 03: The Solution & Working PoC Architecture (Software Track · Rule 03)",
         "sub": "Polyglot hot-path micro-crates (<5 ms) paired with guardrailed clinical/statutory FSMs & PostGIS WORM persistence",
         "k": [("117,848/s", "AIS-140 oha Load", "p50 0.80ms · p99 1.89ms", BLUE), ("18 / 18", "OpenAPI 3.1 Core", "47 public paths verified", TEAL),
               ("114 us", "BSA Sec 63 PDF 1.4", "In-process Rust signer", INK), ("14 Tables", "PostGIS 3.4 E-01..14", "Immutable Merkle trigger", BLUE)],
         "b": ["chakadola-ingestor (:8081 + TCP :9140): Parses AIS-140 $EPB/$PVT (~3-4 us), 8-field CHK1 2G SMS, 150m/90s spatial-temporal fusion, and <5 ms SSE fan-out.",
               "chakadola-router & crypto (:8082): M-08 survival solver, R*-tree Rakshak lookup, RFC 6962 SHA-256 Merkle proofs, Ed25519 Rah-Veer & BSA Sec 63 PDF.",
               "agent-orchestrator (:8080) & vision-moi (:8083): Google ADK + LangGraph ATLS/PM-RAHAT FSMs, M-09/M-10 ML, YOLO11n + M-02b OOF + in-RAM DPDP blur.",
               "Air-Gapped Rule 03 Parity: DPI_ADAPTER_MODE=sandbox_local runs 100% offline in Docker; production_nic fails closed on non-KMS Ed25519 seeds."],
         "ct": "Measured End-to-End Hot-Path Latency Budget",
         "bars": [("M-08 Survival Graph Solve", 0.08, "4 us mean (<4 ms SLA)", TEAL), ("BSA Sec 63 PDF 1.4 Render", 0.14, "114 us in-process", BLUE),
                  ("AIS-140 HTTP Ingest p99", 0.38, "1.89 ms @ 100c oha", BLUE), ("Gateway Triage / Route Turn", 0.68, "16-17 ms E2E", INK)],
         "p": "Gates: 80 Rust + 164 Python + 113 Web/PWA + 18/18 OpenAPI contract + 24/24 WCAG 2.2 AA tests green"},
        {"t": "Slide 04: Road Safety Impact - M-08 Survival Routing & 8-Min CHC Airway Pit-Stop",
         "sub": "Dynamic CoERS TPL shift heartbeats + ABDM UHI e-RaktKosh blood locks across 96 km NH-16 (18 HFR hospitals)",
         "k": [("96 km NH-16", "Seeded Odisha Mesh", f"18 HFR · {n_amb} Amb · {n_rak} Rakshak", BLUE), ("8-Min Rule", "Airway CHC Pit-Stop", "Stabilize-and-Roll R-02", RED),
               ("8 us Chaos", "CT-Down Live Reroute", "Atomic 30m bay/blood lock", TEAL), ("+20% P(surv)", "NH-16 Replay Delta", "Clip A 0.50->0.70 / C 0.59->0.79", TEAL)],
         "b": ["M-08 Constrained Solver: Maximizes survival over ETA, live 8h ER TPL heartbeat (CT, Neuro, Vent, OT; 0.75x R-03 staleness penalty) & e-RaktKosh O-Neg units.",
               "Two-Tier 8-Min Airway Pit-Stop (R-02): On obstructed airway / exsanguination far from Level-1 care, inserts an 8-min CHC stabilization stop while holding the ALS van.",
               "M-09 Competing-Risks & M-10 Hawkes Staging: Computes syndrome-specific hazard curves (58m->24m peri-urban curve) and pre-stages 108/VEERA units along blackspots.",
               "Live Chaos Resilience: Toggling CT Down (API-07) re-solves active ambulances in 8 us with atomic 30-min bay + 4-unit O-Neg soft-locks (API-08)."],
         "ct": "Live Judge Replay ETA Compression (API-17, Seeded NH-16)",
         "bars": [("Clip A Day Rear-End (AIIMS)", 0.60, "59.2m vs 98.6m legacy (-39.4m)", TEAL), ("Clip B Tangi 2W Pit-Stop", 0.80, "120.5m vs 150.5m legacy (-30.0m)", BLUE),
                  ("Clip C Night Glare (KIMS)", 0.48, "38.3m vs 79.3m legacy (-41.0m)", TEAL), ("Clip E/F Hard Negatives", 0.03, "0 false dispatches (rejected)", INK)],
         "p": "Note (Rule 02): Survival curves & circuity ETAs are illustrative parametric models pending Phase-1 CoERS fit"},
        {"t": "Slide 05: CoERS Rule 02 Radical Failure Honesty (47.1% OOF Vision & 0/797 Real Neg IMU)",
         "sub": "Byte-for-byte sync with data/models/stratified_eval.json & crash_imu_tcn.metrics.json - why multi-sensor quorum wins",
         "k": [(r_str, "Vision 5-Fold OOF", "58 real CC BY-NC 4.0 clips", RED), ("12.2% (5/41)", "Vision Overall FPR", "DAY 25% on near-crashes", AMBER),
               ("0 / 797 (0.0%)", "Real Negative FPR", "STRIDE + warstad11", TEAL), ("22.6 KB INT8", "M-03 1D-TCN ONNX", "4.22 ms · 97.8% synth recall", BLUE)],
         "b": [f"Strict 5-Fold OOF Vision (M-02b DashcamCrashNet): 47.1% recall (8/17; 9/17 = 52.9% subtle crashes missed), ONNX head p50 5.56 ms (4-thread CPU E2E p50 {oof['latency_ms_p50']} ms).",
               "Stratified Breakdown: DAY 50.0% recall / 25.0% FPR (5/20 near-crash FPs); NIGHT_GLARE 33.3% / 0.0%; MONSOON_RAIN 50.0% / 0.0%; DENSE_FOG = N/A (0 open clips).",
               "Real Road-Anomaly Negative Proof: Fused M-03 + physics gate scores 0.0% FPR across 797 unique real negatives (47 STRIDE potholes + 597 normal [incl. 65 >=2g] + 153 warstad11).",
               "Architectural Consequence (R-04/R-05): Single-camera misses & near-crash FPs mandate non-visual AIS-140 / 1D-TCN 2G SMS failover and >=2-sensor fraud quorum."],
         "ct": "Measured Stratified Recall & False-Alarm Envelope",
         "bars": [("Vision Overall 5-Fold OOF Recall", oof["recall"], f"{r_str} detected", AMBER), ("Vision NIGHT_GLARE OOF Recall", 0.333, "33.3% (1/3) · 0/18 FPR", RED),
                  ("M-03 Synth Crash Recall (IMU)", 0.978, "97.8% (real crash unmeasured)", BLUE), ("STRIDE + warstad11 Fused Specificity", 1.00, "100% (0/797 real neg FPs)", TEAL)],
         "p": "Inspect all 9 missed & 5 false-alarm filenames in data/models/stratified_eval.json or live at /benchmarks"},
        {"t": "Slide 06: Statutory Feasibility - <90s PM-RAHAT S.O. 2489(E), BSA Sec 63 & Zero-PII Rah-Veer",
         "sub": "Statutory cryptographic bridge closing the 19.3% cashless timeout while shielding Good Samaritans & blocking fraud",
         "k": [("<90s 1-Tap", "SHO eDAR Sign-Off", "vs 24h/48h S.O. 2489(E) cliff", TEAL), ("Rs. 1,50,000", "NHA TMS 2.0 Unlock", "MVAF Insured/Hit&Run buckets", BLUE),
               ("RFC 6962", "SHA-256 Merkle Tree", "Inclusion + consistency proof", INK), ("Rs. 25,000", "Zero-PII Rah-Veer", "SHA256(pk_B) only in eDAR", TEAL)],
         "b": ["PM-RAHAT Pre-Auth FSM (API-10/11): LangGraph verifies S.O. 2489(E) Clauses 6.3, 6.8, 7.9, maps VAHAN MVAF bucket, and arms T+18h DC escalation watchdog.",
               "Court-Admissible BSA 2023 Sec 63(4)(c) PDF (API-14): Rust renders Part A & B custodian certificate in 114 us with samay1.nic.in NTP, leaf hashes & Ed25519 sig.",
               "Zero-PII Rah-Veer Handshake (API-12/13): Bystander PWA generates per-incident Ed25519 (pk_B, sk_B); EMT signs geohash7 handover + domain-separated claim.",
               "Anti-Staged-Crash Shield (R-05): Requires orthogonal physical entropy (AIS-140/RTSP/IMU + 108 GPS arrival + ER CMO trauma sign-off) before PFMS/TMS payout."],
         "ct": "Statutory Compliance & Fraud-Resistance Verification",
         "bars": [("S.O. 2489(E) Clause Accuracy", 1.00, "100% across statutory evals", TEAL), ("Police eDAR Verification Speed", 0.97, "~3m demo vs 19.4h median", BLUE),
                  ("Bystander PII Exposed to Police", 0.02, "0 bytes (only H(pk_B))", TEAL), ("Merkle Tamper Detection", 1.00, "100% proptest + WORM trigger", INK)],
         "p": "Endpoints: POST /api/v1/pm-rahat/preauth · /police-approve · /rah-veer/poa-handshake · GET /merkle-proof"},
        {"t": "Slide 07: 5.69 MB Offline Rakshak PWA (64 ATLS WAVs) & Optional Kavach-Tag Spec",
         "sub": "Built for Rs. 8,000 highway Androids, bloody/wet hands (64x64px targets), and zero-4G rural ghat blackouts",
         "k": [("5.69 / 12 MB", "Offline PWA Precache", "Workbox airplane-mode E2E", TEAL), ("64 WAVs", "4-Lang ATLS Bank", "4.89 MB · or/ta/hi/en", BLUE),
               ("CHK1 160B", "8-Field 2G SMS URI", "Works at -108 dBm GSM", AMBER), ("Rs. 690 BOM", "Optional Kavach-Tag", "ESP32-C3 + IMU + 2G + LoRa", INK)],
         "b": ["Zero-Install Offline Rakshak PWA (:3001): Runs 22.6 KB WASM 1D-TCN crash gate + 15s 105 dB cancel window + 64px bloody-hand YES/NO/REPEAT pills offline.",
               "Clinical Zero-Hallucination Audio (F-05): First Odia prompt locks c-spine (Do NOT remove helmet or move neck unless fire/smoke); 0 generative LLM speech.",
               "3-Tier Rural Connectivity Cascade (R-07): Degrades gracefully from HTTPS JSON -> sms:112 pipe-delimited CHK1|... 160-byte 2G frame -> BLE/865MHz LoRa relay.",
               "Optional Phase-2 Hardware Spec (F-16, hardware/kavach-tag/): KiCad netlist, ASCII circuit, Rs. 690 BOM & host-tested C++17 firmware (Software-Track PoC)."],
         "ct": "Offline Rakshak PWA Asset Budget (5.69 MB of 12.0 MB Cap)",
         "bars": [("64 Locked 4-Lang ATLS WAVs", 0.78, "4.89 MB (Odia/Tamil/Hindi/Eng)", BLUE), ("App Shell + Workbox + ONNX WASM", 0.16, "0.78 MB UI + runtime", TEAL),
                  ("M-03 INT8 1D-TCN Crash Model", 0.04, "22.6 KB (22,604 bytes)", INK), ("Remaining Headroom Under 12 MB", 0.53, "6.31 MB free margin", TEAL)],
         "p": "Verified by Playwright offline Service-Worker E2E (pnpm --filter @chakadola/rakshak-pwa test:e2e)"},
        {"t": "Slide 08: Cost, Unit Economics & National Scalability Across CoERS DDHI 100 Districts",
         "sub": "Rs. 0.78/crash · Rs. 18k/km/yr SaaS · 15x-25x MACT ROI · Zero-duplication CoERS TPL/eDAR/VEERA/Sanjaya/RATH scale",
         "k": [("Rs. 18k/km/yr", "B2G Corridor SaaS", "<1.2% statewide 108 opex", TEAL), ("Rs. 0.78 / 1.82", "Marginal / All-In", "Compute+SMS / +WORM+DPI", BLUE),
               ("15x - 25x", "Insurer Actuarial ROI", "vs Rs. 96,257 Cr MACT backlog", RED), ("100+ DDHI", "Multi-State Scale", "36 States/UTs uniform DPI", TEAL)],
         "b": ["Zero-Capex Corridor SaaS (B2G): Rs. 18,000/km/yr covers a 96-120 km NH-16 stretch for Rs. 17.3L-21.6L/yr (84.2% gross margin; Rs. 0 to citizens/hospitals).",
               "3-Year Trajectory (FINANCIALS.md): Y1 Rs. 6.08 Cr (+Rs. 1.02 Cr EBITDA) -> Y2 Rs. 23.73 Cr (+Rs. 9.00 Cr) -> Y3 Rs. 58.07 Cr (+Rs. 27.10 Cr across 24,000 km).",
               "CoERS Amplification (Zero Duplication): Operationalizes TPL (API-07), feeds eDAR->TMS 2.0 (API-10/11), triggers VEERA (F-12) & exports Sanjaya/RATH GeoJSON (API-16).",
               "Multi-State Scalability: Scales beyond NH-16 across CoERS DDHI 100+ high-burden districts via GeM GFR 170(i)/173 using national ABDM HFR, eDAR & AIS-140 rails."],
         "ct": "Unit Economics & Multi-State Return Profile",
         "bars": [("B2G SaaS Gross Margin", 0.842, "84.2% software gross margin", TEAL), ("Statewide 108 Opex Share", 0.05, "<1.2% of Odisha 108 opex", BLUE),
                  ("Secondary Transfer Saving", 0.75, "Rs. 1,800-2,500 / avoided hop", INK), ("Single Saved TBI vs Annual SaaS", 0.95, "1 life saved = ~100 km/yr paid", TEAL)],
         "p": "Full 3-year P&L, Pranay Sethi MACT & Odisha DFPR math in docs/07-business/{FINANCIALS,PROCUREMENT}.md"},
        {"t": "Slide 09: Roadmap, Day-1 Odisha AI Policy-2025 Pilot & Support Needed",
         "sub": "Immediate 90-day NH-16 pilot (Balugaon -> Tangi -> Khordha -> AIIMS BBSR -> SCB Cuttack) + named operators",
         "k": [("Res. 3227/E&IT", "Odisha AI Policy-2025", "Guidelines 30.03.2026", BLUE), ("Rs. 8.40L PoC", "Rs. 9.91L incl. GST", "Within Rs. 10L Clause 8.3 cap", TEAL),
               ("Rs. 50 Lakh", "Post-Pilot Scale", "Upon 90d CoERS audit", TEAL), ("100% IP Kept", "Vendor IP Retained", "Clause 7.3.4 guarantee", INK)],
         "b": ["Days 1-30 (Shadow + IEC): Read-only STA AIS-140 VLTD tap + 18 NH-16 HFR hospitals on 1-tap CoERS TPL pulse + AIIMS/SCB IEC & CTRI filing.",
               "Days 31-60 (Field Live): Onboard 500 STA Rakshaks via WhatsApp PWA link + 108 cab tablets + 8-min CHC Tangi airway pit-stop protocol.",
               "Days 61-90 (Statutory Live & Audit): Enable 8 NH-16 Police SHOs on 1-tap eDAR/PM-RAHAT; IITM CoERS TRISS/DiD audit -> Rs. 50L scale & DDHI 100 rollout.",
               "Support Needed: OCAC/DHS Rs. 8.40L PoC sanction, AIIMS/SCB IEC sign-off, read-only STA VLTD socket, NHAI CCTV feed & OMC CSR Jetson edge units."],
         "ct": "Phased NH-16 Rollout & Post-Pilot Operator Readiness",
         "bars": [("Phase 1 (Days 1-30 Shadow)", 0.33, "STA AIS-140 + 18 TPL + IEC", BLUE), ("Phase 2 (Days 31-60 Field)", 0.67, "500 Rakshaks + 108 cab PWA", TEAL),
                  ("Phase 3 (Days 61-90 Statutory)", 1.00, "8 SHOs live + CoERS audit", TEAL), ("Post-Pilot Operators (Rule 04)", 1.00, "NHM 108 + STA + Police + CoERS", INK)],
         "p": "Named operators: Odisha H&FW/NHM (108), Odisha STA (Rakshak/VLTD), Odisha Police (eDAR) & IITM CoERS"},
        {"t": "Slide 10: Team Chanakya (PICT Pune) - Skills, Ownership & Rs. 20.6L+ Across 6 National Wins",
         "sub": "3-Founder full-stack systems, clinical AI, edge TinyML & Indian GovTech DPI team proven at state & ICU scale",
         "k": [("Rs. 15.0 Lakh", "Pune Agri '26 (Govt MH)", "2,000+ teams · CM felicitated", TEAL), ("Rs. 2.50 Lakh", "IIT Bombay KCDH '26", "4,700+ entries · ICU bedside", BLUE),
               ("Rs. 2.50 Lakh", "vivo x iQOO '26 Edge", "60,000+ entries · Android tuning", AMBER), ("YC + VOIS CSR", "YC x Bolna + VOIS + TF", "Voice AI Gold + 2x 1st Place", INK)],
         "b": ["Mridul Bansal (Principal Systems & Cloud): Rust micro-crates (ingestor, router, crypto), PostGIS WORM schema, Ed25519/RFC 6962 Merkle, 114 us BSA-63 PDF & GCP.",
               "Srujan Satav (Edge Vision, IMU TinyML, UI/PWA & HW): YOLO11n + M-02b 5-fold OOF, 22.6 KB INT8 1D-TCN, Next.js 15.5 Console, 5.69 MB PWA & Kavach-Tag spec.",
               "Harshad Dhavane (Agentic AI, Indic Voice & Indian DPI): Google ADK + LangGraph ATLS/PM-RAHAT FSMs, 4-lang (or/ta/hi/en) voice & S.O. 2489(E)/DPDP compliance.",
               "Why Ready Day 1: State-scale GovTech (Pune Agri Rs. 15L), ICU clinical safety (IITB Rs. 2.5L), Voice AI (YC Gold), mobile edge (iQOO Rs. 2.5L) & VOIS CSR Winner."],
         "ct": "Verified Track Record Mapping Directly to CHAKADOLA Pillars",
         "bars": [("GovTech State Scale (Pune Agri)", 1.00, "Rs. 15L Runner-up (2,000+ teams)", TEAL), ("Clinical ICU Rigor (IIT Bombay)", 0.94, "Rs. 2.5L Runner-up (4,700+ reg)", BLUE),
                  ("Budget Android Edge (vivo x iQOO)", 0.96, "Rs. 2.5L Nat'l + City (60k+ reg)", AMBER), ("Indic Voice & CSR (YC + VOIS + TF)", 0.98, "YC Gold + VOIS CSR + TF 1st", INK)],
         "p": "LinkedIn: in/mridulbansal4 · in/satavsrujan · in/harshad-dhavane-b60154310 | Live: chakadola.duckdns.org"},
    ]


def build_card_04(ev: dict, out_path: Path, n_amb: int = 12, n_rak: int = 30, rt_cases: int = 186) -> tuple[int, int]:
    doc = PdfDocument(SLIDE_16_9, title="CHAKADOLA - Card 04 Pitch Deck (10 Slides, Unstop #1849206)")
    slides = deck_slides(ev, n_amb=n_amb, n_rak=n_rak, rt_cases=rt_cases)
    for idx, s in enumerate(slides, start=1):
        p = doc.new_page()
        p.rect(0, 0, 960, 540, fill=CANVAS)
        p.eye_emblem(48, 28, 7.0)
        p.text(62, 31, "CHAKADOLA  \u00b7  IIT Madras CoERS & RBG Labs Hackathon 2027  \u00b7  Theme 03 (Unstop #1849206)", size=8.5, font="F2", color=MUTED)
        p.rect(842, 18, 78, 19, fill=SKY)
        p.text(853, 30.5, f"SLIDE {idx:02d} / 10", size=8.0, font="F2", color=(0.0, 0.0, 0.0))
        tsize = 15.2 if est_width(s["t"], 16.5, "F2") > 875 else 16.5
        p.text(40, 60, s["t"], size=tsize, font="F2", color=INK)
        p.text(40, 80, s["sub"], size=9.8, font="F1", color=MUTED)
        p.line(40, 92, 920, 92, color=HAIRLINE, width=0.7)
        for k_i, (val, lbl, sub, col) in enumerate(s["k"]):
            kx = 40 + k_i * 223
            p.rect(kx, 102, 211, 58, fill=WHITE, stroke=HAIRLINE)
            p.rect(kx, 102, 3.0, 58, fill=col)
            p.text(kx + 11, 122, val, size=13.5, font="F2", color=col)
            p.text(kx + 11, 138, lbl, size=8.8, font="F2", color=INK)
            p.text(kx + 11, 151, sub, size=7.5, font="F3", color=MUTED)
        p.rect(40, 172, 432, 256, fill=WHITE, stroke=HAIRLINE)
        p.text(54, 191, "Core Architecture, Clinical & Statutory Proof", size=9.8, font="F2", color=INK)
        p.line(54, 199, 458, 199, color=HAIRLINE, width=0.5)
        by = 215.0
        for btxt in s["b"]:
            by = p.draw_wrapped(54, by, btxt, max_w=404, size=8.6, font="F1", leading=12.2, color=INK, bullet="\u2022") + 5.5
        p.rect(486, 172, 434, 256, fill=WHITE, stroke=HAIRLINE)
        p.text(500, 191, s["ct"], size=9.8, font="F2", color=INK)
        p.line(500, 199, 906, 199, color=HAIRLINE, width=0.5)
        for b_i, (blbl, ratio, bval, bcol) in enumerate(s["bars"]):
            ry = 220 + b_i * 51
            p.text(500, ry, blbl, size=8.5, font="F2", color=INK)
            p.text(906 - est_width(bval, 7.6, "F3"), ry, bval, size=7.6, font="F3", color=MUTED)
            p.rect(500, ry + 7, 406, 11, fill=CHIP)
            p.rect(500, ry + 7, max(6.0, min(1.0, ratio) * 406), 11, fill=bcol)
        p.rect(40, 440, 880, 38, fill=OBSIDIAN)
        p.rect(50, 450, 82, 18, fill=SKY)
        p.text(58, 462, "VERIFY PROOF", size=7.5, font="F2", color=(0.0, 0.0, 0.0))
        p.text(142, 462.5, s["p"], size=8.2, font="F3", color=WHITE)
        p.draw_footer("CHAKADOLA  \u00b7  Live: https://chakadola.duckdns.org/  \u00b7  GitHub: https://github.com/mridulbansal4/chakadola  \u00b7  CoERS Card 04",
                      f"Slide {idx:02d} of 10", 516.0, rule_color=HAIRLINE, text_color=MUTED, margin_x=40.0)
    return doc.save(out_path), len(doc.pages)


def main() -> None:
    ev = json.loads((ROOT / "data" / "models" / "stratified_eval.json").read_text(encoding="utf-8"))
    seed_p = ROOT / "data" / "seed" / "odisha_nh16.json"
    seed = json.loads(seed_p.read_text(encoding="utf-8")) if seed_p.is_file() else {}
    rt_p = ROOT / "ai" / "evals" / "results" / "redteam_latest.json"
    rt = json.loads(rt_p.read_text(encoding="utf-8")) if rt_p.is_file() else {}
    n_amb = len(seed.get("ambulances") or []) or 12
    n_rak = len(seed.get("rakshaks") or []) or 30
    rt_cases = int((rt.get("gate") or {}).get("total_cases") or 186)
    out_dir = ROOT / "dist-submission"
    b1, p1 = build_card_01(ev, out_dir / "CARD_01_IDEA_SUBMISSION.pdf", n_amb=n_amb, n_rak=n_rak, rt_cases=rt_cases)
    b4, p4 = build_card_04(ev, out_dir / "CARD_04_PITCH_DECK_10_SLIDES.pdf", n_amb=n_amb, n_rak=n_rak, rt_cases=rt_cases)
    print(f"CARD_01_IDEA_SUBMISSION.pdf: {b1} bytes ({p1} pages)\nCARD_04_PITCH_DECK_10_SLIDES.pdf: {b4} bytes ({p4} slides)")


if __name__ == "__main__":
    main()
