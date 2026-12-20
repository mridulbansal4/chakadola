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
        ref = str(node["$ref"]).removeprefix("#/").split("/")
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
        return {
            k: (URN + v if k == "$ref" and isinstance(v, str) and v.startswith("#") else _reroot(v))
            for k, v in node.items()
        }
    if isinstance(node, list):
        return [_reroot(x) for x in node]
    return node


def example_for(schema: dict[str, Any] | None) -> Any:
    """Build an example instance from `example`/`const`/`default`/`enum` hints, recursively."""
    if schema is None:
        return None
    s = _resolve(schema)
    if "example" in s:
        return copy.deepcopy(s["example"])
    if "const" in s:
        return copy.deepcopy(s["const"])
    if "default" in s:
        return copy.deepcopy(s["default"])
    if "enum" in s:
        non_null = [v for v in s["enum"] if v is not None]
        return copy.deepcopy(non_null[0] if non_null else s["enum"][0])
    for key in ("allOf", "oneOf", "anyOf"):
        if key in s:
            if key == "allOf":
                merged: dict[str, Any] = {}
                for sub in s[key]:
                    val = example_for(sub)
                    if isinstance(val, dict):
                        merged.update(val)
                if merged:
                    return merged
            return example_for(s[key][0])
    raw_t = s.get("type")
    if isinstance(raw_t, list):
        non_null_t = [x for x in raw_t if x != "null"]
        t = non_null_t[0] if non_null_t else "null"
    else:
        t = raw_t
    if t == "object" or "properties" in s:
        out: dict[str, Any] = {}
        for k, v in s.get("properties", {}).items():
            ev = example_for(v)
            if ev is not None:
                out[k] = ev
        return out
    if t == "array":
        item = example_for(s.get("items", {}))
        return [] if item is None else [item]
    if t == "string":
        fmt = s.get("format")
        if fmt == "uuid":
            return "550e8400-e29b-41d4-a716-446655440000"
        if fmt == "date-time":
            return "2026-12-18T14:58:12Z"
        if fmt == "uri":
            return "https://chakadola.in/example"
        min_len = int(s.get("minLength") or 0)
        return "a" * max(1, min_len) if min_len > 1 else "x"
    return {"integer": 1, "number": 1.0, "boolean": True, "null": None}.get(str(t))


def request_example(path: str, method: str) -> Any:
    rb = operation(path, method).get("requestBody")
    if not rb:
        return None
    rb = _resolve(rb)
    media = rb["content"]["application/json"]
    if "example" in media:
        return copy.deepcopy(media["example"])
    if "examples" in media and isinstance(media["examples"], dict) and media["examples"]:
        first_ex = next(iter(media["examples"].values()))
        resolved_ex = _resolve(first_ex) if isinstance(first_ex, dict) else first_ex
        if isinstance(resolved_ex, dict) and "value" in resolved_ex:
            return copy.deepcopy(resolved_ex["value"])
    return example_for(media["schema"])
