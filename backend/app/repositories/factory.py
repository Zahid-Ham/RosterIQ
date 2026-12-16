"""Repository factory and FastAPI dependency provider."""

from __future__ import annotations

from functools import lru_cache

from app.core.config import Settings, get_settings
from app.repositories.base import BaseRepository
from app.repositories.cached import CachedRepository
from app.repositories.firestore import FirestoreRepository
from app.repositories.in_memory import InMemoryRepository


def create_repository(settings: Settings) -> BaseRepository:
    """Instantiate the configured repository backend."""

    if settings.repository_backend == "in_memory":
        return InMemoryRepository()

    if settings.repository_backend == "firestore":
        return CachedRepository(
            FirestoreRepository(settings)
        )

    raise ValueError(
        f"Unsupported repository backend: "
        f"{settings.repository_backend}"
    )


@lru_cache(maxsize=1)
def _cached_repository() -> BaseRepository:
    """Reuse one repository instance within the backend process."""

    return create_repository(get_settings())


def get_repository() -> BaseRepository:
    """Return the active repository instance."""

    return _cached_repository()
