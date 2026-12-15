"""Health check endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.repositories.base import BaseRepository
from app.repositories.factory import get_repository
from app.schemas.common import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check(
    settings: Settings = Depends(get_settings),
    repository: BaseRepository = Depends(get_repository),
) -> HealthResponse:
    """Return non-sensitive service health and active repository mode."""
    return HealthResponse(
        status="ok",
        service="rosteriq-api",
        version=settings.app_version,
        environment=settings.app_env,
        repository=repository.backend_name,
    )
