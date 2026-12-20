"""Build the Unstop #1849206 submission bundle (TASK-42 / TASK-53).

Output: dist-submission/
  chakadola_repo.zip   - clean `git archive` of HEAD (no node_modules/target/.venv/.env or 2400w raster bloat)
  README.md            - loose copy of the root README
  IDEA_CARD.md         - Card 01 8-point idea document aligned byte-for-byte with stratified_eval.json
  SHA256SUMS.txt       - checksums of the above

Uploading to Google Drive / Unstop is a manual, human step (R-11): set the Drive link to
"Anyone with the link -> Viewer" and verify it in an incognito window.
"""

from __future__ import annotations

import argparse
import hashlib
import re
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist-submission"
WARN_ZIP_MB = 35.0
MAX_ZIP_MB = 50.0

EXCLUDED_ZIP_PATTERNS = [
    re.compile(r"^chakadola/packages/design-tokens/brand/png/.*-2400w\.png$"),
]

FORBIDDEN_ZIP_PATTERNS = [
    re.compile(r"^chakadola/(?:.*/)?\.env(?:\.(?!example$).*)?$"),
    re.compile(r"^chakadola/ai/datasets/(?!\.gitkeep$).+"),
    re.compile(r"^chakadola/data/(?:raw|downloads|processed)/.+"),
    re.compile(r"^chakadola/(?:.*/)?(?:node_modules|target|\.venv|dist-submission)/"),
    re.compile(r"\.(?:pt|pth|ckpt|safetensors|onnx\.data)$"),
    re.compile(r"\.tfstate(?:\.|$)"),
    re.compile(r"^chakadola/packages/design-tokens/brand/png/.*-2400w\.png$"),
]

