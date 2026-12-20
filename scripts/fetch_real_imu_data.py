"""Reproducibly download real open road-anomaly / driving IMU datasets into ai/datasets/imu_raw/.

Raw datasets are gitignored (NEVER committed). Run from repo root:
    python scripts/fetch_real_imu_data.py

Datasets fetched:
  1. STRIDE (Figshare DOI 10.6084/m9.figshare.25460755.v4)
     - 17 real South-Asian road anomaly sessions (9 Bump, 8 Pothole) + 6 driving behaviour sessions
       (2 Aggressive, 2 Standard, 2 Slow), Android POCO X2 @ ~80-100 Hz (Sensor Logger).
     - TotalAcceleration.csv includes gravity in m/s^2 (divide by 9.80665 -> g).
     - Gyroscope.csv is in rad/s. Column order: time, seconds_elapsed, z, y, x.
     - Note: Figshare API v2 license metadata is null; cited as public research dataset per DOI.
  2. warstad11/pothole (GitHub, CC BY-NC 4.0 for sensor data + labels)
     - 6 real drives (Austin, TX) with 12 confirmed potholes & 141 hard-negative road events.
     - sensor.csv columns: seconds_elapsed, accel_x/y/z (LINEAR accel in m/s^2, gravity removed),
       gyro_x/y/z (rad/s) @ 50 Hz effective timestamp step.
     - Used strictly as a documented secondary cross-continent benchmark (NOT mixed raw into
       gravity-including training windows without explicit documentation).
"""

from __future__ import annotations

import hashlib
import json
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "ai" / "datasets" / "imu_raw"

STRIDE_URL = "https://ndownloader.figshare.com/files/48420502"
STRIDE_ZIP_NAME = "stride_road_data.zip"
STRIDE_EXPECTED_BYTES = 93690612

WARSTAD_RAW_BASE = "https://raw.githubusercontent.com/warstad11/pothole/main"
WARSTAD_DRIVES = [f"drive_{i:02d}" for i in range(1, 7)]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "chakadola-fetch-imu/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp, dest.open("wb") as out:
        while True:
            buf = resp.read(1 << 16)
            if not buf:
                break
            out.write(buf)


def fetch_stride() -> dict:
    zip_path = OUT_DIR / STRIDE_ZIP_NAME
    if not zip_path.exists() or zip_path.stat().st_size != STRIDE_EXPECTED_BYTES:
        print(f"[STRIDE] Downloading {STRIDE_URL} -> {zip_path}")
        download(STRIDE_URL, zip_path)
    else:
        print(f"[STRIDE] Already present: {zip_path} ({zip_path.stat().st_size} bytes)")
    extract_dir = OUT_DIR / "stride"
    if not (extract_dir / "Road Data").exists():
        print(f"[STRIDE] Extracting -> {extract_dir}")
        with zipfile.ZipFile(zip_path, "r") as zf:
            zf.extractall(extract_dir)
    n_files = sum(1 for p in extract_dir.rglob("*") if p.is_file())
    return {
        "name": "STRIDE (Sensor Technologies for Road Insights and Driving Evaluation)",
        "doi": "10.6084/m9.figshare.25460755.v4",
        "source_url": STRIDE_URL,
        "archive_bytes": zip_path.stat().st_size,
        "archive_sha256": sha256_file(zip_path),
        "extracted_files": n_files,
        "units": "TotalAcceleration.csv: m/s^2 incl. gravity (cols: z,y,x); Gyroscope.csv: rad/s (cols: z,y,x)",
        "license_note": "Figshare API v2 license field is null; public academic dataset cited via DOI.",
    }


def fetch_warstad() -> dict:
    base_dir = OUT_DIR / "warstad_pothole"
    base_dir.mkdir(parents=True, exist_ok=True)
    targets = [
        ("dataset/labels.csv", base_dir / "labels.csv"),
        ("LICENSE", base_dir / "LICENSE"),
    ]
    for d in WARSTAD_DRIVES:
        targets.append((f"dataset/drives/{d}/sensor.csv", base_dir / d / "sensor.csv"))
        targets.append((f"dataset/drives/{d}/info.json", base_dir / d / "info.json"))
    total_bytes = 0
    for rel, dest in targets:
        if not dest.exists() or dest.stat().st_size == 0:
            url = f"{WARSTAD_RAW_BASE}/{rel}"
            print(f"[warstad] Downloading {url}")
            download(url, dest)
        total_bytes += dest.stat().st_size
    return {
        "name": "warstad11/pothole (Real-World Pothole Drives)",
        "source_url": "https://github.com/warstad11/pothole",
        "license": "CC BY-NC 4.0 (sensor data & labels); MIT (code)",
        "total_bytes": total_bytes,
        "drives": WARSTAD_DRIVES,
        "units": "sensor.csv: LINEAR accel m/s^2 (gravity removed), gyro rad/s, ~50 Hz effective step",
    }


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = {
        "datasets": [
            fetch_stride(),
            fetch_warstad(),
        ]
    }
    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Wrote {manifest_path}")


if __name__ == "__main__":
    main()
