"""Fetch real openly licensed road-crash / traffic video data and YOLO11n ONNX weights.

Primary video source:
  qutegocentric/Australian_Roads_Dashcam_Driving (CC BY-NC 4.0)
  https://huggingface.co/datasets/qutegocentric/Australian_Roads_Dashcam_Driving
  Contains 128 real dashcam clips with video_metadata.csv:
    - 17 Crash (Day/Clear, Day/Cloudy, Day/Rain, Night/Clear; Highway, Intersection, Rural, etc.)
    - 16 Normal (Day/Clear, Day/Cloudy, Night/Clear, Night/Cloudy)
    - 75 Near Crash (incl. Day/Rain, Night/Rain, Night/Clear, Day/Clear hard negatives)

Detector weights source:
  webnn/yolo11n (Ultralytics YOLO11n COCO 80-class ONNX export, AGPL-3.0)
  https://huggingface.co/webnn/yolo11n/resolve/main/onnx/yolo11n.onnx

All raw downloads go into gitignored `ai/datasets/vision_raw/`.
Optional `--transcode-demo` writes 6 compact real clips (`clip_A.mp4`..`clip_F.mp4`)
into `data/demo_clips/` (strictly <= 22 MB) and updates `data/demo_clips/MANIFEST.json`.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import subprocess
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np

REPO_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = REPO_ROOT / "ai" / "datasets" / "vision_raw"
AUS_DIR = RAW_DIR / "australian_roads"
MODELS_RAW_DIR = RAW_DIR / "models"
MODELS_DIR = REPO_ROOT / "data" / "models"
DEMO_DIR = REPO_ROOT / "data" / "demo_clips"

AUS_BASE = "https://huggingface.co/datasets/qutegocentric/Australian_Roads_Dashcam_Driving/resolve/main"
AUS_META_URL = f"{AUS_BASE}/video_metadata.csv"
AUS_LICENSE = "CC BY-NC 4.0"
AUS_CITATION = (
    "qutegocentric/Australian_Roads_Dashcam_Driving, Hugging Face Datasets, "
    "https://huggingface.co/datasets/qutegocentric/Australian_Roads_Dashcam_Driving (CC BY-NC 4.0)"
)

YOLO_ONNX_URL = "https://huggingface.co/webnn/yolo11n/resolve/main/onnx/yolo11n.onnx"
YOLO_ONNX_FP16_URL = "https://huggingface.co/webnn/yolo11n/resolve/main/onnx/yolo11n_fp16.onnx"
YOLO_LICENSE = "AGPL-3.0 (Ultralytics YOLO11n COCO pretrained export)"

BUDGET_BYTES = 22 * 1024 * 1024  # 23,068,672 bytes

# Curated 6 demo clips covering Day highway crash, Day intersection/non-ego crash,
# Night crash, Rain crash, Rain/Night near-crash hard negative, and Day highway normal negative.
DEMO_PLAN = [
    {
        "clip_id": "A",
        "src_rel": "Crash/20260106_tUVzDyp65K4_001.mp4",
        "title": "Real daytime highway non-ego crash",
        "condition": "DAY",
        "scenario": "highway_crash",
        "is_crash": True,
        "chainage_nh": "Real dashcam (AU highway) - proxy for NH-16 daytime crash",
        "note": "Real Crash clip (Non-Ego-Centric, Day, Clear, Highway, Vehicles).",
    },
    {
        "clip_id": "B",
        "src_rel": "Crash/20260113_Zyo1DICmicY_003.mp4",
        "title": "Real daytime highway crash (2nd non-ego angle)",
        "condition": "DAY",
        "scenario": "highway_crash",
        "is_crash": True,
        "chainage_nh": "Real dashcam (AU highway) - proxy for NH-16 second crash",
        "note": (
            "Real Crash clip (Non-Ego-Centric, Day, Clear, Highway, Vehicles). "
            "No openly licensed direct-download 2W rider-ejection CCTV clip was available without auth/YouTube gates."
        ),
    },
    {
        "clip_id": "C",
        "src_rel": "Crash/20260113_Zyo1DICmicY_085.mp4",
        "title": "Real night roundabout non-ego crash",
        "condition": "NIGHT_GLARE",
        "scenario": "night_crash",
        "is_crash": True,
        "chainage_nh": "Real dashcam (AU night) - proxy for NH-16 night glare crash",
        "note": "Real Crash clip (Non-Ego-Centric, Night, Clear, Roundabouts, Vehicles).",
    },
    {
        "clip_id": "D",
        "src_rel": "Crash/20260106_tUVzDyp65K4_099.mp4",
        "title": "Real rain collision (wet road)",
        "condition": "MONSOON_RAIN",
        "scenario": "rain_crash",
        "is_crash": True,
        "chainage_nh": "Real dashcam (AU rain) - proxy for NH-16 monsoon crash",
        "note": "Real Crash clip (Ego-Centric, Day, Rain, Residential, Vehicles).",
    },
    {
        "clip_id": "E",
        "src_rel": "Near Crash/20260106_tUVzDyp65K4_000.mp4",
        "title": "Real near-crash pedestrian braking (hard negative)",
        "condition": "DAY",
        "scenario": "near_crash_negative",
        "is_crash": False,
        "chainage_nh": "Real dashcam (AU near-crash) - hard negative",
        "note": (
            "Real Near Crash hard negative (Ego-Centric, Day, Clear, Residential, Pedestrian). "
            "Replaces synthetic pothole proxy; no openly licensed CCTV pothole video was directly downloadable."
        ),
    },
    {
        "clip_id": "F",
        "src_rel": "Normal/20260113_Zyo1DICmicY_010.mp4",
        "title": "Real daytime cloudy highway traffic (normal negative)",
        "condition": "DAY",
        "scenario": "normal_traffic",
        "is_crash": False,
        "chainage_nh": "Real dashcam (AU highway normal) - hard negative",
        "note": "Real Normal clip (Ego-Centric, Day, Cloudy, Highway, Vehicles).",
    },
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download_file(url: str, dst: Path, timeout: int = 120) -> dict:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists() and dst.stat().st_size > 0:
        return {"url": url, "path": str(dst), "bytes": dst.stat().st_size, "sha256": sha256_file(dst), "cached": True}
    tmp = dst.with_suffix(dst.suffix + ".part")
    req = urllib.request.Request(url, headers={"User-Agent": "chakadola-research-fetcher/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r, tmp.open("wb") as f:
        while True:
            buf = r.read(1 << 16)
            if not buf:
                break
            f.write(buf)
    tmp.replace(dst)
    return {"url": url, "path": str(dst), "bytes": dst.stat().st_size, "sha256": sha256_file(dst), "cached": False}


def fetch_metadata() -> list[dict]:
    meta_path = AUS_DIR / "video_metadata.csv"
    download_file(AUS_META_URL, meta_path)
    text = meta_path.read_text(encoding="utf-8")
    return list(csv.DictReader(io.StringIO(text)))


def select_eval_rows(rows: list[dict]) -> list[dict]:
    """Select all 17 Crash + all 16 Normal + key Near Crash (all Rain, all Night, 8 Day) clips."""
    selected: list[dict] = []
    day_nc = 0
    for r in rows:
        cls = r["classification"]
        if cls in ("Crash", "Normal"):
            selected.append(r)
        elif cls == "Near Crash":
            if r["weather"] == "Rain" or r["time"] == "Night":
                selected.append(r)
            elif day_nc < 8:
                selected.append(r)
                day_nc += 1
    return selected


def fetch_aus_clips(rows: list[dict], workers: int = 4) -> list[dict]:
    results = []
    tasks = []
    with ThreadPoolExecutor(max_workers=workers) as ex:
        for r in rows:
            rel = f"{r['classification']}/{r['video_name']}"
            encoded = "/".join(urllib.parse.quote(p) for p in rel.split("/"))
            url = f"{AUS_BASE}/{encoded}"
            dst = AUS_DIR / rel
            tasks.append((ex.submit(download_file, url, dst), r, rel))
        for fut, r, rel in tasks:
            try:
                info = fut.result()
                info["rel"] = rel
                info["metadata"] = r
                info["license"] = AUS_LICENSE
                results.append(info)
                print(f"  [{'HIT' if info['cached'] else 'GET'}] {rel} ({info['bytes'] / 1024 / 1024:.2f} MB)")
            except (OSError, ValueError) as e:
                print(f"  [ERR] {rel}: {e}")
    return results


def fetch_yolo(copy_to_models: bool = True) -> dict:
    dst = MODELS_RAW_DIR / "yolo11n.onnx"
    info = download_file(YOLO_ONNX_URL, dst, timeout=180)
    info["license"] = YOLO_LICENSE
    print(f"  [{'HIT' if info['cached'] else 'GET'}] yolo11n.onnx ({info['bytes'] / 1024 / 1024:.2f} MB) sha256={info['sha256'][:16]}...")
    if copy_to_models:
        MODELS_DIR.mkdir(parents=True, exist_ok=True)
        out = MODELS_DIR / "yolo11n.onnx"
        if not out.exists() or sha256_file(out) != info["sha256"]:
            out.write_bytes(dst.read_bytes())
        info["installed_at"] = str(out)
    return info


def probe_video(path: Path) -> dict:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=width,height,r_frame_rate,duration,nb_frames,codec_name",
            "-of",
            "json",
            str(path),
        ],
        text=True,
    )
    data = json.loads(out)["streams"][0]
    num, den = data.get("r_frame_rate", "15/1").split("/")
    fps = float(num) / max(1.0, float(den))
    dur = float(data.get("duration") or 0.0)
    return {
        "width": int(data.get("width", 0)),
        "height": int(data.get("height", 0)),
        "fps": round(fps, 2),
        "duration_s": round(dur, 2),
        "codec": data.get("codec_name", "unknown"),
    }


def make_bg_plate(video_path: Path, plate_path: Path, n_samples: int = 20) -> str:
    cap = cv2.VideoCapture(str(video_path))
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
    idxs = np.linspace(0, max(0, total - 1), min(n_samples, total), dtype=int)
    frames = []
    for idx in idxs:
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
        ok, fr = cap.read()
        if ok:
            frames.append(fr)
    cap.release()
    if not frames:
        raise RuntimeError(f"No frames decoded from {video_path}")
    med = np.median(np.stack(frames), axis=0).astype(np.uint8)
    cv2.imwrite(str(plate_path), med)
    return sha256_file(plate_path)


def transcode_demo_clips(raw_index: dict[str, dict], crf: int = 28, max_duration_s: float = 10.0) -> dict:
    DEMO_DIR.mkdir(parents=True, exist_ok=True)
    clips_out = []
    total_bytes = 0
    for item in DEMO_PLAN:
        rel = item["src_rel"]
        src = AUS_DIR / rel
        if not src.exists():
            raise FileNotFoundError(f"Missing raw clip for demo {item['clip_id']}: {src}")
        dst = DEMO_DIR / f"clip_{item['clip_id']}.mp4"
        plate = DEMO_DIR / f"clip_{item['clip_id']}_bgplate.png"
        cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(src),
            "-t",
            str(max_duration_s),
            "-vf",
            "scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2",
            "-r",
            "15",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            str(crf),
            "-pix_fmt",
            "yuv420p",
            "-an",
            "-movflags",
            "+faststart",
            str(dst),
        ]
        subprocess.check_call(cmd)
        plate_sha = make_bg_plate(dst, plate)
        info = probe_video(dst)
        size = dst.stat().st_size
        plate_size = plate.stat().st_size
        total_bytes += size + plate_size
        raw_info = raw_index.get(rel, {})
        meta = raw_info.get("metadata", {})
        clips_out.append(
            {
                "clip_id": item["clip_id"],
                "file": dst.name,
                "sha256": sha256_file(dst),
                "bytes": size,
                "background_plate": plate.name,
                "background_plate_sha256": plate_sha,
                "background_plate_bytes": plate_size,
                "synthetic": False,
                "source_dataset": "qutegocentric/Australian_Roads_Dashcam_Driving",
                "source_url": raw_info.get("url", f"{AUS_BASE}/{urllib.parse.quote(rel)}"),
                "source_file": rel,
                "source_sha256": raw_info.get("sha256"),
                "license": AUS_LICENSE,
                "title": item["title"],
                "chainage_nh": item["chainage_nh"],
                "scenario": item["scenario"],
                "condition": item["condition"],
                "note": item["note"],
                "fps": info["fps"],
                "duration_s": info["duration_s"],
                "resolution": [info["width"], info["height"]],
                "codec": "h264 (libx264 yuv420p)",
                "ground_truth": {
                    "is_crash": item["is_crash"],
                    "source_classification": meta.get("classification"),
                    "ego": meta.get("ego"),
                    "time": meta.get("time"),
                    "weather": meta.get("weather"),
                    "location": meta.get("location"),
                    "hazard": meta.get("hazard"),
                    "synthetic": False,
                    "delta_v_kmh": None,
                    "offending_plate": None,
                    "ejection": None,
                    "rollover": None,
                },
            }
        )
        print(f"  [TRANSCODE] {dst.name}: {size / 1024 / 1024:.2f} MB + plate {plate_size / 1024:.0f} KB ({info['duration_s']}s)")

    manifest = {
        "synthetic": False,
        "dataset": "qutegocentric/Australian_Roads_Dashcam_Driving",
        "dataset_url": "https://huggingface.co/datasets/qutegocentric/Australian_Roads_Dashcam_Driving",
        "license": AUS_LICENSE,
        "citation": AUS_CITATION,
        "generator": "scripts/fetch_real_vision_data.py --transcode-demo",
        "honesty_note": (
            "All six demo clips (clip_A.mp4..clip_F.mp4) are real dashcam footage transcoded from "
            "qutegocentric/Australian_Roads_Dashcam_Driving (CC BY-NC 4.0) to 640x360 @15 fps H.264. "
            "They are real road-video clips (NOT Indian NH-16 CCTV, NOT synthetic). "
            "Ground-truth delta_v_kmh, offending_plate, ejection, and rollover labels are NOT provided "
            "in the source dataset and are therefore left null."
        ),
        "total_bytes": total_bytes,
        "budget_bytes": BUDGET_BYTES,
        "clips": clips_out,
    }
    if total_bytes > BUDGET_BYTES:
        raise RuntimeError(f"data/demo_clips/ total {total_bytes} bytes exceeds budget {BUDGET_BYTES} bytes!")
    manifest_path = DEMO_DIR / "MANIFEST.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"  [MANIFEST] {manifest_path}: total={total_bytes / 1024 / 1024:.2f} MB / {BUDGET_BYTES / 1024 / 1024:.2f} MB")
    return manifest


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--skip-yolo", action="store_true")
    ap.add_argument("--no-copy-yolo", action="store_true", help="Keep yolo11n.onnx only in ai/datasets/vision_raw/models/")
    ap.add_argument("--transcode-demo", action="store_true", help="Transcode clip_A..F into data/demo_clips/")
    ap.add_argument("--crf", type=int, default=28)
    args = ap.parse_args()

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    print("1. Fetching Australian_Roads_Dashcam_Driving metadata...")
    rows = fetch_metadata()
    selected = select_eval_rows(rows)
    print(f"   Total metadata rows={len(rows)}, selected for eval={len(selected)}")

    print("2. Fetching real dashcam clips into ai/datasets/vision_raw/australian_roads/...")
    results = fetch_aus_clips(selected, workers=args.workers)
    raw_index = {r["rel"]: r for r in results}

    yolo_info = None
    if not args.skip_yolo:
        print("3. Fetching YOLO11n ONNX weights...")
        yolo_info = fetch_yolo(copy_to_models=not args.no_copy_yolo)

    idx_path = RAW_DIR / "download_manifest.json"
    idx_path.write_text(
        json.dumps(
            {
                "dataset": "qutegocentric/Australian_Roads_Dashcam_Driving",
                "license": AUS_LICENSE,
                "citation": AUS_CITATION,
                "clip_count": len(results),
                "yolo11n_onnx": yolo_info,
                "clips": results,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"   Saved raw manifest -> {idx_path}")

    if args.transcode_demo:
        print("4. Transcoding 6 real demo clips into data/demo_clips/...")
        transcode_demo_clips(raw_index, crf=args.crf)


if __name__ == "__main__":
    main()
