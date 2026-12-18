"""Build the Tier-1 offline ATLS audio bank: data/audio_bank/<lang>/<PROTOCOL_ID>.wav + manifest.json.

Renders ONLY locked catalog text (ai/prompts/atls_protocol.json). Uses an offline OS TTS voice (pyttsx3 ->
Windows SAPI / espeak / NSSpeech) where one exists for the language. Languages without an installed offline
voice are NOT faked: they get `"audio": null, "fallback": "browser_speechSynthesis_or_live_tts"`.

These are synthetic machine voices for demo purposes, not physician-recorded Opus prompts.

Run:  uv run --project services/agent-orchestrator --extra tts python scripts/build_audio_bank.py
"""

from __future__ import annotations

import hashlib
import json
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "ai" / "prompts" / "atls_protocol.json"
OUT = ROOT / "data" / "audio_bank"
LANG_HINTS = {"en": ("en", "english"), "hi": ("hi", "hindi"), "or": ("or", "odia", "oriya"), "ta": ("ta", "tamil")}
FALLBACK = "browser_speechSynthesis_or_live_tts"


SAPI_LCID = {"en": ("409", "809", "4009"), "hi": ("439",), "or": ("448",), "ta": ("449",)}


class SapiRenderer:
    """Windows SAPI via COM (reliable for batch file output; pyttsx3.runAndWait hangs on repeated calls)."""

    def __init__(self) -> None:
        import win32com.client

        self.client = win32com.client
        self.voice = win32com.client.Dispatch("SAPI.SpVoice")
        self.voices = {}
        for tok in self.voice.GetVoices():
            lcid = (tok.GetAttribute("Language") or "").lower().split(";")[0]
            for lang, codes in SAPI_LCID.items():
                if lcid in codes and lang not in self.voices:
                    self.voices[lang] = tok

    def voice_name(self, lang: str) -> str | None:
        tok = self.voices.get(lang)
        return tok.GetDescription() if tok else None

    def render(self, lang: str, text: str, path: Path) -> bool:
        stream = self.client.Dispatch("SAPI.SpFileStream")
        fmt = self.client.Dispatch("SAPI.SpAudioFormat")
        fmt.Type = 18  # SAFT16kHz16BitMono keeps the bank small
        stream.Format = fmt
        stream.Open(str(path), 3)  # SSFMCreateForWrite
        self.voice.Voice = self.voices[lang]
        self.voice.AudioOutputStream = stream
        self.voice.Speak(text)
        stream.Close()
        return path.exists() and path.stat().st_size > 44


class Pyttsx3Renderer:
    """Portable fallback (espeak / NSSpeech): fresh engine per file to avoid runAndWait hangs."""

    def __init__(self) -> None:
        import pyttsx3

        self.pyttsx3 = pyttsx3
        engine = pyttsx3.init()
        self.voices = {}
        for v in engine.getProperty("voices"):
            langs = " ".join(str(x).lower() for x in (getattr(v, "languages", None) or []))
            name = f"{v.name} {v.id}".lower()
            for lang, hints in LANG_HINTS.items():
                if lang not in self.voices and (any(langs.startswith(h) for h in hints[:1])
                                                or any(h in name for h in hints[1:])):
                    self.voices[lang] = v

    def voice_name(self, lang: str) -> str | None:
        v = self.voices.get(lang)
        return v.name if v else None

    def render(self, lang: str, text: str, path: Path) -> bool:
        engine = self.pyttsx3.init()
        engine.setProperty("voice", self.voices[lang].id)
        engine.save_to_file(text, str(path))
        engine.runAndWait()
        engine.stop()
        return path.exists() and path.stat().st_size > 44


def _renderer() -> Any | None:
    for cls in (SapiRenderer, Pyttsx3Renderer):
        try:
            return cls()
        except Exception as exc:  # noqa: BLE001
            print(f"{cls.__name__} unavailable: {exc}", file=sys.stderr)
    return None


def main() -> int:
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    cat_sha = hashlib.sha256(CATALOG.read_bytes()).hexdigest()
    renderer = _renderer()
    entries: list[dict[str, Any]] = []
    voices_used: dict[str, str | None] = {}
    for lang in ("en", "hi", "or", "ta"):
        voice = renderer.voice_name(lang) if renderer else None
        voices_used[lang] = voice
        (OUT / lang).mkdir(parents=True, exist_ok=True)
        for pid, entry in catalog["prompts"].items():
            text = entry["text"][lang]
            rec: dict[str, Any] = {"protocol_id": pid, "lang": lang,
                                   "text_sha256": hashlib.sha256(text.encode("utf-8")).hexdigest()}
            path = OUT / lang / f"{pid}.wav"
            if renderer and voice and renderer.render(lang, text, path):
                rec.update(audio=f"{lang}/{pid}.wav", voice=voice,
                           sha256=hashlib.sha256(path.read_bytes()).hexdigest(), fallback=None)
            else:
                rec.update(audio=None, fallback=FALLBACK, voice=None)
            entries.append(rec)
    manifest = {
        "generated_at_utc": datetime.now(UTC).isoformat(), "catalog_version": catalog["version"],
        "catalog_sha256": cat_sha, "clinical_review_status": catalog["clinical_review_status"],
        "generator": "scripts/build_audio_bank.py (offline OS TTS: SAPI COM or pyttsx3)", "voices_used": voices_used,
        "note": "Synthetic offline OS voices, NOT physician-recorded Opus. Languages with audio=null have no "
                "installed offline voice on the build machine and must fall back to " + FALLBACK + ".",
        "entries": entries,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    made = sum(1 for e in entries if e["audio"])
    print(f"audio bank: {made} wav files, {len(entries) - made} null-fallback entries; voices={voices_used}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
