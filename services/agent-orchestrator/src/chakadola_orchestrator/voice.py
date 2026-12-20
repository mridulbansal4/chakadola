"""3-tier voice stack (ADR-0004).

Tier 1: offline audio bank data/audio_bank/<lang>/<PROTOCOL_ID>.wav (+ manifest; null where no offline voice).
Tier 2: Sarvam (Saaras STT / Bulbul TTS) and MeitY Bhashini (Dhruva pipeline) HTTP adapters -- hybrid_live_ai only.
Tier 3: sherpa-onnx IndicConformer offline STT -- NOT BUNDLED in this build (stub reports unavailable).
TTS is only ever asked to speak locked catalog text (R-01); STT output only feeds the slot extractor.
"""

from __future__ import annotations

import base64
import json
import os
from pathlib import Path
from typing import Any

import httpx

from .catalog import ProtocolCatalog

SARVAM_LANG = {"or": "od-IN", "ta": "ta-IN", "hi": "hi-IN", "en": "en-IN"}
SARVAM_BASE = "https://api.sarvam.ai"


def _sniff_audio_format(audio: bytes) -> tuple[str, str, str]:
    if audio.startswith(b"RIFF") and audio[8:12] == b"WAVE":
        return "wav", "turn.wav", "audio/wav"
    if audio.startswith(b"\x1a\x45\xdf\xa3"):
        return "webm", "turn.webm", "audio/webm"
    if audio.startswith((b"OggS", b"Opus")):
        return "ogg", "turn.ogg", "audio/ogg"
    return "wav", "turn.wav", "audio/wav"


class AudioBank:
    def __init__(self, root: Path) -> None:
        self.root = root

    def manifest(self) -> dict[str, Any]:
        p = self.root / "manifest.json"
        if p.exists():
            return json.loads(p.read_text(encoding="utf-8"))
        return {"entries": [], "note": "audio bank not built; run scripts/build_audio_bank.py"}

    def path(self, lang: str, protocol_id: str) -> Path | None:
        if lang not in SARVAM_LANG or not protocol_id.replace("_", "").isalnum():
            return None
        for ext in (".opus", ".wav"):  # Opus bank (build_audio_bank.py + ffmpeg) preferred, WAV fallback
            p = self.root / lang / f"{protocol_id}{ext}"
            if p.is_file():
                return p
        return None


def audio_kind(audio: bytes) -> tuple[str, str]:
    """(filename, mime) from magic bytes: browsers record WebM/Ogg Opus, some devices send WAV."""
    if audio[:4] == b"RIFF":
        return "turn.wav", "audio/wav"
    if audio[:4] == b"\x1a\x45\xdf\xa3":
        return "turn.webm", "audio/webm"
    if audio[:3] == b"ID3" or audio[:2] == b"\xff\xfb":
        return "turn.mp3", "audio/mpeg"
    return "turn.ogg", "audio/ogg"


class SarvamClient:
    def __init__(self, api_key: str | None, transport: httpx.AsyncBaseTransport | None = None,
                 stt_model: str | None = None, tts_model: str | None = None) -> None:
        self.api_key = api_key
        # bulbul:v2 was retired by Sarvam (HTTP 400 "deprecated"); v3 is the current TTS model.
        self.stt_model = stt_model or os.getenv("SARVAM_STT_MODEL") or "saaras:v3"
        self.tts_model = tts_model or os.getenv("SARVAM_TTS_MODEL") or "bulbul:v3"
        # Measured: STT ~1-2 s, TTS ~1-3 s per catalog sentence. Tier-1 local audio stays the primary path.
        self.client = httpx.AsyncClient(base_url=SARVAM_BASE, transport=transport,
                                        timeout=httpx.Timeout(6.0, connect=2.0))

    @property
    def configured(self) -> bool:
        return bool(self.api_key)

    async def transcribe(self, audio: bytes, lang: str, filename: str | None = None) -> str | None:
        if not self.configured:
            return None
        _, sniff_name, sniff_mime = _sniff_audio_format(audio)
        try:
            r = await self.client.post(
                "/speech-to-text", headers={"api-subscription-key": str(self.api_key)},
                data={"model": self.stt_model, "language_code": SARVAM_LANG.get(lang, "unknown")},
                files={"file": (filename or sniff_name, audio, sniff_mime)},
            )
            r.raise_for_status()
            return str(r.json().get("transcript") or "") or None
        except (httpx.HTTPError, ValueError):
            return None

    async def synthesize_catalog(self, catalog: ProtocolCatalog, protocol_id: str, lang: str) -> bytes | None:
        if not self.configured:
            return None
        msg = catalog.message(protocol_id, lang)  # R-01: only locked catalog text may be synthesized
        try:
            r = await self.client.post(
                "/text-to-speech", headers={"api-subscription-key": str(self.api_key)},
                json={"text": msg.text, "target_language_code": SARVAM_LANG[msg.language_code],
                      "model": self.tts_model},
            )
            r.raise_for_status()
            audios = r.json().get("audios") or []
            return base64.b64decode(audios[0]) if audios else None
        except (httpx.HTTPError, ValueError, IndexError):
            return None


