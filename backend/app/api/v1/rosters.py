"""REST API endpoints for roster generation, retrieval, validation, and publication."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from app.core.auth import AuthContext, get_auth_context
from app.repositories.base import BaseRepository
from app.repositories.factory import get_repository
from app.schemas.domain import PaginatedResponse
from app.schemas.roster import (
    ApplyEditsResponse,
    EditImpactPreviewResponse,
    EditPreviewRequest,
    ProcessDayCoverage,
    RosterDay,
    RosterGenerateRequest,
    RosterGenerateResponse,
    RosterMetadata,
    RosterPublishRequest,
    RosterRevisionSummary,
    RosterValidateRequest,
    ValidationResult,
)
from app.services import roster_service as svc

router = APIRouter(prefix="/rosters", tags=["rosters"])


@router.post("/generate", response_model=RosterGenerateResponse)
async def generate_roster_endpoint(
    payload: RosterGenerateRequest,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return await svc.generate_roster(repo, auth.workspace_id, auth.actor_id, payload)


@router.get("", response_model=PaginatedResponse[RosterMetadata])
def list_rosters_endpoint(
    month: int | None = Query(default=None, ge=1, le=12),
    year: int | None = Query(default=None, ge=2020, le=2035),
    lifecycleStatus: str | None = None,
    validationStatus: str | None = None,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=20, ge=1, le=100),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    items, total = svc.list_rosters(
        repo,
        auth.workspace_id,
        month=month,
        year=year,
        lifecycle_status=lifecycleStatus,
        validation_status=validationStatus,
        page=page,
        page_size=pageSize,
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


@router.get("/{roster_id}", response_model=RosterMetadata)
def get_roster_endpoint(
    roster_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.get_roster(repo, auth.workspace_id, roster_id)


@router.get("/{roster_id}/days", response_model=PaginatedResponse[RosterDay])
def get_roster_days(
    roster_id: str,
    employeeId: str | None = None,
    status: str | None = None,
    dateFrom: str | None = None,
    dateTo: str | None = None,
    podId: str | None = None,
    brandId: str | None = None,
    processId: str | None = None,
    revision: int | None = None,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=200, ge=1, le=1500),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    meta = svc.get_roster(repo, auth.workspace_id, roster_id)
    target_rev = revision or meta.revision
    rows = svc._list_all_matching(
        repo,
        "rosterDays",
        auth.workspace_id,
        {"rosterId": roster_id, "revision": target_rev, "employeeId": employeeId, "status": status},
    )

    if podId:
        pod_emps = {
            e["id"]
            for e in repo.list("employees", auth.workspace_id)
            if e.get("podId") == podId
        }
        rows = [r for r in rows if r.get("employeeId") in pod_emps]
    if dateFrom:
        rows = [r for r in rows if r.get("date", "") >= dateFrom]
    if dateTo:
        rows = [r for r in rows if r.get("date", "") <= dateTo]
    if brandId:
        rows = [
            r
            for r in rows
            if any(a.get("brandId") == brandId for a in r.get("assignments", []))
        ]
    if processId:
        rows = [
            r
            for r in rows
            if any(a.get("processId") == processId for a in r.get("assignments", []))
        ]

    rows.sort(key=lambda r: (r.get("employeeId", ""), r.get("date", "")))
    total = len(rows)
    start = (page - 1) * pageSize
    return {"items": rows[start : start + pageSize], "total": total, "page": page, "pageSize": pageSize}


@router.get("/{roster_id}/coverage", response_model=PaginatedResponse[ProcessDayCoverage])
def get_roster_coverage(
    roster_id: str,
    brandId: str | None = None,
    processId: str | None = None,
    podId: str | None = None,
    coverageStatus: str | None = None,
    dateFrom: str | None = None,
    dateTo: str | None = None,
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
        "rosterCoverage",
        auth.workspace_id,
        {
            "rosterId": roster_id,
            "revision": target_rev,
            "brandId": brandId,
            "processId": processId,
            "coverageStatus": coverageStatus,
        },
    )

    if podId:
        pod_brands = {
            b["id"] for b in repo.list("brands", auth.workspace_id) if b.get("podId") == podId
        }
        rows = [r for r in rows if r.get("brandId") in pod_brands]
    if dateFrom:
        rows = [r for r in rows if r.get("date", "") >= dateFrom]
    if dateTo:
        rows = [r for r in rows if r.get("date", "") <= dateTo]

    rows.sort(key=lambda r: (r.get("date", ""), r.get("brandId", ""), r.get("processId", "")))
    total = len(rows)
    start = (page - 1) * pageSize
    return {"items": rows[start : start + pageSize], "total": total, "page": page, "pageSize": pageSize}


@router.post("/{roster_id}/validate", response_model=ValidationResult)
def validate_roster_endpoint(
    roster_id: str,
    payload: RosterValidateRequest,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.revalidate_roster(repo, auth.workspace_id, roster_id, basis=payload.basis)


@router.post("/{roster_id}/publish", response_model=RosterMetadata)
def publish_roster_endpoint(
    roster_id: str,
    payload: RosterPublishRequest,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.publish_roster(
        repo, auth.workspace_id, auth.actor_id, roster_id, payload.expectedRevision
    )


@router.get("/{roster_id}/revisions", response_model=list[RosterRevisionSummary])
def list_roster_revisions_endpoint(
    roster_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    svc.get_roster(repo, auth.workspace_id, roster_id)
    rows = repo.query(
        "rosterRevisions",
        auth.workspace_id,
        filters={"rosterId": roster_id},
        sort_by="revision",
        sort_desc=True,
        page=1,
        page_size=100,
    )[0]
    return [RosterRevisionSummary(**r) for r in rows]


@router.post("/{roster_id}/archive", response_model=RosterMetadata)
def archive_roster_endpoint(
    roster_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.archive_roster(repo, auth.workspace_id, roster_id)


@router.post("/{roster_id}/edits/preview", response_model=EditImpactPreviewResponse)
def preview_edits_endpoint(
    roster_id: str,
    payload: EditPreviewRequest,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    impact, *_ = svc.preview_roster_edits(
        repo, auth.workspace_id, roster_id, payload.expectedRevision, payload.edits
    )
    return impact


@router.patch("/{roster_id}/days", response_model=ApplyEditsResponse)
def apply_edits_endpoint(
    roster_id: str,
    payload: EditPreviewRequest,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.apply_roster_edits(
        repo,
        auth.workspace_id,
        auth.actor_id,
        roster_id,
        payload.expectedRevision,
        payload.edits,
        reason=payload.reason,
    )
