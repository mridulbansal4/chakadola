"""Tier-2 Sarvam / Bhashini adapters (httpx MockTransport), Tier-3 stub, audio route."""

from __future__ import annotations

import base64
import json

import httpx
from fastapi.testclient import TestClient

from chakadola_orchestrator.catalog import ProtocolCatalog, R01Violation
from chakadola_orchestrator.voice import BhashiniClient, SarvamClient, SherpaOnnxStub


def _sarvam_handler(seen: list[httpx.Request]) -> httpx.MockTransport:
    def h(req: httpx.Request) -> httpx.Response:
        seen.append(req)
        assert req.headers["api-subscription-key"] == "k"
        if req.url.path == "/speech-to-text":
            return httpx.Response(200, json={"transcript": "ହଁ"})
        return httpx.Response(200, json={"audios": [base64.b64encode(b"RIFFwav").decode()]})
    return httpx.MockTransport(h)


async def test_sarvam_stt_tts_only_catalog(catalog: ProtocolCatalog) -> None:
    seen: list[httpx.Request] = []
    s = SarvamClient("k", _sarvam_handler(seen))
    assert await s.transcribe(b"ogg", "or") == "ହଁ"
    assert b"od-IN" in seen[0].content
    audio = await s.synthesize_catalog(catalog, "ATLS_Q1_AIRWAY", "ta")
    assert audio == b"RIFFwav"
    sent = json.loads(seen[1].content)
    assert sent["text"] == catalog.message("ATLS_Q1_AIRWAY", "ta").text and sent["target_language_code"] == "ta-IN"
    assert sent["model"] == "bulbul:v3"  # v2 is retired by Sarvam
    try:
        await s.synthesize_catalog(catalog, "REMOVE_HELMET_NOW", "en")
        raise AssertionError("non-catalog TTS must be impossible")
    except R01Violation:
        pass


async def test_sarvam_unconfigured_and_errors(catalog: ProtocolCatalog) -> None:
    assert await SarvamClient(None).transcribe(b"x", "hi") is None
    boom = httpx.MockTransport(lambda r: httpx.Response(500))
    assert await SarvamClient("k", boom).transcribe(b"x", "hi") is None


async def test_bhashini(catalog: ProtocolCatalog) -> None:
    def h(req: httpx.Request) -> httpx.Response:
        body = json.loads(req.content)
        assert req.headers["Authorization"] == "bk"
        if body["pipelineTasks"][0]["taskType"] == "asr":
            return httpx.Response(200, json={"pipelineResponse": [{"output": [{"source": "हाँ"}]}]})
        audio = [{"audioContent": base64.b64encode(b"W").decode()}]
        return httpx.Response(200, json={"pipelineResponse": [{"audio": audio}]})
    b = BhashiniClient("bk", "https://dhruva.example/pipeline", httpx.MockTransport(h))
    assert await b.transcribe(b"wav", "hi") == "हाँ"
    assert await b.synthesize_catalog(catalog, "ATLS_DONE_HANDOVER", "hi") == b"W"
    assert await BhashiniClient(None, "u").transcribe(b"", "hi") is None
    assert SherpaOnnxStub.bundled is False and await SherpaOnnxStub().transcribe(b"", "or") is None


def test_audio_routes(client: TestClient) -> None:
    man = client.get("/api/v1/audio/manifest").json()
    assert "voice_tiers" in man
    r = client.get("/api/v1/audio/ta/ATLS_Q1_AIRWAY")
    if r.status_code == 404:
        body = r.json()
        assert body["fallback"] == "browser_speechSynthesis_or_live_tts" and body["text"]
    else:
        assert r.headers["content-type"] in ("audio/wav", "audio/ogg; codecs=opus")
        assert r.headers["x-chakadola-voice-tier"] == "tier1_audio_bank"
    assert client.get("/api/v1/audio/en/NOT_A_PROMPT").status_code == 404


def test_audio_kind_sniffs_real_formats() -> None:
    from chakadola_orchestrator.voice import audio_kind

    assert audio_kind(b"RIFF....WAVEfmt ")[1] == "audio/wav"
    assert audio_kind(b"OggS\x00\x02")[1] == "audio/ogg"
    assert audio_kind(b"\x1a\x45\xdf\xa3....")[1] == "audio/webm"
