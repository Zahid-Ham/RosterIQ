"""Workspace, demo scenario initialization, reset, and summary routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status

from app.core.auth import AuthContext, get_auth_context
from app.core.errors import AppError
from app.repositories.base import BaseRepository
from app.repositories.factory import get_repository
from app.schemas.domain import (
    DatasetSummaryResponse,
    DemoInitializeRequest,
    DemoResetRequest,
    DemoScenarioInfo,
    WorkspaceResponse,
)
from app.services.demo_seed import SCENARIOS, compute_dataset_summary, seed_workspace
from app.utils.time_utils import utc_now_iso

router = APIRouter(tags=["workspace-demo"])


@router.get("/workspace", response_model=WorkspaceResponse)
def get_workspace(
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
) -> WorkspaceResponse:
    """Return metadata for the caller's authorized workspace."""
    existing = repo.get("workspaces", auth.workspace_id, auth.workspace_id)
    if existing:
        return WorkspaceResponse(**existing)

    now = utc_now_iso()
    created = repo.upsert(
        "workspaces",
        auth.workspace_id,
        auth.workspace_id,
        {
            "name": "RosterIQ Demo Workspace",
            "ownerId": auth.actor_id,
            "timezone": "Asia/Kolkata",
            "workspaceType": "development" if auth.auth_mode == "development" else "demo",
            "scenario": None,
            "demo": True,
            "createdAt": now,
            "updatedAt": now,
        },
    )
    return WorkspaceResponse(**created)


@router.get("/demo/scenarios", response_model=list[DemoScenarioInfo])
def list_demo_scenarios() -> list[DemoScenarioInfo]:
    """Return available deterministic demo scenarios."""
    return SCENARIOS


@router.post("/demo/initialize", response_model=DatasetSummaryResponse)
def initialize_demo(
    payload: DemoInitializeRequest,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
) -> DatasetSummaryResponse:
    """Idempotently seed ONLY the caller's isolated workspace."""
    return seed_workspace(
        repo,
        auth.workspace_id,
        auth.actor_id,
        scenario=payload.scenario,
        force_reset=payload.forceReset,
        workspace_type="development" if auth.auth_mode == "development" else "demo",
    )


@router.post("/demo/reset", response_model=DatasetSummaryResponse)
def reset_demo(
    payload: DemoResetRequest,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
) -> DatasetSummaryResponse:
    """Reset and reseed ONLY the caller's authorized demo workspace."""
    existing = repo.get("workspaces", auth.workspace_id, auth.workspace_id)
    if existing and not existing.get("demo", False) and existing.get("workspaceType") == "standard":
        raise AppError(
            code="RESET_NOT_ALLOWED",
            message="Demo reset is only allowed on isolated demo or development workspaces.",
            status_code=status.HTTP_403_FORBIDDEN,
        )
    return seed_workspace(
        repo,
        auth.workspace_id,
        auth.actor_id,
        scenario=payload.scenario,
        force_reset=True,
        workspace_type="development" if auth.auth_mode == "development" else "demo",
    )


@router.get("/demo/summary", response_model=DatasetSummaryResponse)
def get_demo_summary(
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
) -> DatasetSummaryResponse:
    """Compute live dataset summary statistics from the caller's workspace."""
    return compute_dataset_summary(repo, auth.workspace_id)
