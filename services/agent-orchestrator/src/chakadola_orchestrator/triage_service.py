"""API-04 turn handling: ASR (optional) -> slot extraction -> ClinicalTriageFSM -> E-04 + events."""

from __future__ import annotations

import base64
import binascii
import re
import unicodedata
import uuid
from typing import Any

from .acuity import compute_acuity
from .context import AppContext
from .incidents import TIER_RANK, incident_event, set_status
from .merkle_local import merkle_append
from .problem import ProblemError, not_found
from .seed import haversine_km
from .slots import TurnSlots, extract_sandbox, merge_live
from .triage_fsm import ORDER

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_PAN = re.compile(r"(?<![A-Za-z0-9])[A-Za-z]{5}\d{4}[A-Za-z](?![A-Za-z0-9])")
_VRN_PII = re.compile(
    r"(?<![A-Za-z0-9])(?:[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}|\d{2}[\s-]?BH[\s-]?\d{4}[\s-]?[A-Z]{1,2})(?![A-Za-z0-9])",
    re.IGNORECASE,
)
_DIGIT_SPAN = re.compile(r"(?<!\w)(?:\+\s*)?\d(?:[\s-]{0,3}\d){5,15}(?!\w)")

# Clinical/hazard stop words that must NEVER be swallowed by _NAME or _ADDR before slot extraction
_CLINICAL_STOP_WORDS = (
    r"he|she|they|him|her|his|victim|rider|driver|person|patient|boy|girl|man|woman|child|"
    r"is|are|was|not|no|yes|yeah|breathing|breath|chok\w*|gurgl\w*|snor\w*|gasp\w*|"
    r"bleed\w*|blood|spurt\w*|pour\w*|unconscious|conscious|awake|alert|respond\w*|talk\w*|"
    r"trapped|pinned|stuck|crushed|fire|smoke|flame|fuel|petrol|diesel|leak\w*|helmet|water|drink|pain\w*|"
    r"near|beside|on|in|under|inside|and|but|"
    r"behosh|hosh|saans|sans|khoon|rakta|ratham|aag|nian|neruppu|moochu|fasa|phansa|sikki|"
    r"ପାଖରେ|ନିକଟରେ|ବେହୋସ୍|ବେହୋସ|ନିଆଁ|ଧୂଆଁ|ନିଶ୍ୱାସ|ରକ୍ତ|ଚେତା|ଫସି|ହେଲମେଟ|ପାଣି|କଥା|ଆଖି|ମୁଣ୍ଡ|"
    r"पास|नजदीक|बेहोश|होश|सांस|साँस|खून|आग|धुआं|फँसा|फंसा|हेलमेट|पानी|सिर|"
    r"அருகில்|பக்கத்தில்|மூச்சு|ரத்தம்|மயக்க\w*|நினைவு|நெருப்பு|புகை|சிக்கி|ஹெல்மெட்|தண்ணி"
)
_NON_STOP_WORD = rf"(?!(?:{_CLINICAL_STOP_WORDS})(?=$|[\s,.;:!?]))[^\s,.;:!?\d]{{1,24}}"

_NAME_PREFIX = re.compile(
    rf"(my name is|i am called|i'm called|mera naam|mero naam|en peyar|ମୋ ନାଁ|ମୋ ନାମ|मेरा नाम|என் பெயர்)"
    rf"(?:\s+{_NON_STOP_WORD}){{1,3}}",
    re.IGNORECASE,
)
_NAME_SELF_INTRO = re.compile(
    rf"(ମୁଁ|मैं|நான்)((?:\s+{_NON_STOP_WORD}){{1,2}})\s+(କହୁଛି|बोल\s+रहा|बोल\s+रही|பேசுறேன்|பேசுகிறேன்)",
    re.IGNORECASE,
)
_ADDR = re.compile(
    rf"(?<!\w)(s/o|d/o|w/o|house\s+no\.?|h\.?\s*no\.?|flat\s+no\.?|plot\s+no\.?|village|ward(?:\s+no\.?)?|"
    rf"po:|ps:|dist:|pin(?:\s*code)?\s*:?|ଗାଁ|थाना|கிராமம்)"
    rf"(?:\s+(?!(?:{_CLINICAL_STOP_WORDS})(?=$|[\s,.;:!?]))[^\s,.;:!?]{{1,20}}){{0,2}}",
    re.IGNORECASE,
)


