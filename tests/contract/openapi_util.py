"""Helpers: build example requests and validate responses against api/openapi.yaml."""

from __future__ import annotations

import copy
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml
from jsonschema import Draft202012Validator
from referencing import Registry, Resource

SPEC_PATH = Path(__file__).resolve().parents[2] / "api" / "openapi.yaml"
URN = "urn:chakadola:openapi"


@lru_cache(maxsize=1)
def spec() -> dict[str, Any]:
    return yaml.safe_load(SPEC_PATH.read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def registry() -> Registry:
    return Registry().with_resource(URN, Resource.from_contents(spec(), default_specification=_draft()))


def _draft():  # noqa: ANN202
    from referencing.jsonschema import DRAFT202012

    return DRAFT202012


def _resolve(node: dict[str, Any]) -> dict[str, Any]:
    while isinstance(node, dict) and "$ref" in node:
        ref = node["$ref"].lstrip("#/").split("/")
        cur: Any = spec()
        for part in ref:
            cur = cur[part]
        node = cur
    return node


def operation(path: str, method: str) -> dict[str, Any]:
    return spec()["paths"][path][method.lower()]


def response_schema(path: str, method: str, status: int) -> dict[str, Any] | None:
    resp = _resolve(operation(path, method)["responses"].get(str(status), {}))
    content = resp.get("content", {})
    for ctype in ("application/json", "application/geo+json", "application/problem+json"):
        if ctype in content:
            return content[ctype]["schema"]
    return None


def validate_response(path: str, method: str, status: int, body: Any) -> None:
    schema = response_schema(path, method, status)
    assert schema is not None, f"no JSON schema documented for {method} {path} {status}"
    rooted = _reroot(copy.deepcopy(schema))
    validator = Draft202012Validator(rooted, registry=registry(), format_checker=Draft202012Validator.FORMAT_CHECKER)
    errors = sorted(validator.iter_errors(body), key=lambda e: list(e.path))
    assert not errors, f"{method} {path} {status} schema errors: " + "; ".join(
        f"{'/'.join(map(str, e.path))}: {e.message[:160]}" for e in errors[:8]
    )


def _reroot(node: Any) -> Any:
    if isinstance(node, dict):
        return {k: (URN + v if k == "$ref" and isinstance(v, str) and v.startswith("#") else _reroot(v)) for k, v in node.items()}
    if isinstance(node, list):
        return [_reroot(x) for x in node]
    return node


def example_for(schema: dict[str, Any] | None) -> Any:
    """Build an example instance from `example`/`default`/`enum` hints, recursively."""
    if schema is None:
        return None
    s = _resolve(schema)
    if "example" in s:
        return copy.deepcopy(s["example"])
    if "default" in s:
        return copy.deepcopy(s["default"])
    if "enum" in s:
        return s["enum"][0]
    for key in ("allOf", "oneOf", "anyOf"):
        if key in s:
            return example_for(s[key][0])
    t = s.get("type")
    if t == "object" or "properties" in s:
        return {k: example_for(v) for k, v in s.get("properties", {}).items() if example_for(v) is not None}
    if t == "array":
        item = example_for(s.get("items", {}))
        return [] if item is None else [item]
    return {"string": "x", "integer": 1, "number": 1.0, "boolean": True}.get(str(t))


def request_example(path: str, method: str) -> Any:
    rb = operation(path, method).get("requestBody")
    if not rb:
        return None
    rb = _resolve(rb)
    return example_for(rb["content"]["application/json"]["schema"])
