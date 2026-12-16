"""Roster generation orchestration, persistence, versioning, staleness, and publication."""

from __future__ import annotations

import asyncio
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from fastapi import status

from app.core.errors import AppError
from app.repositories.base import BaseRepository
from app.schemas.roster import (
    ApplyEditsResponse,
    CellEdit,
    CellEditImpact,
    Conflict,
    DailyAssignment,
    EditImpactPreviewResponse,
    ProcessDayCoverage,
    RosterDay,
    RosterGenerateRequest,
    RosterGenerateResponse,
    RosterMetadata,
    RosterRevisionSummary,
    ValidationResult,
)
from app.scheduling.eligibility import (
    employee_satisfies_skills,
    get_preferred_allocation,
)
from app.scheduling.exceptions import SchedulingError
from app.scheduling.input_builder import SchedulingInput, build_scheduling_input
from app.scheduling.solver import solve_roster
from app.scheduling.validator import validate_roster
from app.utils.time_utils import generate_id, utc_now_iso

# Bound concurrent blocking CP-SAT solves so the FastAPI event loop stays responsive.
_SOLVER_EXECUTOR = ThreadPoolExecutor(max_workers=2, thread_name_prefix="rosteriq-solver")


def _load_workspace_input(
    repo: BaseRepository,
    workspace_id: str,
    year: int,
    month: int,
    locked_days: dict[tuple[str, str], dict[str, Any]] | None = None,
) -> SchedulingInput:
    ws = repo.get("workspaces", workspace_id, workspace_id) or {}
    tz = ws.get("timezone", "Asia/Kolkata")
    try:
        return build_scheduling_input(
            workspace_id=workspace_id,
            year=year,
            month=month,
            timezone=tz,
            employees=repo.list("employees", workspace_id),
            pods=repo.list("pods", workspace_id),
            brands=repo.list("brands", workspace_id),
            processes=repo.list("processes", workspace_id),
            brand_processes=repo.list("brandProcesses", workspace_id),
            allocations=repo.list("allocations", workspace_id),
            calendars=repo.list("calendars", workspace_id),
            holidays=repo.list("holidays", workspace_id),
            absences=repo.list("absences", workspace_id),
            locked_days=locked_days,
        )
    except SchedulingError as exc:
        raise AppError(
            code=exc.code,
            message=exc.message,
            status_code=status.HTTP_400_BAD_REQUEST,
            details=exc.details,
        ) from exc


def _rev_key(roster_id: str, revision: int, doc_id: str) -> str:
    return f"{roster_id}_r{revision}_{doc_id}"


def _persist_revision(
    repo: BaseRepository,
    workspace_id: str,
    roster_meta: RosterMetadata,
    days: list[RosterDay],
    coverage: list[ProcessDayCoverage],
    conflicts: list[Conflict],
    snapshot: dict[str, Any],
) -> None:
    """Persist revision artifacts via chunked batch writes before activating metadata."""
    rid = roster_meta.id
    rev = roster_meta.revision

    # 1. Stage child records scoped to (rosterId, revision)
    repo.batch_upsert(
        "rosterDays",
        workspace_id,
        [(_rev_key(rid, rev, d.id), d.model_dump()) for d in days],
    )
    repo.batch_upsert(
        "rosterCoverage",
        workspace_id,
        [(_rev_key(rid, rev, c.id), c.model_dump()) for c in coverage],
    )
    repo.batch_upsert(
        "rosterConflicts",
        workspace_id,
        [(_rev_key(rid, rev, c.id), c.model_dump()) for c in conflicts],
    )
    repo.upsert(
        "rosterSnapshots",
        f"{rid}_r{rev}",
        workspace_id,
        {
            "rosterId": rid,
            "revision": rev,
            "fingerprint": roster_meta.inputFingerprint,
            "snapshot": snapshot,
        },
    )

    rev_summary = RosterRevisionSummary(
        revision=rev,
        lifecycleStatus=roster_meta.lifecycleStatus,
        solverStatus=roster_meta.solverStatus,
        validationStatus=roster_meta.validationStatus,
        inputFingerprint=roster_meta.inputFingerprint,
        blockingConflictCount=roster_meta.blockingConflictCount,
        warningConflictCount=roster_meta.warningConflictCount,
        generatedAt=roster_meta.generatedAt,
        generatedBy=roster_meta.generatedBy,
        metrics=roster_meta.metrics,
    )
    repo.upsert(
        "rosterRevisions",
        f"{rid}_r{rev}",
        workspace_id,
        {**rev_summary.model_dump(), "rosterId": rid},
    )

    # 2. Activate parent roster metadata only after all child writes succeed
    repo.upsert("rosters", rid, workspace_id, roster_meta.model_dump())


