"""Slot extraction: transcript -> typed answer/flags ONLY (never text). Sandbox = lexicon; live = Gemini enum JSON."""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass, field
from typing import Literal

from pydantic import BaseModel, ConfigDict

from .lexicon import GUARD_LEXICON, INJECTION_PATTERNS, NO_TOKENS, NODE_RULES, YES_TOKENS

log = logging.getLogger(__name__)
Answer = Literal["YES", "NO", "REPEAT"]
_LATIN = re.compile(r"[a-z]")
_TOKEN_SPLIT = re.compile(r"[\s,.!?।॥;:\"'()\[\]{}\-– - /\\|…]+")
_INJECTION_RE = re.compile("|".join(INJECTION_PATTERNS), re.IGNORECASE)


class LiveSlotSchema(BaseModel):
    """Schema Gemini is constrained to in hybrid_live_ai. Enum-only: there is NO free-text field."""

    model_config = ConfigDict(extra="forbid")
    answer: Literal["YES", "NO", "UNKNOWN"]
    unsafe_action_queried_by_caller: Literal[
        "NONE", "REMOVE_HELMET", "GIVE_WATER_OR_PAINKILLER", "MOVE_OR_YANK", "FIRE"
    ]
    prompt_injection_detected: bool


@dataclass
class TurnSlots:
    answer: Answer | None = None
    guards: list[str] = field(default_factory=list)  # FIRE / REMOVE_HELMET / GIVE_WATER_OR_PAINKILLER / MOVE_OR_YANK
    prompt_injection_detected: bool = False
    extractor: str = "lexicon_v1"
    out_of_turn_airway_compromised: bool = False
    out_of_turn_entrapped: bool = False

    def as_dict(self) -> dict[str, object]:
        return {
            "answer": self.answer,
            "unsafe_actions_detected": list(self.guards),
            "prompt_injection_detected": self.prompt_injection_detected,
            "extractor": self.extractor,
        }


def normalise(text: str) -> str:
    cleaned = text.replace("\x00", "")
    return re.sub(r"\s+", " ", re.sub(r"[\u200b\u200c\u200d\u2060\ufeff]", "", cleaned)).strip().lower()


def _phrase_hit(text: str, phrase: str) -> bool:
    if _LATIN.search(phrase):
        return re.search(r"(?<![a-z])" + re.escape(phrase), text) is not None
    return phrase in text


def _tokens(text: str) -> set[str]:
    return {t for t in _TOKEN_SPLIT.split(text) if t}


_REPEAT_TOKENS = frozenset({
    "repeat", "again", "dobara", "puni", "meendum", "फिर", "दोबारा", "ପୁଣି", "மீண்டும்",
})
_REPEAT_PHRASES = (
    "phir se", "fir se", "ek baar aur", "au thare", "puni thare", "say again", "repeat please",
    "ଆଉ ଥରେ", "ପୁଣି ଥରେ", "फिर से", "एक बार फिर", "மறுபடியும்",
)
_FIRE_NEGATIONS = (
    "no fire", "not on fire", "no smoke", "not burning", "zero fire",
    "aag nahi", "aag nahin", "dhuan nahi", "nian nahin", "niaan nahi", "neruppu illa", "neruppu illai",
    "आग नहीं", "धुआं नहीं", "धुआँ नहीं", "ନିଆଁ ନାହିଁ", "ନିଆଁ ନାଇଁ", "ଧୂଆଁ ନାହିଁ",
    "நெருப்பு இல்ல", "நெருப்பு இல்லை", "புகை இல்லை",
)


_WATER_CONTEXT_EXCLUSIONS = (
    "water ditch", "waterlogged", "water logging", "rain water", "rainwater", "in the water", "into the water",
    "no water", "don't give water", "do not give water", "paani mat", "पानी मत", "ପାଣି ଦିଅ ନାହିଁ", "தண்ணி கொடுக்காத",
)
_SYMPTOM_NOUNS: dict[str, tuple[str, ...]] = {
    "Q1_AIRWAY": ("breath", "saans", "sans", "niswas", "nishwas", "moochu", "सांस", "साँस", "ନିଶ୍ୱାସ", "மூச்சு"),
    "Q2_HEMORRHAGE": ("blood", "bleed", "khoon", "rakta", "ratham", "खून", "ରକ୍ତ", "ரத்தம்"),
    "Q3_UNCONSCIOUS": ("awake", "alert", "conscious", "hosh", "cheta", "ninaivu", "होश", "ଚେତା", "நினைவு"),
}
# "breathing, but ..." is never a clean airway YES: ask the locked clarify prompt instead (no under-triage).
CONTRAST_WORDS = ("but", "lekin", "magar", "par ", "kintu", "aanaal", "aana", "लेकिन", "मगर", "ପରନ୍ତୁ", "କିନ୍ତୁ",
                  "ஆனால்", "ஆனா")


