"""API-04 turn handling: ASR (optional) -> slot extraction -> ClinicalTriageFSM -> E-04 + events."""

from __future__ import annotations

import base64
import binascii
import re
import uuid
from typing import Any

from .acuity import compute_acuity
from .context import AppContext
from .incidents import TIER_RANK, incident_event, set_status
from .problem import ProblemError, not_found
from .seed import haversine_km
from .slots import extract_sandbox, merge_live

_PHONE = re.compile(r"(?<!\w)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\w)")
_AADHAAR = re.compile(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b")
_DIGITS = re.compile(r"\d{6,}")
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_NAME = re.compile(
    r"(my name is|i am|mera naam|mero naam|en peyar|ମୋ ନାଁ|मेरा नाम|என் பெயர்)(?:\s+[^\s,.;:!?\d]+){1,3}",
    re.IGNORECASE,
)
_ADDR = re.compile(
    r"\b(house\s+no\.?|h\.?\s*no\.?|flat\s+no\.?|village|ward(?:\s+no\.?)?|po:|ps:|dist:|pin(?:\s*code)?\s*:?)"
    r"\s*[^,.;:!?\n]{1,48}",
    re.IGNORECASE,
)


def redact(text: str | None) -> str | None:
    if not text:
        return None
    out = _EMAIL.sub("[REDACTED_EMAIL]", text)
    out = _PHONE.sub("[REDACTED_PHONE]", out)
    out = _AADHAAR.sub("[REDACTED_AADHAAR]", out)
    out = _DIGITS.sub("[REDACTED_NUM]", out)
    out = _ADDR.sub("[REDACTED_ADDR]", out)
    return _NAME.sub(lambda m: m.group(1) + " [REDACTED_NAME]", out)[:1000]


async def triage_turn(ctx: AppContext, incident_id: str, body: dict[str, Any]) -> dict[str, Any]:
    inc = ctx.repo.incidents.get(incident_id)
    if inc is None:
        raise not_found("incident", incident_id)
    lang = body["language_code"]
    transcript: str | None = body.get("transcript")
    asr_engine = "text_transcript" if transcript else "none"
    if not transcript and body.get("audio_opus_base64"):
        try:
            audio = base64.b64decode(body["audio_opus_base64"], validate=True)
        except (binascii.Error, ValueError) as exc:
            raise ProblemError(400, "BAD_AUDIO", "Invalid audio", "audio_opus_base64 is not base64") from exc
        transcript, asr_engine = await ctx.voice.transcribe(audio, lang)
    if body.get("button_override"):
        asr_engine = "button_override" if not transcript else asr_engine + "+button_override"
    snap = ctx.fsm.snapshot(incident_id)
    server_node = snap["node"] if snap else "Q1_AIRWAY"
    client_node = body.get("current_fsm_node") or server_node
    slots = extract_sandbox(server_node, transcript, body.get("button_override"))
    if transcript and ctx.live.enabled() and slots.extractor == "lexicon_v1":
        slots = merge_live(slots, await ctx.live.extract_slots(server_node, transcript))
    had_input = bool(transcript) or bool(body.get("button_override"))
    state, messages = ctx.fsm.turn(incident_id, lang, slots, had_input)

    clinical = {"airway_status": state["airway_status"], "hemorrhage_severe": state["hemorrhage_severe"],
                "gcs_proxy_unconscious": state["gcs_proxy_unconscious"], "entrapped": state["entrapped"]}
    acu = compute_acuity(clinical, inc.get("moi_vector"))
    triage_id = str(uuid.uuid4())
    red = redact(transcript)
    row = {"triage_id": triage_id, "incident_id": incident_id, **clinical,
           "shock_index_est": acu["shock_index_est"], "syndromic_vector": acu["syndromic_vector"],
           "language_code": lang, "transcript_redacted": red, "severity": acu["severity"],
           "fsm_node": state["node"], "assessed_at_utc": ctx.clock.now().isoformat()}
    await ctx.repo.add_triage(row)
    if TIER_RANK[acu["predicted_iss_tier"]] > TIER_RANK[inc["predicted_iss_tier"]]:
        inc["predicted_iss_tier"] = acu["predicted_iss_tier"]
        await ctx.repo.save_incident(inc)
    if state["node"] == "DONE":
        await set_status(ctx, inc, "TRIAGED", ("DETECTED", "RAKSHAK_MOBILIZED"))

    prompt_ids = [m.prompt_id for m in messages]
    await ctx.bus.emit("triage.updated", incident_id, {
        "triage_id": triage_id, "next_fsm_node": state["node"], "prompt_sequence": prompt_ids, **clinical,
        "shock_index_est": acu["shock_index_est"], "syndromic_vector": acu["syndromic_vector"]})
    veera = None
    if state.get("veera_newly_requested"):
        veera = ctx.seed.nearest_ambulance(inc["lat"], inc["lon"], "VEERA")
        await ctx.bus.emit("incident.updated", incident_id, {
            **incident_event(inc), "kind": "VEERA_EXTRICATION_REQUESTED",
            "veera_unit_id": veera["unit_id"] if veera else None,
            "distance_km": round(haversine_km(inc["lat"], inc["lon"], veera["lat"], veera["lon"]), 2)
            if veera else None,
            "reason": "ClinicalTriageFSM Q4_ENTRAPPED == YES"})

    base = ctx.settings.public_base_url
    return {
        "triage_id": triage_id, "incident_id": incident_id, "asr_engine_used": asr_engine,
        "transcript_redacted": red,
        "extracted_clinical_state": {
            **clinical, "shock_index_est": acu["shock_index_est"], "syndromic_vector": acu["syndromic_vector"],
            "iss_hat": acu["iss_hat"], "predicted_iss_tier": acu["predicted_iss_tier"],
            "require_8min_airway_pitstop": state["require_8min_airway_pitstop"],
            "require_veera_extrication": state["require_veera_extrication"],
            "veera_extrication_requested_now": bool(state.get("veera_newly_requested")),
            "veera_unit_id": veera["unit_id"] if veera else None,
            "fsm_answers": state.get("answered", {}), "turn_slots": slots.as_dict(),
            "acuity_model": acu["acuity_model"],
        },
        "next_fsm_node": state["node"],
        "deterministic_opus_prompt_id": messages[0].prompt_id,
        "deterministic_display_copy_local": messages[0].text,
        "prompt_sequence": [{**m.as_dict(), "audio_url": f"{base}/api/v1/audio/{m.language_code}/{m.prompt_id}"}
                            for m in messages],
        "language_code": lang,
        "fsm_node_resync": client_node != server_node,
        "clinical_review_status": ctx.catalog.review_status,
        "catalog_version": ctx.catalog.version,
        "adapter_mode_served": "hybrid_live_ai" if "gemini" in slots.extractor else "sandbox_local",
    }