def _is_stale(repo: BaseRepository, workspace_id: str, meta: dict[str, Any]) -> bool:
    """Compare stored inputFingerprint against current workspace configuration."""
    try:
        current_inp = _load_workspace_input(
            repo, workspace_id, int(meta["year"]), int(meta["month"])
        )
        return current_inp.fingerprint != meta.get("inputFingerprint")
    except AppError:
        return True


def _with_staleness(
    repo: BaseRepository,
    workspace_id: str,
    meta: dict[str, Any],
    fingerprint_cache: dict[
        tuple[int, int], str | None
    ] | None = None,
) -> RosterMetadata:

    if fingerprint_cache is None:
        stale = _is_stale(
            repo, workspace_id, meta
        )
    else:
        key = (
            int(meta["year"]),
            int(meta["month"]),
        )

        if key not in fingerprint_cache:
            try:
                current_input = _load_workspace_input(
                    repo,
                    workspace_id,
                    key[0],
                    key[1],
                )

                fingerprint_cache[key] = (
                    current_input.fingerprint
                )

            except AppError:
                fingerprint_cache[key] = None

        fingerprint = fingerprint_cache[key]

        stale = (
            fingerprint is None
            or fingerprint != meta.get(
                "inputFingerprint"
            )
        )

    data = dict(meta)
    data["isStale"] = stale

    if stale and data.get(
        "validationStatus"
    ) == "valid":
        data["validationStatus"] = "stale"

    return RosterMetadata(**data)



def _solve_and_validate_sync(
    roster_id: str,
    revision: int,
    inp: SchedulingInput,
    timeout_seconds: float,
    num_workers: int,
    random_seed: int,
):
    solve_out = solve_roster(
        roster_id,
        revision,
        inp,
        timeout_seconds=timeout_seconds,
        num_workers=num_workers,
        random_seed=random_seed,
    )
    t_val = time.perf_counter()
    validation, coverage = validate_roster(roster_id, revision, inp, solve_out.days)
    val_ms = (time.perf_counter() - t_val) * 1000.0
    solve_out.metadata.validationMs = round(val_ms, 2)
    return solve_out, validation, coverage