IDEA_POINTS = [
    ("1. Problem", "Post-crash system breakdowns on Indian highways: double-transfer deaths from Euclidean 108 routing, "
     "PM-RAHAT cashless cover lost to eDAR police-verification timeouts, and Good Samaritans deterred by PII exposure."),
    ("2. Theme", "IIT Madras CoERS Road Safety Hackathon 2027, Theme 03: Emergency care that saves crash victims."),
    ("3. Solution", "CHAKADOLA: a plug-in nervous system that fuses roadside camera kinematics, AIS-140 SOS packets and "
     "offline smartphone signals, coaches bystanders with a locked ATLS voice protocol, routes ambulances to the first "
     "hospital with verified CT, neuro and O-negative blood (with an 8-minute airway pit-stop rule), and pre-authorises "
     "PM-RAHAT with a cryptographic evidence dossier."),
    ("4. Users", "Rakshak bystanders, 108 EMTs, ER casualty officers, police SHOs, and rural two-wheeler crash victims."),
    ("5. Technology", "Rust (axum) ingest/router/crypto (RFC 6962 Merkle, Ed25519 Zero-PII Rah-Veer, in-process PDF 1.4 BSA Sec 63), "
     "Python FastAPI + LangGraph deterministic FSMs + M-09/M-10 trauma/staging ML, optional Gemini via Google ADK, "
     "YOLO11n ONNX + M-02b DashcamCrashNet 5-fold OOF + RapidOCR-ONNX ANPR, 22.6 KB INT8 ONNX 1D-TCN crash gate, "
     "offline 4-lang ATLS WAV bank (64 files, 4.70 MB), Next.js 16 console (8 routes + Cmd+J Judge Verify), offline Vite PWA, PostGIS."),
    ("6. Safety and privacy", "LLMs never generate first-aid text (locked catalog only); in-RAM face/plate blur with zero /tmp disk spill; "
     "DPDP Sec 7(f) logging; police see only SHA-256 of the bystander's per-incident ephemeral Ed25519 key."),
    ("7. Honest limits (Rule 02)", "Vision evaluated on 58 real Australian Roads dashcam clips (CC BY-NC 4.0, see NOTICE.md) with "
     "YOLO11n ONNX + M-02b DashcamCrashNet strict 5-Fold Stratified Out-of-Fold CV (data/models/stratified_eval.json): "
     "overall recall 47.1% (8/17 detected, 9/17 = 52.9% subtle crashes missed), overall FPR 12.2% (5/41); DAY 50.0% recall / "
     "25.0% FPR (5/20 near-crash false alarms), NIGHT_GLARE 33.3% recall / 0.0% FPR, MONSOON_RAIN 50.0% recall / 0.0% FPR, "
     "DENSE_FOG=0 (N/A), p50 1081.8 ms (uncalibrated fixed-CCTV homography baseline scored 0.0% [0/17] on moving dashcams) — "
     "directly justifying R-05 multi-sensor physical quorum. M-03 IMU (22.6 KB INT8) is hybrid (real STRIDE potholes/normal drives "
     "+ warstad11/pothole benchmark at 0.0% fused FPR; CRASH/PHONE_DROP synthetic at 97.8% recall, real crash recall unmeasured). "
     "64/64 ATLS WAVs use synthetic neural voices pending clinical review. See README section 6."),
    ("8. Deployment path", "Odisha Health & IT departments, EMAS-108 operator, STA Rakshak programme, MoRTH PM-RAHAT, "
     "on GCP asia-south1 (Terraform in infra/terraform-gcp)."),
]


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def strip_excluded_entries(zip_path: Path) -> int:
    """Remove any excluded bloat entries (such as *-2400w.png) if present in HEAD."""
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


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Package clean Unstop #1849206 submission bundle.")
    parser.add_argument(
        "--allow-dirty",
        action="store_true",
        help="Allow packaging from HEAD even when `git status --porcelain` has uncommitted/untracked files.",
    )
    args = parser.parse_args(argv)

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
        print("warning: --allow-dirty set; working tree has uncommitted changes and zip contains HEAD only",
              file=sys.stderr)

    OUT.mkdir(exist_ok=True)
    zip_path = OUT / "chakadola_repo.zip"
    subprocess.run(["git", "archive", "--format=zip", "--prefix=chakadola/", "-o", str(zip_path), "HEAD"],
                   cwd=ROOT, check=True)
    dropped = strip_excluded_entries(zip_path)
    if dropped:
        print(f"filtered {dropped} excluded high-res PNG asset(s) from {zip_path.name}")

    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    (OUT / "README.md").write_text(readme, encoding="utf-8")
    card = ["# CHAKADOLA (ଚକାଡୋଳା) — Idea Card 01", "", "Unstop #1849206 · Theme 03", ""]
    for title, body in IDEA_POINTS:
        card += [f"## {title}", "", body, ""]
    (OUT / "IDEA_CARD.md").write_text("\n".join(card), encoding="utf-8")
    assert not re.search(r"(?m)^\.env$", subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True,
                                                         text=True).stdout), ".env must never be committed"
    with zipfile.ZipFile(zip_path, "r") as zf:
        bad_entries = [
            name for name in zf.namelist()
            if any(pat.search(name) for pat in FORBIDDEN_ZIP_PATTERNS)
        ]
    if bad_entries:
        print("ERROR: forbidden files found inside chakadola_repo.zip:", file=sys.stderr)
        for name in bad_entries[:20]:
            print(f"  - {name}", file=sys.stderr)
        return 1
    size_mb = zip_path.stat().st_size / 1e6
    if size_mb > MAX_ZIP_MB:
        print(f"ERROR: {zip_path.name} is {size_mb:.2f} MB, exceeding hard limit of {MAX_ZIP_MB:.1f} MB",
              file=sys.stderr)
        return 1
    if size_mb > WARN_ZIP_MB:
        print(f"WARNING: {zip_path.name} is {size_mb:.2f} MB (above soft warning {WARN_ZIP_MB:.1f} MB)",
              file=sys.stderr)
    sums = [f"{sha256(p)}  {p.name}" for p in sorted(OUT.iterdir()) if p.name != "SHA256SUMS.txt"]
    (OUT / "SHA256SUMS.txt").write_text("\n".join(sums) + "\n", encoding="utf-8")
    print(f"bundle ready in {OUT} (repo zip {size_mb:.2f} MB, budget {MAX_ZIP_MB:.1f} MB, 0 forbidden entries)")
    print("next (manual): upload to Google Drive, share 'Anyone with link -> Viewer', verify in incognito")
    return 0


if __name__ == "__main__":
    sys.exit(main())
