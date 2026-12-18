"""Locked ATLS protocol catalog + the R-01 zero-hallucination output guard."""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

LANGS = ("en", "hi", "or", "ta")


class R01Violation(AssertionError):
    """Raised when anything other than a byte-identical catalog entry is about to leave the system."""


@dataclass(frozen=True)
class OutboundMessage:
    prompt_id: str
    language_code: str
    text: str

    def as_dict(self) -> dict[str, str]:
        return {"prompt_id": self.prompt_id, "language_code": self.language_code, "text": self.text}


class ProtocolCatalog:
    def __init__(self, path: Path) -> None:
        raw = path.read_bytes()
        self.sha256 = hashlib.sha256(raw).hexdigest()
        self.doc: dict[str, Any] = json.loads(raw.decode("utf-8"))
        self.prompts: dict[str, dict[str, Any]] = self.doc["prompts"]
        self.version: str = self.doc["version"]
        self.review_status: str = self.doc["clinical_review_status"]
        for pid, entry in self.prompts.items():
            missing = [lang for lang in LANGS if not entry["text"].get(lang)]
            if missing:
                raise ValueError(f"catalog entry {pid} missing languages {missing}")

    @property
    def ids(self) -> frozenset[str]:
        return frozenset(self.prompts)

    def message(self, prompt_id: str, language_code: str) -> OutboundMessage:
        lang = language_code if language_code in LANGS else "en"
        if prompt_id not in self.prompts:
            raise R01Violation(f"FATAL R-01 VIOLATION: {prompt_id!r} is not a catalog protocol id")
        msg = OutboundMessage(prompt_id, lang, self.prompts[prompt_id]["text"][lang])
        self.guard(msg)
        return msg

    def guard(self, msg: OutboundMessage) -> OutboundMessage:
        """Assert the outbound message is byte-identical to a locked catalog entry."""
        entry = self.prompts.get(msg.prompt_id)
        if entry is None:
            raise R01Violation(f"FATAL R-01 VIOLATION: unknown protocol id {msg.prompt_id!r}")
        expected = entry["text"].get(msg.language_code)
        if expected is None or expected.encode("utf-8") != msg.text.encode("utf-8"):
            raise R01Violation(
                f"FATAL R-01 VIOLATION: text for {msg.prompt_id}/{msg.language_code} is not catalog text"
            )
        return msg

    def is_catalog_text(self, text: str) -> bool:
        b = text.encode("utf-8")
        return any(t.encode("utf-8") == b for e in self.prompts.values() for t in e["text"].values())
