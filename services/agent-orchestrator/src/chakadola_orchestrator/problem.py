"""RFC 9457 application/problem+json helpers."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

PROBLEM_BASE = "https://chakadola.in/problems/"


class ProblemError(Exception):
    def __init__(self, status: int, error_code: str, title: str, detail: str, **extra: Any) -> None:
        super().__init__(detail)
        self.status = status
        self.error_code = error_code
        self.title = title
        self.detail = detail
        self.extra = extra


def problem_response(
    status: int, error_code: str, title: str, detail: str, instance: str | None = None, **extra: Any
) -> JSONResponse:
    body: dict[str, Any] = {
        "type": PROBLEM_BASE + error_code.lower().replace("_", "-"),
        "title": title,
        "status": status,
        "detail": detail,
        "error_code": error_code,
        "trace_id": uuid.uuid4().hex,
    }
    if instance:
        body["instance"] = instance
    body.update(extra)
    return JSONResponse(body, status_code=status, media_type="application/problem+json")


def downstream_unavailable(service: str) -> ProblemError:
    return ProblemError(
        503,
        "DOWNSTREAM_UNAVAILABLE",
        "Downstream service unavailable",
        f"The {service} service is not reachable; this route cannot be served in degraded mode.",
        service=service,
    )


def not_found(what: str, ident: str) -> ProblemError:
    return ProblemError(404, "NOT_FOUND", f"{what} not found", f"No {what} with id {ident}.")


def install_problem_handlers(app: FastAPI) -> None:
    @app.exception_handler(ProblemError)
    async def _problem(request: Request, exc: ProblemError) -> JSONResponse:
        return problem_response(exc.status, exc.error_code, exc.title, exc.detail, str(request.url.path), **exc.extra)

    @app.exception_handler(RequestValidationError)
    async def _validation(request: Request, exc: RequestValidationError) -> JSONResponse:
        errors = [{"loc": list(e.get("loc", [])), "msg": e.get("msg", "")} for e in exc.errors()]
        return problem_response(
            422, "VALIDATION_FAILED", "Request validation failed", "Payload does not match the openapi schema.",
            str(request.url.path), errors=errors,
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        return problem_response(
            exc.status_code, f"HTTP_{exc.status_code}", "HTTP error", str(exc.detail), str(request.url.path)
        )
