"""Build the Tier-1 offline ATLS audio bank: data/audio_bank/<lang>/<PROTOCOL_ID>.wav + manifest.json.

Renders ONLY locked catalog text (ai/prompts/atls_protocol.json) without altering a single word:
  - en, hi, ta: edge-tts neural voices (en-IN-NeerjaNeural, hi-IN-SwaraNeural, ta-IN-PallaviNeural)
  - or (Odia):  Meta MMS-TTS VITS (facebook/mms-tts-ory, CC-BY-NC-4.0) run locally via transformers

Each clip is normalized to compact mono 8 kHz 8-bit PCM WAV (pcm_u8, 8 KB/s) using ffmpeg so the
entire 4-language × 16-prompt (64-file) bank stays compact (~4.8 MB) while keeping 100% compatibility
with `AudioBank.path()` (`voice.py`), `media_type="audio/wav"` (`audit.py`), `test_voice.py`, and
HTML5 `<audio>` across all major browsers.

Note: These are synthetic machine voices for hackathon/demo use, NOT physician-recorded prompts.
See `clinical_review_status` in ai/prompts/atls_protocol.json.

Usage:
  # Package pre-synthesized raw clips (<raw_dir>/<lang>/<PROTOCOL_ID>.{mp3,wav}):
  python scripts/build_audio_bank.py --from-raw <raw_dir>

  # Full end-to-end synthesis (requires edge-tts, torch, transformers, scipy, ffmpeg):
  python scripts/build_audio_bank.py
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import subprocess
import sys
import tempfile
import wave
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "ai" / "prompts" / "atls_protocol.json"
OUT = ROOT / "data" / "audio_bank"
LANGS = ("en", "hi", "or", "ta")

EDGE_VOICES: dict[str, str] = {
    "en": "en-IN-NeerjaNeural",
    "hi": "hi-IN-SwaraNeural",
    "ta": "ta-IN-PallaviNeural",
}
MMS_ODIA_MODEL = "facebook/mms-tts-ory"

ENGINE_ATTRIBUTION: dict[str, dict[str, str]] = {
    "en": {
        "engine": "edge-tts",
        "voice": EDGE_VOICES["en"],
        "source": "Microsoft Edge Read Aloud neural TTS via edge-tts",
        "license": "Synthetic demo audio (non-clinical; see catalog review_note)",
    },
    "hi": {
        "engine": "edge-tts",
        "voice": EDGE_VOICES["hi"],
        "source": "Microsoft Edge Read Aloud neural TTS via edge-tts",
        "license": "Synthetic demo audio (non-clinical; see catalog review_note)",
    },
    "or": {
        "engine": "transformers/VitsModel",
        "voice": MMS_ODIA_MODEL,
        "source": "https://huggingface.co/facebook/mms-tts-ory (Meta Massively Multilingual Speech)",
        "license": "CC-BY-NC-4.0",
    },
    "ta": {
        "engine": "edge-tts",
        "voice": EDGE_VOICES["ta"],
        "source": "Microsoft Edge Read Aloud neural TTS via edge-tts",
        "license": "Synthetic demo audio (non-clinical; see catalog review_note)",
    },
}

TARGET_SAMPLE_RATE = 8000
TARGET_CHANNELS = 1
TARGET_CODEC = "pcm_u8"
FALLBACK = "browser_speechSynthesis_or_live_tts"


def _convert_to_compact_wav(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-i",
        str(src),
        "-ar",
        str(TARGET_SAMPLE_RATE),
        "-ac",
        str(TARGET_CHANNELS),
        "-c:a",
        TARGET_CODEC,
        "-af",
        "loudnorm=I=-16:TP=-1.5:LRA=11",
        str(dst),
    ]
    subprocess.run(cmd, check=True)


def _wav_info(path: Path) -> tuple[float, int, int]:
    with wave.open(str(path), "rb") as w:
        sr = w.getframerate()
        ch = w.getnchannels()
        frames = w.getnframes()
        dur = frames / float(sr) if sr > 0 else 0.0
        return dur, sr, ch


async def _synth_edge_lang(catalog: dict[str, Any], lang: str, raw_dir: Path) -> None:
    import edge_tts

    voice = EDGE_VOICES[lang]
    lang_dir = raw_dir / lang
    lang_dir.mkdir(parents=True, exist_ok=True)
    for pid, entry in catalog["prompts"].items():
        text = entry["text"][lang]
        out = lang_dir / f"{pid}.mp3"
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text, voice)
                await comm.save(str(out))
                if out.exists() and out.stat().st_size > 1000:
                    break
            except Exception:  # noqa: BLE001
                if attempt == 2:
                    raise
                await asyncio.sleep(1.5 * (attempt + 1))


def _synth_mms_odia(catalog: dict[str, Any], raw_dir: Path) -> None:
    import numpy as np
    import scipy.io.wavfile
    import torch
    from transformers import AutoTokenizer, VitsModel

    lang_dir = raw_dir / "or"
    lang_dir.mkdir(parents=True, exist_ok=True)
    tok = AutoTokenizer.from_pretrained(MMS_ODIA_MODEL)
    model = VitsModel.from_pretrained(MMS_ODIA_MODEL)
    sr = model.config.sampling_rate
    for pid, entry in catalog["prompts"].items():
        text = entry["text"]["or"]
        inputs = tok(text, return_tensors="pt")
        torch.manual_seed(42)
        with torch.no_grad():
            wav = model(**inputs).waveform[0].cpu().numpy()
        wav_i16 = np.clip(wav * 32767, -32768, 32767).astype(np.int16)
        scipy.io.wavfile.write(str(lang_dir / f"{pid}.wav"), sr, wav_i16)


def _find_raw(raw_dir: Path, lang: str, pid: str) -> Path | None:
    for ext in (".mp3", ".wav", ".ogg", ".flac", ".m4a"):
        p = raw_dir / lang / f"{pid}{ext}"
        if p.is_file() and p.stat().st_size > 0:
            return p
    return None


def build_from_raw(raw_dir: Path) -> int:
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    cat_sha = hashlib.sha256(CATALOG.read_bytes()).hexdigest()
    entries: list[dict[str, Any]] = []
    voices_used: dict[str, str | None] = {}
    total_bytes = 0
    total_dur = 0.0
    missing = 0

    for lang in LANGS:
        attr = ENGINE_ATTRIBUTION[lang]
        voices_used[lang] = attr["voice"]
        (OUT / lang).mkdir(parents=True, exist_ok=True)
        for pid, entry in catalog["prompts"].items():
            text = entry["text"][lang]
            rec: dict[str, Any] = {
                "protocol_id": pid,
                "lang": lang,
                "text_sha256": hashlib.sha256(text.encode("utf-8")).hexdigest(),
            }
            src = _find_raw(raw_dir, lang, pid)
            dst = OUT / lang / f"{pid}.wav"
            if src is not None:
                _convert_to_compact_wav(src, dst)
                dur, sr, ch = _wav_info(dst)
                size = dst.stat().st_size
                if size <= 44 or dur <= 0.1:
                    raise RuntimeError(f"Invalid rendered WAV for {lang}/{pid}: bytes={size}, dur={dur}")
                total_bytes += size
                total_dur += dur
                rec.update(
                    audio=f"{lang}/{pid}.wav",
                    voice=attr["voice"],
                    engine=attr["engine"],
                    bytes=size,
                    duration_sec=round(dur, 3),
                    sample_rate_hz=sr,
                    channels=ch,
                    sha256=hashlib.sha256(dst.read_bytes()).hexdigest(),
                    fallback=None,
                )
            else:
                missing += 1
                rec.update(audio=None, fallback=FALLBACK, voice=None, engine=None)
            entries.append(rec)

    manifest = {
        "generated_at_utc": datetime.now(UTC).isoformat(),
        "catalog_version": catalog["version"],
        "catalog_sha256": cat_sha,
        "clinical_review_status": catalog["clinical_review_status"],
        "generator": "scripts/build_audio_bank.py (edge-tts en/hi/ta + facebook/mms-tts-ory for or, ffmpeg pcm_u8 8kHz mono)",
        "format": {
            "container": "wav",
            "codec": TARGET_CODEC,
            "sample_rate_hz": TARGET_SAMPLE_RATE,
            "channels": TARGET_CHANNELS,
            "media_type": "audio/wav",
        },
        "total_files": sum(1 for e in entries if e["audio"]),
        "total_expected": len(entries),
        "total_bytes": total_bytes,
        "total_mb": round(total_bytes / (1024 * 1024), 3),
        "total_duration_sec": round(total_dur, 2),
        "voices_used": voices_used,
        "engines_attribution": ENGINE_ATTRIBUTION,
        "note": (
            "Synthetic neural TTS voices rendering ONLY locked catalog text from ai/prompts/atls_protocol.json. "
            "NOT physician-recorded audio; must undergo clinician and native-speaker review before real-world use. "
            "Compact 8 kHz 8-bit mono PCM WAV keeps full audio/wav compatibility with voice.py/audit.py/test_voice.py "
            "and browsers while remaining under the submission size target."
        ),
        "entries": entries,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    made = manifest["total_files"]
    print(
        f"audio bank: {made}/{len(entries)} wav files, {total_bytes} bytes "
        f"({manifest['total_mb']:.3f} MB), {total_dur:.2f}s total; voices={voices_used}"
    )
    if missing:
        print(f"ERROR: {missing} missing raw prompts", file=sys.stderr)
        return 1
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Build Tier-1 offline ATLS multi-language audio bank.")
    parser.add_argument(
        "--from-raw",
        type=Path,
        default=None,
        help="Package pre-synthesized raw clips from <raw_dir>/<lang>/<PROTOCOL_ID>.{mp3,wav}.",
    )
    args = parser.parse_args()

    if args.from_raw is not None:
        return build_from_raw(args.from_raw)

    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    with tempfile.TemporaryDirectory(prefix="chakadola_tts_") as tmp:
        raw_dir = Path(tmp)
        for lang in ("en", "hi", "ta"):
            asyncio.run(_synth_edge_lang(catalog, lang, raw_dir))
        _synth_mms_odia(catalog, raw_dir)
        return build_from_raw(raw_dir)


if __name__ == "__main__":
    raise SystemExit(main())
