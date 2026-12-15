"""RosterIQ FastAPI application entrypoint."""

from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_v1_router
from app.core.config import Settings, get_settings
from app.core.errors import register_exception_handlers
from app.core.logging import configure_logging

logger = logging.getLogger("rosteriq.app")


def create_app(settings: Settings | None = None) -> FastAPI:
    """Application factory enabling clean configuration overrides in tests."""
    active_settings = settings or get_settings()
    configure_logging(active_settings.log_level)

    app = FastAPI(
        title=f"{active_settings.app_name} API",
        version=active_settings.app_version,
        docs_url="/docs" if active_settings.app_env != "production" else None,
        redoc_url="/redoc" if active_settings.app_env != "production" else None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=active_settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)
    app.include_router(api_v1_router, prefix=active_settings.api_prefix)

    logger.info(
        "Initialized %s v%s (env=%s, repository=%s)",
        active_settings.app_name,
        active_settings.app_version,
        active_settings.app_env,
        active_settings.repository_backend,
    )
    return app


app = create_app()
