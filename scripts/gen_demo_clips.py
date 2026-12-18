"""Procedurally render the 6-clip CHAKADOLA judge playlist (A..F) as SYNTHETIC MP4s.

The real CADP / CarCrashDataset / UVH-26 / Figshare clips named in
docs/04-ai/DATASETS_AND_CLIPS_MANIFEST.md section 4 need manual academic access, so these clips are
deterministic OpenCV renders that STAND IN for them (CoERS Rule 02: they are labelled synthetic everywhere).

Run (from services/vision-moi):  uv run python ../../scripts/gen_demo_clips.py
Writes data/demo_clips/clip_<ID>.mp4, clip_<ID>_bgplate.png (empty-road reference plate the always-on
edge box would have learnt) and MANIFEST.json (sha256, sizes, ground truth).
"""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

import cv2

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "vision-moi" / "src"))
from vision_moi.synth.demo import DEMO_CLIPS  # noqa: E402
from vision_moi.synth.render import render, write_mp4  # noqa: E402

OUT = ROOT / "data" / "demo_clips"
BUDGET = 22 * 1024 * 1024


def sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    seed_meta = {}
    try:
        seed = json.loads((ROOT / "data" / "seed" / "odisha_nh16.json").read_text(encoding="utf-8"))
        seed_meta = {c["clip_id"]: c for c in seed.get("demo_clips", [])}
    except (OSError, ValueError):
        pass
    clips, total = [], 0
    for cid, entry in DEMO_CLIPS.items():
        spec = entry["spec"]
        frames, truth = render(spec)
        mp4 = OUT / f"clip_{cid}.mp4"
        write_mp4(frames, mp4, spec.fps)
        plate = OUT / f"clip_{cid}_bgplate.png"
        cv2.imwrite(str(plate), truth.pop("bg_plate"), [cv2.IMWRITE_PNG_COMPRESSION, 9])
        size = mp4.stat().st_size + plate.stat().st_size
        total += size
        clips.append(dict(
            clip_id=cid, file=mp4.name, sha256=sha256(mp4), bytes=mp4.stat().st_size,
            background_plate=plate.name, background_plate_sha256=sha256(plate),
            synthetic=True, stands_in_for=entry["stands_in_for"],
            title=seed_meta.get(cid, {}).get("title"), chainage_nh=seed_meta.get(cid, {}).get("chainage_nh"),
            scenario=spec.scenario, condition=spec.condition, seed=spec.seed, fps=spec.fps,
            duration_s=spec.duration_s, resolution=[640, 360], codec="mp4v (MPEG-4 Part 2)",
            ground_truth={k: (round(v, 3) if isinstance(v, float) else v) for k, v in truth.items()
                          if k not in ("clip_id", "scenario", "condition", "seed", "fps")},
        ))
        print(f"clip {cid}: {mp4.stat().st_size / 1024:.0f} KB  truth={truth['is_crash']}")
    manifest = dict(
        synthetic=True,
        generator="scripts/gen_demo_clips.py -> services/vision-moi/src/vision_moi/synth/",
        honesty_note=("All six clips are procedurally rendered (vehicles as shaded boxes, synthetic two-line "
                      "plates in Hershey font, drawn bystander faces). They are NOT CADP / CarCrashDataset / "
                      "UVH-26 footage and any metric computed on them is a synthetic-data metric only."),
        total_bytes=total, budget_bytes=BUDGET, clips=clips,
    )
    (OUT / "MANIFEST.json").write_text(json.dumps(manifest, indent=2))
    print(f"total {total / 1024 / 1024:.2f} MB (budget 22 MB)")
    if total > BUDGET:
        raise SystemExit("demo clip budget exceeded")


if __name__ == "__main__":
    main()
