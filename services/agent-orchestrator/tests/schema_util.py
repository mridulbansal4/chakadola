"""Validate responses against api/openapi.yaml component schemas (OpenAPI 3.1 == JSON Schema 2020-12)."""

from __future__ import annotations

from functools import cache
from typing import Any

import jsonschema
import yaml
from conftest import REPO


@cache
def _spec() -> dict[str, Any]:
    return yaml.safe_load((REPO / "api" / "openapi.yaml").read_text(encoding="utf-8"))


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