def _ascii_digits(span: str) -> str:
    out: list[str] = []
    for ch in span:
        if ch.isdigit():
            try:
                out.append(str(unicodedata.digit(ch)))
            except ValueError:
                pass
    return "".join(out)


def _replace_digit_span(m: re.Match[str]) -> str:
    raw = m.group(0)
    digits = _ascii_digits(raw)
    n = len(digits)
    has_plus = raw.lstrip().startswith("+")
    if n == 10 and digits[0] in "6789":
        return "[REDACTED_PHONE]"
    if n == 11 and digits[0] == "0" and digits[1] in "6789":
        return "[REDACTED_PHONE]"
    if n == 12 and digits.startswith("91") and digits[2] in "6789" and (has_plus or "-" in raw or " " in raw):
        return "[REDACTED_PHONE]"
    if n == 12:
        return "[REDACTED_AADHAAR]"
    if n >= 6:
        return "[REDACTED_NUM]"
    return raw


def redact(text: str | None) -> str | None:
    if not text:
        return None
    out = text.replace("\x00", "")
    out = _EMAIL.sub("[REDACTED_EMAIL]", out)
    out = _PAN.sub("[REDACTED_PAN]", out)
    out = _VRN_PII.sub("[REDACTED_VRN]", out)
    out = _DIGIT_SPAN.sub(_replace_digit_span, out)
    out = _NAME_SELF_INTRO.sub(lambda m: f"{m.group(1)} [REDACTED_NAME] {m.group(3)}", out)
    out = _NAME_PREFIX.sub(lambda m: m.group(1) + " [REDACTED_NAME]", out)
    out = _ADDR.sub("[REDACTED_ADDR]", out)
    return out[:1000]


