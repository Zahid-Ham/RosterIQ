"""REST API endpoint for retrieving filtered roster conflicts."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from app.core.auth import AuthContext, get_auth_context
from app.repositories.base import BaseRepository
from app.repositories.factory import get_repository
from app.schemas.conflict_resolution import ConflictRecommendationsResponse
from app.schemas.domain import PaginatedResponse
from app.schemas.roster import Conflict
from app.services import conflict_resolution_service as resolution_svc
from app.services import roster_service as svc

router = APIRouter(prefix="/rosters", tags=["conflicts"])


@router.get("/{roster_id}/conflicts", response_model=PaginatedResponse[Conflict])
def list_roster_conflicts(
    roster_id: str,
    severity: str | None = None,
    conflictType: str | None = None,
    brandId: str | None = None,
    employeeId: str | None = None,
    date: str | None = None,
    blocking: bool | None = None,
    revision: int | None = None,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=200, ge=1, le=2000),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    meta = svc.get_roster(repo, auth.workspace_id, roster_id)
    target_rev = revision or meta.revision
    rows = svc._list_all_matching(
        repo,
        "rosterConflicts",
        auth.workspace_id,
        {
            "rosterId": roster_id,
            "revision": target_rev,
            "severity": severity,
            "conflictType": conflictType,
            "date": date,
            "blocking": blocking,
        },
    )

    if brandId:
        rows = [r for r in rows if brandId in (r.get("brandIds") or [])]
    if employeeId:
        rows = [r for r in rows if employeeId in (r.get("employeeIds") or [])]

    rows.sort(key=lambda r: (not r.get("blocking", False), r.get("date") or "", r.get("conflictType", "")))
    total = len(rows)
    start = (page - 1) * pageSize
    return {"items": rows[start : start + pageSize], "total": total, "page": page, "pageSize": pageSize}


@router.get(
    "/{roster_id}/conflicts/{conflict_id}/recommendations",
    response_model=ConflictRecommendationsResponse,
)
def get_conflict_recommendations_endpoint(
    roster_id: str,
    conflict_id: str,
    revision: int | None = Query(default=None, ge=1),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return resolution_svc.get_conflict_recommendations(
        repo,
        auth.workspace_id,
        roster_id,
        conflict_id,
        revision=revision,
    )
