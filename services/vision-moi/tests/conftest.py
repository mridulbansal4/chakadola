from __future__ import annotations

import subprocess
import sys

import pytest

from vision_moi.config import REPO_ROOT
from vision_moi.video_io import clip_path


@pytest.fixture(scope="session", autouse=True)
def demo_clips() -> None:
    if not all(clip_path(c).exists() for c in "ABCDEF"):
        subprocess.run([sys.executable, str(REPO_ROOT / "scripts" / "gen_demo_clips.py")], check=True)


@pytest.fixture(scope="session")
def clip_results(demo_clips) -> dict:
    from vision_moi.pipeline import analyze_clip

    return {c: analyze_clip(c, save=False) for c in "ABCDEF"}