async def triage_turn(ctx: AppContext, incident_id: str, body: dict[str, Any]) -> dict[str, Any]:
    inc = ctx.repo.incidents.get(incident_id)
    if inc is None:
        raise not_found("incident", incident_id)
    lang = body["language_code"]
    transcript: str | None = body.get("transcript")
    if isinstance(transcript, str):
        transcript = transcript.replace("\x00", "")
    asr_engine = "text_transcript" if transcript else "none"
    raw_audio_bytes: bytes | None = body.get("_raw_audio_bytes")
    if not transcript and (raw_audio_bytes or body.get("audio_opus_base64")):
        if raw_audio_bytes is not None:
            audio = raw_audio_bytes
        else:
            try:
                audio = base64.b64decode(body["audio_opus_base64"], validate=True)
            except (binascii.Error, ValueError) as exc:
                raise ProblemError(400, "BAD_AUDIO", "Invalid audio", "audio_opus_base64 is not base64") from exc
        transcript, asr_engine = await ctx.voice.transcribe(audio, lang)
    if body.get("button_override"):
        asr_engine = "button_override" if not transcript else asr_engine + "+button_override"

    # Redact bystander PII BEFORE any cloud LLM slot extraction or persistence (R-06 / DPDP Sec 7(f))
    red = redact(transcript)

    lock = ctx.ledger.get_lock(f"triage:{incident_id}")
    async with lock:
        snap = ctx.fsm.snapshot(incident_id)
        server_node = snap["node"] if snap else "Q1_AIRWAY"
        client_node = body.get("current_fsm_node") or server_node
        stale_answered = bool(
            snap and client_node in ORDER and client_node != "DONE"
            and client_node != server_node and client_node in (snap.get("answered") or {})
        )
        slots = extract_sandbox(server_node, transcript, body.get("button_override"))
        if red and ctx.live.enabled() and (slots.answer is None or not slots.guards):
            slots = merge_live(slots, await ctx.live.extract_slots(server_node, red), server_node)
        if stale_answered:
            slots = TurnSlots(
                answer=None, guards=list(slots.guards),
                prompt_injection_detected=slots.prompt_injection_detected, extractor=slots.extractor,
                out_of_turn_airway_compromised=slots.out_of_turn_airway_compromised,
                out_of_turn_entrapped=slots.out_of_turn_entrapped,
            )
            had_input = False
        else:
            had_input = bool(transcript) or bool(body.get("button_override"))
        state, messages = ctx.fsm.turn(incident_id, lang, slots, had_input)

        veera = None
        veera_id = state.get("veera_unit_id")
        if state.get("veera_newly_requested") or (state.get("require_veera_extrication") and not veera_id):
            veera = ctx.seed.nearest_ambulance(inc["lat"], inc["lon"], "VEERA")
            if veera:
                veera_id = veera["unit_id"]
                ctx.fsm.set_veera_unit(incident_id, veera_id)

        clinical = {"airway_status": state["airway_status"], "hemorrhage_severe": state["hemorrhage_severe"],
                    "gcs_proxy_unconscious": state["gcs_proxy_unconscious"], "entrapped": state["entrapped"]}
        acu = compute_acuity(clinical, inc.get("moi_vector"))
        triage_id = str(uuid.uuid4())
        row = {"triage_id": triage_id, "incident_id": incident_id, **clinical,
               "shock_index_est": acu["shock_index_est"], "syndromic_vector": acu["syndromic_vector"],
               "language_code": lang, "transcript_redacted": red, "severity": acu["severity"],
               "fsm_node": state["node"], "veera_unit_id": veera_id,
               "assessed_at_utc": ctx.clock.now().isoformat()}
        await ctx.repo.add_triage(row)
        if not inc.get("_t1_appended"):
            inc["_t1_appended"] = True
            leaf = await merkle_append(
                ctx.ds, ctx.repo, incident_id, "T1_RAKSHAK_ARRIVED",
                {
                    "triage_id": triage_id, "language_code": lang,
                    "catalog_version": ctx.catalog.version, "catalog_sha256": ctx.catalog.sha256,
                },
            )
            inc["merkle_root_hash"] = leaf["new_root_hash"]
            await ctx.repo.save_incident(inc)
            await ctx.bus.emit("merkle.appended", incident_id, {
                k: leaf.get(k) for k in ("leaf_index", "event_type", "payload_sha256", "new_root_hash", "source")
            })
        if TIER_RANK[acu["predicted_iss_tier"]] > TIER_RANK[inc["predicted_iss_tier"]]:
            inc["predicted_iss_tier"] = acu["predicted_iss_tier"]
            await ctx.repo.save_incident(inc)
        if state["node"] == "DONE":
            await set_status(ctx, inc, "TRIAGED", ("DETECTED", "RAKSHAK_MOBILIZED"))

    prompt_ids = [m.prompt_id for m in messages]
    await ctx.bus.emit("triage.updated", incident_id, {
        "triage_id": triage_id, "next_fsm_node": state["node"], "prompt_sequence": prompt_ids, **clinical,
        "shock_index_est": acu["shock_index_est"], "syndromic_vector": acu["syndromic_vector"]})
    if state.get("veera_newly_requested"):
        if veera is None:
            veera = ctx.seed.nearest_ambulance(inc["lat"], inc["lon"], "VEERA")
        await ctx.bus.emit("incident.updated", incident_id, {
            **incident_event(inc), "kind": "VEERA_EXTRICATION_REQUESTED",
            "veera_unit_id": veera_id,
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
            "veera_unit_id": veera_id,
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
        "adapter_mode_served": (
            ctx.mode_served
            if ("gemini" in slots.extractor or asr_engine in ("sarvam_saaras_v3", "bhashini_dhruva"))
            else ("production_nic" if ctx.settings.dpi_adapter_mode == "production_nic" else "sandbox_local")
        ),
    }