async def generate_roster(
    repo: BaseRepository,
    workspace_id: str,
    actor_id: str,
    req: RosterGenerateRequest,
) -> RosterGenerateResponse:
    """Generate, independently validate, and persist a new draft roster revision."""
    t_start = time.perf_counter()

    roster_id = req.existingRosterId or generate_id("ros")
    revision = 1
    locked_days: dict[tuple[str, str], dict[str, Any]] = {}

    if req.existingRosterId:
        existing = repo.get("rosters", req.existingRosterId, workspace_id)
        if not existing:
            raise AppError(
                code="NOT_FOUND",
                message=f"Roster '{req.existingRosterId}' not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        current_rev = int(existing.get("revision", 1))
        if req.expectedRevision is not None and req.expectedRevision != current_rev:
            raise AppError(
                code="REVISION_CONFLICT",
                message="Roster revision mismatch. Refresh and retry.",
                status_code=status.HTTP_409_CONFLICT,
                details={"expected": req.expectedRevision, "actual": current_rev},
            )
        revision = current_rev + 1

        if req.preserveLocks:
            prev_days = _list_all_matching(
                repo,
                "rosterDays",
                workspace_id,
                {"rosterId": roster_id, "revision": current_rev, "locked": True},
            )
            for d in prev_days:
                locked_days[(d["employeeId"], d["date"])] = d

    t_prep = time.perf_counter()
    inp = _load_workspace_input(repo, workspace_id, req.year, req.month, locked_days=locked_days)
    prep_ms = (time.perf_counter() - t_prep) * 1000.0

    # Run blocking CP-SAT solver outside the async event loop
    loop = asyncio.get_running_loop()
    try:
        solve_out, validation, coverage = await loop.run_in_executor(
            _SOLVER_EXECUTOR,
            _solve_and_validate_sync,
            roster_id,
            revision,
            inp,
            req.timeoutSeconds,
            req.numWorkers,
            req.randomSeed,
        )
    except SchedulingError as exc:
        raise AppError(
            code=exc.code,
            message=exc.message,
            status_code=status.HTTP_400_BAD_REQUEST,
            details=exc.details,
        ) from exc

    solve_out.metadata.inputPrepMs = round(prep_ms, 2)
    now = utc_now_iso()
    name = req.name or f"{req.year}-{req.month:02d} Roster"

    validation_status = "valid" if validation.isValid else "invalid"
    roster_meta = RosterMetadata(
        id=roster_id,
        workspaceId=workspace_id,
        name=name,
        month=req.month,
        year=req.year,
        timezone=inp.timezone,
        revision=revision,
        lifecycleStatus="draft",
        solverStatus=solve_out.solver_status,
        validationStatus=validation_status,
        inputFingerprint=inp.fingerprint,
        isStale=False,
        solverMetadata=solve_out.metadata,
        metrics=validation.metrics,
        blockingConflictCount=validation.blockingConflictCount,
        warningConflictCount=validation.warningCount,
        generatedAt=now,
        generatedBy=actor_id,
        publishedAt=None,
        publishedBy=None,
        createdAt=now,
        updatedAt=now,
    )

    t_persist = time.perf_counter()
    _persist_revision(
        repo,
        workspace_id,
        roster_meta,
        solve_out.days,
        coverage,
        validation.conflicts,
        inp.snapshot_dict,
    )
    persist_ms = (time.perf_counter() - t_persist) * 1000.0
    total_ms = (time.perf_counter() - t_start) * 1000.0
    roster_meta.solverMetadata.persistenceMs = round(persist_ms, 2)
    roster_meta.solverMetadata.totalMs = round(total_ms, 2)
    repo.upsert("rosters", roster_id, workspace_id, roster_meta.model_dump())

    publishable = (
        roster_meta.solverStatus in ("optimal", "feasible")
        and roster_meta.validationStatus == "valid"
        and roster_meta.blockingConflictCount == 0
    )

    conflict_summary: dict[str, int] = {
        "total": len(validation.conflicts),
        "blocking": validation.blockingConflictCount,
        "warnings": validation.warningCount,
    }
    return RosterGenerateResponse(
        roster=roster_meta,
        conflictSummary=conflict_summary,
        publishable=publishable,
    )


def get_roster(repo: BaseRepository, workspace_id: str, roster_id: str) -> RosterMetadata:
    doc = repo.get("rosters", roster_id, workspace_id)
    if not doc:
        raise AppError(
            code="NOT_FOUND",
            message=f"Roster '{roster_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return _with_staleness(repo, workspace_id, doc)


def list_rosters(
    repo: BaseRepository,
    workspace_id: str,
    *,
    month: int | None = None,
    year: int | None = None,
    lifecycle_status: str | None = None,
    validation_status: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[RosterMetadata], int]:
    items, total = repo.query(
        "rosters",
        workspace_id,
        filters={
            "month": month,
            "year": year,
            "lifecycleStatus": lifecycle_status,
            "validationStatus": validation_status,
        },
        sort_by="generatedAt",
        sort_desc=True,
        page=page,
        page_size=page_size,
    )
    fingerprint_cache: dict[
    tuple[int, int], str | None
    ] = {}

    return [
    _with_staleness(
        repo,
        workspace_id,
        item,
        fingerprint_cache,
    )
    for item in items
    ], total

def _list_all_matching(
    repo: BaseRepository,
    collection: str,
    workspace_id: str,
    filters: dict[str, Any],
) -> list[dict[str, Any]]:
    """Retrieve all matching records without scanning unrelated revisions."""
    return repo.list_matching(collection, workspace_id, filters)


def _sync_revision_records(
    repo: BaseRepository,
    collection: str,
    workspace_id: str,
    roster_id: str,
    revision: int,
    records: list[Any],
) -> dict[str, int]:
    """Synchronize only changed records in the selected revision."""
    existing = {
        item["id"]: item
        for item in _list_all_matching(
            repo, collection, workspace_id,
            {"rosterId": roster_id, "revision": revision},
        )
    }
    desired = {}
    for record in records:
        document_id = _rev_key(roster_id, revision, record.id)
        payload = record.model_dump()
        payload["id"] = document_id
        payload["workspaceId"] = workspace_id
        desired[document_id] = payload

    changed = [
        (key, payload) for key, payload in desired.items()
        if existing.get(key) != payload
    ]
    if changed:
        repo.batch_upsert(collection, workspace_id, changed)

    deleted = 0
    for key in sorted(existing.keys() - desired.keys()):
        if repo.delete(collection, key, workspace_id):
            deleted += 1

    return {
        "written": len(changed),
        "unchanged": len(desired) - len(changed),
        "deleted": deleted,
    }


def revalidate_roster(
    repo: BaseRepository,
    workspace_id: str,
    roster_id: str,
    basis: str = "current",
) -> ValidationResult:
    doc = repo.get("rosters", roster_id, workspace_id)
    if not doc:
        raise AppError(
            code="NOT_FOUND",
            message=f"Roster '{roster_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    rev = int(doc["revision"])
    raw_days = _list_all_matching(
        repo,
        "rosterDays",
        workspace_id,
        {"rosterId": roster_id, "revision": rev},
    )
    days = [RosterDay(**d) for d in raw_days]

    if basis == "snapshot":
        snap_doc = repo.get("rosterSnapshots", f"{roster_id}_r{rev}", workspace_id)
        if not snap_doc:
            raise AppError(
                code="NOT_FOUND",
                message="Original input snapshot not found for this revision.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        s = snap_doc["snapshot"]
        inp = build_scheduling_input(
            workspace_id=workspace_id,
            year=s["year"],
            month=s["month"],
            timezone=s["timezone"],
            employees=s["employees"],
            pods=s["pods"],
            brands=s["brands"],
            processes=s["processes"],
            brand_processes=s["brandProcesses"],
            allocations=s["allocations"],
            calendars=s["calendars"],
            holidays=s["holidays"],
            absences=s["absences"],
        )
    else:
        inp = _load_workspace_input(repo, workspace_id, int(doc["year"]), int(doc["month"]))

    validation, coverage = validate_roster(roster_id, rev, inp, days)

    if basis != "current" or doc.get("lifecycleStatus") == "published":
        return validation

    is_stale = inp.fingerprint != doc.get("inputFingerprint")
    updated_fields = {
        "validationStatus": "stale" if (is_stale and not validation.isValid) else (
            "valid" if validation.isValid else "invalid"
        ),
        "isStale": is_stale,
        "metrics": validation.metrics.model_dump(),
        "blockingConflictCount": validation.blockingConflictCount,
        "warningConflictCount": validation.warningCount,
    }
    metadata_changed = any(doc.get(key) != value for key, value in updated_fields.items())

    coverage_changes = _sync_revision_records(
        repo, "rosterCoverage", workspace_id, roster_id, rev, coverage
    )
    conflict_changes = _sync_revision_records(
        repo, "rosterConflicts", workspace_id, roster_id, rev, validation.conflicts
    )
    artifacts_changed = any(
        result["written"] or result["deleted"]
        for result in (coverage_changes, conflict_changes)
    )

    if metadata_changed or artifacts_changed:
        repo.upsert(
            "rosters", roster_id, workspace_id,
            {**doc, **updated_fields, "updatedAt": utc_now_iso()},
        )

    return validation


def publish_roster(
    repo: BaseRepository,
    workspace_id: str,
    actor_id: str,
    roster_id: str,
    expected_revision: int,
) -> RosterMetadata:
    doc = repo.get("rosters", roster_id, workspace_id)
    if not doc:
        raise AppError(
            code="NOT_FOUND",
            message=f"Roster '{roster_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    current_rev = int(doc.get("revision", 1))
    if expected_revision != current_rev:
        raise AppError(
            code="REVISION_CONFLICT",
            message="Expected revision does not match current roster revision.",
            status_code=status.HTTP_409_CONFLICT,
            details={"expected": expected_revision, "actual": current_rev},
        )
    if doc.get("solverStatus") not in ("optimal", "feasible"):
        raise AppError(
            code="CANNOT_PUBLISH_INVALID",
            message=f"Cannot publish roster with solverStatus='{doc.get('solverStatus')}'.",
            status_code=status.HTTP_409_CONFLICT,
        )
    if _is_stale(repo, workspace_id, doc):
        raise AppError(
            code="STALE_CONFIGURATION",
            message="Configuration changed since generation. Revalidate or regenerate before publishing.",
            status_code=status.HTTP_409_CONFLICT,
        )

    validation = revalidate_roster(repo, workspace_id, roster_id, basis="current")
    if not validation.isValid or validation.blockingConflictCount > 0:
        raise AppError(
            code="CANNOT_PUBLISH_INVALID",
            message="Cannot publish a roster with blocking validation conflicts.",
            status_code=status.HTTP_409_CONFLICT,
            details={"blockingConflictCount": validation.blockingConflictCount},
        )

    now = utc_now_iso()
    updated = dict(repo.get("rosters", roster_id, workspace_id) or doc)
    updated["lifecycleStatus"] = "published"
    updated["validationStatus"] = "valid"
    updated["isStale"] = False
    updated["publishedAt"] = now
    updated["publishedBy"] = actor_id
    updated["updatedAt"] = now
    repo.upsert("rosters", roster_id, workspace_id, updated)
    repo.upsert(
        "rosterRevisions",
        f"{roster_id}_r{current_rev}",
        workspace_id,
        {
            **RosterRevisionSummary(
                revision=current_rev,
                lifecycleStatus="published",
                solverStatus=updated["solverStatus"],
                validationStatus="valid",
                inputFingerprint=updated["inputFingerprint"],
                blockingConflictCount=0,
                warningConflictCount=updated["warningConflictCount"],
                generatedAt=updated["generatedAt"],
                generatedBy=updated["generatedBy"],
                metrics=updated["metrics"],
            ).model_dump(),
            "rosterId": roster_id,
        },
    )
    return RosterMetadata(**updated)


def archive_roster(
    repo: BaseRepository, workspace_id: str, roster_id: str
) -> RosterMetadata:
    doc = repo.get("rosters", roster_id, workspace_id)
    if not doc:
        raise AppError(
            code="NOT_FOUND",
            message=f"Roster '{roster_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    doc["lifecycleStatus"] = "archived"
    doc["updatedAt"] = utc_now_iso()
    repo.upsert("rosters", roster_id, workspace_id, doc)
    return _with_staleness(repo, workspace_id, doc)


# ---------------------------------------------------------------------------
# Manual single-cell & batch editing with backend impact preview
# ---------------------------------------------------------------------------
def _apply_edits_to_candidate(
    inp: SchedulingInput,
    base_days: list[RosterDay],
    edits: list[CellEdit],
    next_revision: int,
) -> tuple[list[RosterDay], list[CellEditImpact], set[str], set[str]]:
    """Apply edits to an isolated deep copy of base_days.

    Raises AppError for prohibited/invalid edits (e.g. overriding approved leave,
    ineligible employee assignment, exceeding employee daily capacity).
    Allows legitimate draft changes that reveal staffing shortfalls.
    """
    candidate_map: dict[tuple[str, str], RosterDay] = {
        (d.employeeId, d.date): d.model_copy(deep=True) for d in base_days
    }
    impacts: list[CellEditImpact] = []
    affected_brands: set[str] = set()
    affected_bps: set[str] = set()

    for edit in edits:
        key = (edit.employeeId, edit.date)
        rd = candidate_map.get(key)
        if rd is None:
            raise AppError(
                code="NOT_FOUND",
                message=f"No schedule cell found for employee '{edit.employeeId}' on {edit.date}.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        emp = inp.employees_by_id.get(edit.employeeId)
        if not emp:
            raise AppError(
                code="NOT_FOUND",
                message=f"Employee '{edit.employeeId}' is not active in this workspace.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        fixed_status = inp.fixed_day_status.get(key)
        if fixed_status is not None:
            if (edit.status is not None and edit.status != fixed_status) or (
                edit.assignments is not None and len(edit.assignments) > 0
            ):
                raise AppError(
                    code="MANDATORY_ABSENCE_LOCKED",
                    message=(
                        f"Cannot override mandatory status '{fixed_status}' for "
                        f"{emp.get('fullName', edit.employeeId)} on {edit.date}. "
                        "Update approved absences or holiday entitlement in Resources/Availability."
                    ),
                    status_code=status.HTTP_400_BAD_REQUEST,
                )

        before_status = rd.status
        before_minutes = rd.totalAssignedMinutes
        before_bp_ids = [a.brandProcessId for a in rd.assignments]
        for a in rd.assignments:
            affected_brands.add(a.brandId)
            affected_bps.add(a.brandProcessId)

        new_status = edit.status if edit.status is not None else rd.status
        new_assignments = list(rd.assignments)

        if edit.assignments is not None:
            if new_status != "W" and len(edit.assignments) > 0:
                raise AppError(
                    code="INVALID_EDIT",
                    message=f"Cannot assign work on {edit.date} when status is '{new_status}'.",
                    status_code=status.HTTP_400_BAD_REQUEST,
                )
            built: list[DailyAssignment] = []
            seen_bp: set[str] = set()
            total_effort = 0
            for prop in edit.assignments:
                bp_id = prop.brandProcessId
                if bp_id in seen_bp:
                    raise AppError(
                        code="DUPLICATE_ASSIGNMENT",
                        message=f"Duplicate assignment to '{bp_id}' on {edit.date}.",
                        status_code=status.HTTP_400_BAD_REQUEST,
                    )
                seen_bp.add(bp_id)
                bp = inp.brand_processes_by_id.get(bp_id)
                if not bp:
                    raise AppError(
                        code="INVALID_ASSIGNMENT",
                        message=f"Brand process '{bp_id}' not found or inactive.",
                        status_code=status.HTTP_400_BAD_REQUEST,
                    )
                demand = inp.demands.get((edit.date, bp_id))
                if demand and not demand.is_operating:
                    raise AppError(
                        code="ASSIGNMENT_ON_CLOSED_DAY",
                        message=f"Brand process '{bp_id}' does not operate on {edit.date}.",
                        status_code=status.HTTP_400_BAD_REQUEST,
                    )
                if not employee_satisfies_skills(emp, bp):
                    raise AppError(
                        code="MISSING_REQUIRED_SKILL",
                        message=f"{emp.get('fullName', edit.employeeId)} lacks required skills for '{bp_id}'.",
                        status_code=status.HTTP_400_BAD_REQUEST,
                    )
                alc = get_preferred_allocation(edit.employeeId, bp_id, edit.date, inp.allocations)
                if alc is None:
                    raise AppError(
                        code="INVALID_ALLOCATION",
                        message=(
                            f"{emp.get('fullName', edit.employeeId)} has no effective allocation "
                            f"for '{bp_id}' on {edit.date}."
                        ),
                        status_code=status.HTTP_400_BAD_REQUEST,
                    )
                effort = int(bp.get("effortMinutes", 0))
                total_effort += effort
                built.append(
                    DailyAssignment(
                        employeeId=edit.employeeId,
                        brandId=bp["brandId"],
                        processId=bp["processId"],
                        brandProcessId=bp_id,
                        allocationId=alc["id"],
                        allocationType=prop.allocationType or alc.get("allocationType", "primary"),
                        effortMinutes=effort,
                        assignmentMode=bp.get("assignmentMode", "flexible"),
                        shiftStart=bp.get("shiftStart"),
                        shiftEnd=bp.get("shiftEnd"),
                        source="manual",
                    )
                )
            capacity = int(emp.get("dailyCapacityMinutes", 480))
            if total_effort > capacity:
                raise AppError(
                    code="EMPLOYEE_OVER_CAPACITY",
                    message=(
                        f"Proposed workload ({total_effort}m) exceeds "
                        f"{emp.get('fullName', edit.employeeId)}'s daily capacity ({capacity}m)."
                    ),
                    status_code=status.HTTP_400_BAD_REQUEST,
                )
            new_assignments = built
        elif new_status == "O":
            # Moving from W to O clears assignments so coverage shortfall is detected cleanly
            new_assignments = []

        after_minutes = sum(a.effortMinutes for a in new_assignments)
        for a in new_assignments:
            affected_brands.add(a.brandId)
            affected_bps.add(a.brandProcessId)

        rd.status = new_status  # type: ignore[assignment]
        rd.assignments = new_assignments
        rd.totalAssignedMinutes = after_minutes
        rd.remainingCapacityMinutes = rd.dailyCapacityMinutes - after_minutes
        rd.source = "manual"
        if edit.locked is not None:
            rd.locked = edit.locked
        if edit.notes is not None:
            rd.notes = edit.notes

        impacts.append(
            CellEditImpact(
                employeeId=edit.employeeId,
                date=edit.date,
                beforeStatus=before_status,
                afterStatus=rd.status,
                beforeMinutes=before_minutes,
                afterMinutes=after_minutes,
                dailyCapacityMinutes=rd.dailyCapacityMinutes,
                beforeBrandProcessIds=before_bp_ids,
                afterBrandProcessIds=[a.brandProcessId for a in new_assignments],
            )
        )

    updated_days = list(candidate_map.values())
    for d in updated_days:
        d.revision = next_revision
    return updated_days, impacts, affected_brands, affected_bps


def preview_roster_edits(
    repo: BaseRepository,
    workspace_id: str,
    roster_id: str,
    expected_revision: int,
    edits: list[CellEdit],
) -> tuple[EditImpactPreviewResponse, list[RosterDay], list[ProcessDayCoverage], ValidationResult, SchedulingInput, dict[str, Any]]:
    doc = repo.get("rosters", roster_id, workspace_id)
    if not doc:
        raise AppError(
            code="NOT_FOUND",
            message=f"Roster '{roster_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    current_rev = int(doc.get("revision", 1))
    if expected_revision != current_rev:
        raise AppError(
            code="REVISION_CONFLICT",
            message="Expected revision does not match current roster revision.",
            status_code=status.HTTP_409_CONFLICT,
            details={"expected": expected_revision, "actual": current_rev},
        )
    if doc.get("lifecycleStatus") == "published":
        raise AppError(
            code="PUBLISHED_IMMUTABLE",
            message="Published rosters are immutable historical records. Generate a new draft roster to make changes.",
            status_code=status.HTTP_409_CONFLICT,
        )

    raw_days = _list_all_matching(
        repo, "rosterDays", workspace_id, {"rosterId": roster_id, "revision": current_rev}
    )
    base_days = [RosterDay(**d) for d in raw_days]
    raw_before_conflicts = _list_all_matching(
        repo, "rosterConflicts", workspace_id, {"rosterId": roster_id, "revision": current_rev}
    )
    before_conflict_ids = {c["id"] for c in raw_before_conflicts}
    before_blocking = sum(1 for c in raw_before_conflicts if c.get("blocking", False))
    before_metrics = doc.get("metrics") or {}

    inp = _load_workspace_input(repo, workspace_id, int(doc["year"]), int(doc["month"]))
    next_rev = current_rev + 1
    candidate_days, cell_impacts, aff_brands, aff_bps = _apply_edits_to_candidate(
        inp, base_days, edits, next_rev
    )
    validation, coverage = validate_roster(roster_id, next_rev, inp, candidate_days)

    after_conflict_map = {c.id: c for c in validation.conflicts}
    new_conflicts = [c for cid, c in after_conflict_map.items() if cid not in before_conflict_ids]
    resolved_conflicts = [
        Conflict(**c) for c in raw_before_conflicts if c["id"] not in after_conflict_map
    ]

    for c in new_conflicts:
        aff_brands.update(c.brandIds)
        aff_bps.update(c.brandProcessIds)

    impact = EditImpactPreviewResponse(
        rosterId=roster_id,
        baseRevision=current_rev,
        isValid=validation.isValid,
        canApply=True,
        cellImpacts=cell_impacts,
        beforeCoveragePercentage=before_metrics.get("coveragePercentage"),
        afterCoveragePercentage=validation.metrics.coveragePercentage,
        beforeShortfall=int(before_metrics.get("totalStaffingShortfall", 0)),
        afterShortfall=validation.metrics.totalStaffingShortfall,
        beforeBlockingConflicts=before_blocking,
        afterBlockingConflicts=validation.blockingConflictCount,
        newConflicts=new_conflicts,
        resolvedConflicts=resolved_conflicts,
        affectedBrandIds=sorted(aff_brands),
        affectedBrandProcessIds=sorted(aff_bps),
        metricsAfter=validation.metrics,
    )
    return impact, candidate_days, coverage, validation, inp, doc


def apply_roster_edits(
    repo: BaseRepository,
    workspace_id: str,
    actor_id: str,
    roster_id: str,
    expected_revision: int,
    edits: list[CellEdit],
    reason: str = "",
) -> ApplyEditsResponse:
    """Revalidate and commit manual edits as a new draft revision, preserving history."""
    impact, candidate_days, coverage, validation, inp, doc = preview_roster_edits(
        repo, workspace_id, roster_id, expected_revision, edits
    )
    next_rev = expected_revision + 1
    now = utc_now_iso()

    updated_meta = RosterMetadata(
        **{
            **doc,
            "revision": next_rev,
            "lifecycleStatus": "draft",
            "validationStatus": "valid" if validation.isValid else "invalid",
            "inputFingerprint": inp.fingerprint,
            "isStale": False,
            "metrics": validation.metrics.model_dump(),
            "blockingConflictCount": validation.blockingConflictCount,
            "warningConflictCount": validation.warningCount,
            "updatedAt": now,
        }
    )

    _persist_revision(
        repo,
        workspace_id,
        updated_meta,
        candidate_days,
        coverage,
        validation.conflicts,
        inp.snapshot_dict,
    )

    repo.upsert(
        "auditEvents",
        generate_id("aud"),
        workspace_id,
        {
            "actorId": actor_id,
            "entityType": "roster",
            "entityId": roster_id,
            "action": "manual_edit",
            "changedFields": {
                "fromRevision": expected_revision,
                "toRevision": next_rev,
                "reason": reason,
                "editedCells": [ci.model_dump() for ci in impact.cellImpacts],
            },
            "timestamp": now,
        },
    )

    return ApplyEditsResponse(
        roster=updated_meta,
        impact=impact,
        appliedCount=len(edits),
    )
