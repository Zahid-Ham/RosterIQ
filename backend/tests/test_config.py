"""Tests for environment configuration and production safety checks."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_default_development_settings_allow_in_memory_without_firebase() -> None:
    settings = Settings(
        app_env="development",
        repository_backend="in_memory",
        firebase_project_id="",
        google_application_credentials="",
        _env_file=None,
    )

    assert settings.repository_backend == "in_memory"
    assert settings.firebase_project_id == ""


def test_invalid_api_prefix_rejected() -> None:
    with pytest.raises(ValidationError):
        Settings(api_prefix="api/v1")


def test_invalid_repository_backend_rejected() -> None:
    with pytest.raises(ValidationError):
        Settings(repository_backend="sqlite")  # type: ignore[arg-type]


def test_production_rejects_in_memory_repository() -> None:
    with pytest.raises(ValidationError, match="firestore"):
        Settings(
            app_env="production",
            repository_backend="in_memory",
            firebase_project_id="demo-proj",
            cors_origins="https://rosteriq.example.com",
        )


def test_production_requires_firebase_project_id() -> None:
    with pytest.raises(ValidationError, match="FIREBASE_PROJECT_ID"):
        Settings(
            app_env="production",
            repository_backend="firestore",
            firebase_project_id="",
            cors_origins="https://rosteriq.example.com",
        )


def test_production_rejects_wildcard_cors() -> None:
    with pytest.raises(ValidationError, match="Wildcard"):
        Settings(
            app_env="production",
            repository_backend="firestore",
            firebase_project_id="demo-proj",
            cors_origins="*",
        )


def test_valid_production_configuration_passes() -> None:
    settings = Settings(
        app_env="production",
        repository_backend="firestore",
        firebase_project_id="rosteriq-prod",
        cors_origins="https://rosteriq.vercel.app",
    )
    assert settings.app_env == "production"
    assert settings.cors_origin_list == ["https://rosteriq.vercel.app"]