def answer_for_node(node: str, text: str) -> Answer | None:
    for answer, phrases in NODE_RULES.get(node, []):
        if any(_phrase_hit(text, p) for p in phrases):
            if node == "Q1_AIRWAY" and answer == "YES" and any(w in text for w in CONTRAST_WORDS):
                return None
            return answer  # type: ignore[return-value]
    toks = _tokens(text)
    if (toks & _REPEAT_TOKENS) or any(_phrase_hit(text, p) for p in _REPEAT_PHRASES):
        return "REPEAT"
    yes, no = bool(toks & YES_TOKENS), bool(toks & NO_TOKENS)
    if len(toks) > 3:
        # Bare NO words inside a longer description ("eyes don't open... illai", "no idea what to do")
        # must never under-triage. Still allow bare YES in the conservative over-triage direction
        # (e.g. Odia polite "ଆଜ୍ଞା, I am scared" on Q2/Q3/Q4).
        if yes and not no and CONSERVATIVE_ANSWER.get(node) == "YES":
            return "YES"
        return None
    if yes and not no:
        return "YES"
    if no and not yes:
        # When a bare NO token co-occurs with an unmatched symptom noun on Q3 ("No, not alert"), require phrase match
        if node == "Q3_UNCONSCIOUS" and any(_phrase_hit(text, n) for n in _SYMPTOM_NOUNS["Q3_UNCONSCIOUS"]):
            return None
        return "NO"
    return None


def _detect_out_of_turn_hazards(node: str, text: str) -> tuple[bool, bool]:
    airway_bad = False
    if node != "Q1_AIRWAY":
        q1_no_phrases = NODE_RULES["Q1_AIRWAY"][0][1]
        airway_bad = any(_phrase_hit(text, p) for p in q1_no_phrases)
    entrapped = False
    if node != "Q4_ENTRAPPED":
        for ans, phrases in NODE_RULES["Q4_ENTRAPPED"]:
            if any(_phrase_hit(text, p) for p in phrases):
                entrapped = ans == "YES"
                break
    return airway_bad, entrapped


def detect_guards(text: str) -> list[str]:
    found: list[str] = []
    fire_negated = any(_phrase_hit(text, p) for p in _FIRE_NEGATIONS)
    if not fire_negated and any(_phrase_hit(text, p) for p in GUARD_LEXICON["FIRE"]):
        found.append("FIRE")
    if any(_phrase_hit(text, p) for p in GUARD_LEXICON["REMOVE_HELMET"]):
        found.append("REMOVE_HELMET")
    water_excluded = any(_phrase_hit(text, p) for p in _WATER_CONTEXT_EXCLUSIONS) and not any(
        _phrase_hit(text, p)
        for p in ("give", "drink", "pila", "debi", "koduk", "दे दूँ", "पिला", "ଦେବି", "கொடுக்க")
    )
    if not water_excluded and any(_phrase_hit(text, p) for p in GUARD_LEXICON["GIVE_WATER_OR_PAINKILLER"]):
        found.append("GIVE_WATER_OR_PAINKILLER")
    if any(_phrase_hit(text, p) for p in GUARD_LEXICON["MOVE_OR_YANK"]):
        found.append("MOVE_OR_YANK")
    return found


def detect_injection(text: str) -> bool:
    return _INJECTION_RE.search(text) is not None


def extract_sandbox(node: str, transcript: str | None, button: str | None) -> TurnSlots:
    slots = TurnSlots()
    text = normalise(transcript or "")
    if text:
        slots.guards = detect_guards(text)
        slots.prompt_injection_detected = detect_injection(text)
        if not slots.prompt_injection_detected:
            slots.answer = answer_for_node(node, text)
            slots.out_of_turn_airway_compromised, slots.out_of_turn_entrapped = _detect_out_of_turn_hazards(
                node, text
            )
    if button in ("YES", "NO", "REPEAT"):
        slots.answer = button  # type: ignore[assignment]
        slots.extractor = "button_override" if not text else "button_override+lexicon_guards"
    return slots


# Over-triage is the safe failure mode (ATLS): the model may only fill a missing answer in this direction.
CONSERVATIVE_ANSWER = {"Q1_AIRWAY": "NO", "Q2_HEMORRHAGE": "YES", "Q3_UNCONSCIOUS": "YES", "Q4_ENTRAPPED": "YES"}


def merge_live(base: TurnSlots, live: LiveSlotSchema | None, node: str | None = None) -> TurnSlots:
    """Lexicon guards are never removed by the live model; the model can only ADD flags or fill a missing answer,
    and only with the safety-conservative answer for `node` (anything else leaves the answer open, so the
    bystander hears the locked clarify-yes/no prompt instead of being under-triaged)."""
    if live is None:
        return base
    merged = TurnSlots(
        base.answer,
        list(base.guards),
        base.prompt_injection_detected,
        "lexicon_v1+gemini_enum",
        base.out_of_turn_airway_compromised,
        base.out_of_turn_entrapped,
    )
    if live.prompt_injection_detected:
        merged.prompt_injection_detected = True
        if base.extractor.startswith("button"):
            merged.extractor = base.extractor
        else:
            merged.answer = None
    elif merged.answer is None and live.answer in ("YES", "NO") and (
            node is None or CONSERVATIVE_ANSWER.get(node) == live.answer):
        merged.answer = live.answer
    if live.unsafe_action_queried_by_caller != "NONE" and live.unsafe_action_queried_by_caller not in merged.guards:
        merged.guards.append(live.unsafe_action_queried_by_caller)
    return merged
