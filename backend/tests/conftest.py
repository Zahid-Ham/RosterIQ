"""Shared pytest fixtures for RosterIQ backend tests."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.main import create_app
from app.repositories.factory import get_repository
from app.repositories.in_memory import InMemoryRepository


@pytest.fixture
def test_settings() -> Settings:
    return Settings(
        app_env="test",
        app_version="0.1.0",
        repository_backend="in_memory",
        cors_origins="http://localhost:5173",
    )


@pytest.fixture
def repository() -> InMemoryRepository:
    return InMemoryRepository()


@pytest.fixture
def client(test_settings: Settings, repository: InMemoryRepository) -> TestClient:
    app = create_app(test_settings)
    app.dependency_overrides[get_settings] = lambda: test_settings
    app.dependency_overrides[get_repository] = lambda: repository
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