class BhashiniClient:
    def __init__(self, inference_key: str | None, pipeline_url: str,
                 transport: httpx.AsyncBaseTransport | None = None) -> None:
        self.key = inference_key
        self.url = pipeline_url
        self.client = httpx.AsyncClient(transport=transport, timeout=1.8)

    @property
    def configured(self) -> bool:
        return bool(self.key)

    async def transcribe(self, audio: bytes, lang: str) -> str | None:
        if not self.configured:
            return None
        fmt, _, _ = _sniff_audio_format(audio)
        if fmt == "webm":
            fmt = "ogg"
        body = {"pipelineTasks": [{"taskType": "asr", "config": {"language": {"sourceLanguage": lang},
                                                                  "audioFormat": fmt, "samplingRate": 16000}}],
                "inputData": {"audio": [{"audioContent": base64.b64encode(audio).decode()}]}}
        try:
            r = await self.client.post(self.url, json=body, headers={"Authorization": str(self.key)})
            r.raise_for_status()
            out = r.json()["pipelineResponse"][0]["output"][0]["source"]
            return str(out) or None
        except (httpx.HTTPError, ValueError, KeyError, IndexError):
            return None

    async def synthesize_catalog(self, catalog: ProtocolCatalog, protocol_id: str, lang: str) -> bytes | None:
        if not self.configured:
            return None
        msg = catalog.message(protocol_id, lang)
        body = {"pipelineTasks": [{"taskType": "tts", "config": {"language": {"sourceLanguage": msg.language_code},
                                                                  "gender": "female"}}],
                "inputData": {"input": [{"source": msg.text}]}}
        try:
            r = await self.client.post(self.url, json=body, headers={"Authorization": str(self.key)})
            r.raise_for_status()
            return base64.b64decode(r.json()["pipelineResponse"][0]["audio"][0]["audioContent"])
        except (httpx.HTTPError, ValueError, KeyError, IndexError):
            return None


class SherpaOnnxStub:
    """Tier 3 placeholder. sherpa-onnx + IndicConformer-600M INT8 are NOT bundled in this build."""

    bundled = False

    async def transcribe(self, audio: bytes, lang: str) -> str | None:
        return None


class VoiceStack:
    def __init__(self, catalog: ProtocolCatalog, bank: AudioBank, sarvam: SarvamClient, bhashini: BhashiniClient,
                 live_mode: bool) -> None:
        self.catalog, self.bank, self.sarvam, self.bhashini = catalog, bank, sarvam, bhashini
        self.sherpa = SherpaOnnxStub()
        self.live_mode = live_mode

    async def transcribe(self, audio: bytes, lang: str) -> tuple[str | None, str]:
        if not self.live_mode:
            return None, "none_sandbox_local (send transcript or button_override)"
        for name, adapter in (("sarvam_saaras_v3", self.sarvam), ("bhashini_dhruva", self.bhashini)):
            text = await adapter.transcribe(audio, lang)
            if text:
                return text, name
        return None, "unavailable (no Tier-2 keys; sherpa-onnx Tier-3 not bundled)"

    async def tts(self, protocol_id: str, lang: str) -> tuple[bytes | None, str]:
        if not self.live_mode:
            return None, "sandbox_local"
        for name, adapter in ((f"sarvam_{self.sarvam.tts_model.replace(':', '_')}", self.sarvam),
                              ("bhashini_iitm_tts", self.bhashini)):
            audio = await adapter.synthesize_catalog(self.catalog, protocol_id, lang)
            if audio:
                return audio, name
        return None, "unavailable"

    def status(self) -> dict[str, Any]:
        man = self.bank.manifest()
        return {"tier1_audio_bank_entries": sum(1 for e in man.get("entries", []) if e.get("audio")),
                "tier2_sarvam_configured": self.sarvam.configured,
                "tier2_bhashini_configured": self.bhashini.configured,
                "tier3_sherpa_onnx_bundled": self.sherpa.bundled}

    async def aclose(self) -> None:
        await self.sarvam.client.aclose()
        await self.bhashini.client.aclose()
