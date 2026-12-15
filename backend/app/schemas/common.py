"""Shared API response schemas."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class ErrorResponse(BaseModel):
    """Uniform error envelope returned across all API routes."""

    code: str
    message: str
    details: dict[str, Any] = Field(default_factory=dict)


class HealthResponse(BaseModel):
    """Safe, non-sensitive service health status response."""

    status: str = "ok"
    service: str = "rosteriq-api"
    version: str
    environment: str
    repository: str
