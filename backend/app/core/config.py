"""Application configuration backed by environment variables."""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed runtime settings with strict production safety checks."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "RosterIQ"
    app_env: Literal["development", "test", "production"] = "development"
    app_version: str = "0.1.0"
    api_prefix: str = "/api/v1"
    host: str = "127.0.0.1"
    port: int = Field(default=8000, ge=1, le=65535)

    repository_backend: Literal["in_memory", "firestore"] = "in_memory"
    cors_origins: str = "http://localhost:5173"

    firebase_project_id: str = ""
    google_application_credentials: str = ""
    groq_api_key: str = ""
    solver_timeout_seconds: int = Field(default=10, ge=1, le=300)

    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"

    @field_validator("api_prefix")
    @classmethod
    def validate_api_prefix(cls, value: str) -> str:
        cleaned = value.strip().rstrip("/")
        if not cleaned.startswith("/"):
            raise ValueError("API_PREFIX must start with '/'.")
        return cleaned

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        return origins

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        if self.app_env == "production":
            if self.repository_backend != "firestore":
                raise ValueError(
                    "Production environment requires REPOSITORY_BACKEND=firestore."
                )
            if not self.firebase_project_id.strip():
                raise ValueError(
                    "Production environment requires FIREBASE_PROJECT_ID to be set."
                )
            origins = self.cors_origin_list
            if not origins:
                raise ValueError(
                    "Production environment requires explicit CORS_ORIGINS."
                )
            if "*" in origins:
                raise ValueError(
                    "Wildcard '*' is not permitted in CORS_ORIGINS for production."
                )
        return self


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
