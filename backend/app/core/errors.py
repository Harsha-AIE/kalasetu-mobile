"""One error format for the whole API: {"error": {"code", "message", "details"?}}."""

import logging
from typing import Any, Optional

from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)

_DEFAULT_CODES = {
    400: "bad_request",
    401: "unauthorized",
    403: "forbidden",
    404: "not_found",
    405: "method_not_allowed",
    409: "conflict",
    413: "payload_too_large",
    415: "unsupported_media_type",
    422: "validation_error",
    429: "rate_limited",
    501: "not_implemented",
    502: "bad_gateway",
    503: "service_unavailable",
}


class AppError(Exception):
    """Raise from any handler or service to return a clean error response."""

    def __init__(self, status_code: int, code: str, message: str, details: Optional[Any] = None) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details


def bad_request(message: str, code: str = "bad_request", details: Any = None) -> AppError:
    return AppError(status.HTTP_400_BAD_REQUEST, code, message, details)


def unauthorized(message: str = "Please sign in again.", code: str = "unauthorized") -> AppError:
    return AppError(status.HTTP_401_UNAUTHORIZED, code, message)


def forbidden(message: str = "You do not have access to this.", code: str = "forbidden") -> AppError:
    return AppError(status.HTTP_403_FORBIDDEN, code, message)


def not_found(entity: str = "Resource", code: str = "not_found") -> AppError:
    return AppError(status.HTTP_404_NOT_FOUND, code, f"{entity} not found.")


def conflict(message: str, code: str = "conflict") -> AppError:
    return AppError(status.HTTP_409_CONFLICT, code, message)


def rate_limited(message: str, code: str = "rate_limited") -> AppError:
    return AppError(status.HTTP_429_TOO_MANY_REQUESTS, code, message)


def not_implemented(owner: str) -> AppError:
    """Placeholder for phase-2 endpoints. `owner` names the agent that implements it."""
    return AppError(status.HTTP_501_NOT_IMPLEMENTED, "not_implemented", f"Not implemented yet (owner: {owner}).")


def _body(code: str, message: str, details: Any = None) -> dict:
    error: dict[str, Any] = {"code": code, "message": message}
    if details is not None:
        error["details"] = details
    return {"error": error}


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content=jsonable_encoder(_body(exc.code, exc.message, exc.details)))

    @app.exception_handler(StarletteHTTPException)
    async def _http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = _DEFAULT_CODES.get(exc.status_code, "error")
        message = exc.detail if isinstance(exc.detail, str) else code.replace("_", " ").capitalize()
        return JSONResponse(status_code=exc.status_code, content=_body(code, message), headers=getattr(exc, "headers", None))

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        details = [
            {"field": ".".join(str(p) for p in err.get("loc", []) if p != "body"), "message": err.get("msg", "")}
            for err in exc.errors()
        ]
        first = details[0] if details else None
        message = f"{first['field']}: {first['message']}" if first and first["field"] else "Some fields are not valid."
        return JSONResponse(status_code=422, content=_body("validation_error", message, details))

    @app.exception_handler(Exception)
    async def _unhandled(request: Request, exc: Exception) -> JSONResponse:
        # Log the full exception, but never return its text to the client.
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(status_code=500, content=_body("internal_error", "Something went wrong. Please try again."))
