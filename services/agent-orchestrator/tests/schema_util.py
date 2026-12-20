"""Validate responses against api/openapi.yaml component schemas (OpenAPI 3.1 == JSON Schema 2020-12)."""

from __future__ import annotations

import json
import re
from functools import cache
from typing import Any

import jsonschema
import yaml
from conftest import REPO

from chakadola_orchestrator.app import _fix_yaml11_bool_enums

_UNQUOTED_DESC_RE = re.compile(r"^(\s*(?:description|summary):\s+)(?![\"'|>])(.+:\s+.+)$", re.MULTILINE)


@cache
def _spec() -> dict[str, Any]:
    text = (REPO / "api" / "openapi.yaml").read_text(encoding="utf-8")
    try:
        raw = yaml.safe_load(text)
    except yaml.YAMLError:
        repaired = _UNQUOTED_DESC_RE.sub(lambda m: f"{m.group(1)}{json.dumps(m.group(2).strip())}", text)
        raw = yaml.safe_load(repaired)
    return _fix_yaml11_bool_enums(raw)


def validate(instance: Any, component: str | None = None, schema: dict[str, Any] | None = None) -> None:
    spec = _spec()
    target = schema if schema is not None else {"$ref": f"#/components/schemas/{component}"}
    full = {**target, "components": spec["components"]}
    jsonschema.validate(instance, full, cls=jsonschema.Draft202012Validator,
                        format_checker=jsonschema.Draft202012Validator.FORMAT_CHECKER)


def path_schema(path: str, method: str, status: str) -> dict[str, Any]:
    op = _spec()["paths"][path][method]
    content = op["responses"][status]["content"]
    return next(iter(content.values()))["schema"]
