"""Standardized API error types and FastAPI exception handlers."""

from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from google.api_core.exceptions import (
    ResourceExhausted,
    ServiceUnavailable,
    DeadlineExceeded,
)
from starlette.exceptions import HTTPException as StarletteHTTPException


logger = logging.getLogger("rosteriq.errors")


class AppError(Exception):
    """Domain or application error carrying a stable machine-readable code."""

    def __init__(
        self,
        code: str,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        details: Any = None,
    ) -> None:
        super().__init__(message)

        self.code = code
        self.message = message
        self.status_code = status_code
        self.details = details


def _error_payload(
    code: str,
    message: str,
    details: Any = None,
) -> dict[str, Any]:
    """Build a standardized API error response."""

    return {
        "code": code,
        "message": message,
        "details": details if details is not None else {},
    }


def register_exception_handlers(app: FastAPI) -> None:
    """Register uniform JSON error handlers matching
    {code, message, details}.
    """

    # ---------------------------------------------------------
    # Application and domain errors
    # ---------------------------------------------------------

    @app.exception_handler(AppError)
    async def handle_app_error(
        _request: Request,
        exc: AppError,
    ) -> JSONResponse:

        return JSONResponse(
            status_code=exc.status_code,
            content=jsonable_encoder(
                _error_payload(
                    exc.code,
                    exc.message,
                    exc.details,
                )
            ),
        )

    # ---------------------------------------------------------
    # Standard HTTP exceptions
    # ---------------------------------------------------------

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(
        _request: Request,
        exc: StarletteHTTPException,
    ) -> JSONResponse:

        code_map = {
            400: "BAD_REQUEST",
            401: "UNAUTHORIZED",
            403: "FORBIDDEN",
            404: "NOT_FOUND",
            405: "METHOD_NOT_ALLOWED",
            409: "CONFLICT",
            422: "VALIDATION_ERROR",
            429: "TOO_MANY_REQUESTS",
            500: "INTERNAL_ERROR",
            502: "BAD_GATEWAY",
            503: "SERVICE_UNAVAILABLE",
            504: "GATEWAY_TIMEOUT",
        }

        return JSONResponse(
            status_code=exc.status_code,
            headers=exc.headers,
            content=_error_payload(
                code=code_map.get(
                    exc.status_code,
                    "HTTP_ERROR",
                ),
                message=str(exc.detail),
            ),
        )

    # ---------------------------------------------------------
    # Request validation errors
    # ---------------------------------------------------------

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:

        return JSONResponse(
            status_code=422,
            content=_error_payload(
                code="VALIDATION_ERROR",
                message="Request validation failed.",
                details={
                    "errors": jsonable_encoder(
                        exc.errors()
                    )
                },
            ),
        )

    # ---------------------------------------------------------
    # Firebase / Firestore quota exhaustion
    # ---------------------------------------------------------

    @app.exception_handler(ResourceExhausted)
    async def handle_resource_exhausted(
        _request: Request,
        exc: ResourceExhausted,
    ) -> JSONResponse:

        logger.warning(
            "Cloud database resource or quota limit reached."
        )

        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=_error_payload(
                code="DATABASE_QUOTA_EXCEEDED",
                message=(
                    "The cloud database has temporarily "
                    "reached its usage or resource limit. "
                    "Please try again later."
                ),
                details={
                    "service": "firestore",
                    "temporary": True,
                },
            ),
        )

    # ---------------------------------------------------------
    # Temporary database service unavailability
    # ---------------------------------------------------------

    @app.exception_handler(ServiceUnavailable)
    async def handle_service_unavailable(
        _request: Request,
        exc: ServiceUnavailable,
    ) -> JSONResponse:

        logger.warning(
            "Cloud database service is temporarily unavailable."
        )

        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=_error_payload(
                code="DATABASE_UNAVAILABLE",
                message=(
                    "The cloud database is temporarily "
                    "unavailable. Please try again later."
                ),
                details={
                    "service": "firestore",
                    "temporary": True,
                },
            ),
        )

    # ---------------------------------------------------------
    # Database operation timeout
    # ---------------------------------------------------------

    @app.exception_handler(DeadlineExceeded)
    async def handle_deadline_exceeded(
        _request: Request,
        exc: DeadlineExceeded,
    ) -> JSONResponse:

        logger.warning(
            "Cloud database operation exceeded its deadline."
        )

        return JSONResponse(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            content=_error_payload(
                code="DATABASE_TIMEOUT",
                message=(
                    "The database operation took longer "
                    "than expected. Refresh the current "
                    "data before retrying."
                ),
                details={
                    "service": "firestore",
                    "temporary": True,
                },
            ),
        )

    # ---------------------------------------------------------
    # Unexpected server errors
    # ---------------------------------------------------------

    @app.exception_handler(Exception)
    async def handle_unexpected_error(
        _request: Request,
        exc: Exception,
    ) -> JSONResponse:

        logger.exception(
            "Unhandled server exception: %s",
            type(exc).__name__,
        )

        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=_error_payload(
                code="INTERNAL_ERROR",
                message=(
                    "An unexpected internal error occurred."
                ),
            ),
        )
