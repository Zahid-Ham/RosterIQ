"""Version 1 API router aggregation."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.conflicts import router as conflicts_router
from app.api.v1.demo import router as demo_router
from app.api.v1.health import router as health_router
from app.api.v1.overview import router as overview_router
from app.api.v1.resources import router as resources_router
from app.api.v1.rosters import router as rosters_router

api_v1_router = APIRouter()
api_v1_router.include_router(health_router)
api_v1_router.include_router(demo_router)
api_v1_router.include_router(overview_router)
api_v1_router.include_router(resources_router)
api_v1_router.include_router(rosters_router)
api_v1_router.include_router(conflicts_router)
