"""Build the Unstop #1849206 submission bundle (TASK-42).

Output: dist-submission/
  chakadola_repo.zip   - clean `git archive` of HEAD (no node_modules/target/.venv/.env)
  README.md            - loose copy of the root README
  IDEA_CARD.md         - Card 01 8-point idea document generated from PROJECT_BRIEF/README
  SHA256SUMS.txt       - checksums of the above

Uploading to Google Drive / Unstop is a manual, human step (R-11): set the Drive link to
"Anyone with the link -> Viewer" and verify it in an incognito window.
"""

from __future__ import annotations

import hashlib
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist-submission"

IDEA_POINTS = [
    ("1. Problem", "Post-crash system breakdowns on Indian highways: double-transfer deaths from Euclidean 108 routing, "
     "PM-RAHAT cashless cover lost to eDAR police-verification timeouts, and Good Samaritans deterred by PII exposure."),
    ("2. Theme", "IIT Madras CoERS Road Safety Hackathon 2027, Theme 03: Emergency care that saves crash victims."),
    ("3. Solution", "CHAKADOLA: a plug-in nervous system that fuses roadside camera kinematics, AIS-140 SOS packets and "
     "offline smartphone signals, coaches bystanders with a locked ATLS voice protocol, routes ambulances to the first "
     "hospital with verified CT, neuro and O-negative blood (with an 8-minute airway pit-stop rule), and pre-authorises "
     "PM-RAHAT with a cryptographic evidence dossier."),
    ("4. Users", "Rakshak bystanders, 108 EMTs, ER casualty officers, police SHOs, and rural two-wheeler crash victims."),
    ("5. Technology", "Rust (axum) ingest/router/crypto, Python FastAPI + LangGraph deterministic FSMs, optional Gemini via "
     "Google ADK, OpenCV kinematics, ONNX 1D-TCN crash gate, Next.js console, offline Vite PWA, PostGIS."),
    ("6. Safety and privacy", "LLMs never generate first-aid text (locked catalog only); in-RAM face/plate blur; DPDP Sec 7(f) "
     "logging; police see only SHA-256 of the bystander's ephemeral Ed25519 key."),
    ("7. Honest limits (Rule 02)", "All accuracy numbers come from synthetic clips and traces; real-world validation on CADP/CCD "
     "and field pilots is pending. See README section 6."),
    ("8. Deployment path", "Odisha Health & IT departments, EMAS-108 operator, STA Rakshak programme, MoRTH PM-RAHAT, "
     "on GCP asia-south1 (Terraform in infra/terraform-gcp)."),
]


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def main() -> int:
    dirty = subprocess.run(["git", "status", "--porcelain"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    if dirty:
        print("warning: working tree has uncommitted changes; the zip contains HEAD only", file=sys.stderr)
    OUT.mkdir(exist_ok=True)
    zip_path = OUT / "chakadola_repo.zip"
    subprocess.run(["git", "archive", "--format=zip", "--prefix=chakadola/", "-o", str(zip_path), "HEAD"],
                   cwd=ROOT, check=True)
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    (OUT / "README.md").write_text(readme, encoding="utf-8")
    card = ["# CHAKADOLA (ଚକାଡୋଳା) — Idea Card 01", "", "Unstop #1849206 · Theme 03", ""]
    for title, body in IDEA_POINTS:
        card += [f"## {title}", "", body, ""]
    (OUT / "IDEA_CARD.md").write_text("\n".join(card), encoding="utf-8")
    assert not re.search(r"(?m)^\.env$", subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True,
                                                         text=True).stdout), ".env must never be committed"
    sums = [f"{sha256(p)}  {p.name}" for p in sorted(OUT.iterdir()) if p.name != "SHA256SUMS.txt"]
    (OUT / "SHA256SUMS.txt").write_text("\n".join(sums) + "\n", encoding="utf-8")
    size_mb = zip_path.stat().st_size / 1e6
    print(f"bundle ready in {OUT} (repo zip {size_mb:.1f} MB)")
    print("next (manual): upload to Google Drive, share 'Anyone with link -> Viewer', verify in incognito")
    return 0


if __name__ == "__main__":
    sys.exit(main())
