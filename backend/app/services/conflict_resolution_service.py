"""Deterministic, LLM-free resource recommendation engine for conflict resolution."""

from __future__ import annotations

from _pytest import freeze_support
from datetime import date as dt_date
from datetime import timedelta
from typing import Any

from fastapi import status

from app.core.errors import AppError
from app.repositories.base import BaseRepository
from app.schemas.conflict_resolution import (
    ConflictRecommendationsResponse,
    ExistingAssignmentSummary,
    RecommendationCandidate,
)
from app.scheduling.eligibility import (
    assignments_are_incompatible,
    employee_satisfies_skills,
    get_preferred_allocation,
    mixed_windows_remaining_minutes,
)
from app.scheduling.input_builder import SchedulingInput, build_scheduling_input
from app.services import roster_service as roster_svc

_STAFFING_CONFLICT_TYPES = {
    "ZERO_COVERAGE",
    "INSUFFICIENT_STAFFING",
    "ASSIGNMENT_DURING_APPROVED_LEAVE",
    "ASSIGNMENT_DURING_COMP_OFF",
    "ASSIGNMENT_DURING_UNAVAILABILITY",
    "EMPLOYEE_HOLIDAY_VIOLATION",
    "EMPLOYEE_OVER_CAPACITY",
    "INCOMPATIBLE_ASSIGNMENTS",
    "OVERLAPPING_FIXED_SHIFTS",
    "INVALID_ALLOCATION",
    "MISSING_REQUIRED_SKILL",
}


def _monday_sunday_week_dates(iso_date: str) -> list[str]:
    d = dt_date.fromisoformat(iso_date)
    monday = d - timedelta(days=d.weekday())
    return [(monday + timedelta(days=i)).isoformat() for i in range(7)]


def _load_snapshot_or_current_input(
    repo: BaseRepository,
    workspace_id: str,
    roster_doc: dict[str, Any],
    revision: int,
) -> tuple[SchedulingInput, bool]:
    """Use persisted snapshot for historical revisions when available; else current workspace."""
    roster_id = roster_doc["id"]
    is_historical = revision != int(roster_doc.get("revision", 1))
    snap_doc = None

    if is_historical:
        snap_doc = repo.get(
        "rosterSnapshots",
        f"{roster_id}_r{revision}",
        workspace_id,
        )
    if is_historical and snap_doc and isinstance(snap_doc.get("snapshot"), dict):
        snap = snap_doc["snapshot"]
        inp = build_scheduling_input(
            workspace_id=workspace_id,
            year=int(snap.get("year", roster_doc["year"])),
            month=int(snap.get("month", roster_doc["month"])),
            timezone=snap.get("timezone", roster_doc.get("timezone", "Asia/Kolkata")),
            employees=snap.get("employees", []),
            pods=snap.get("pods", []),
            brands=snap.get("brands", []),
            processes=snap.get("processes", []),
            brand_processes=snap.get("brandProcesses", []),
            allocations=snap.get("allocations", []),
            calendars=snap.get("calendars", []),
            holidays=snap.get("holidays", []),
            absences=snap.get("absences", []),
        )
        return inp, True

    inp = roster_svc._load_workspace_input(
        repo, workspace_id, int(roster_doc["year"]), int(roster_doc["month"])
    )
    return inp, is_historical


def get_conflict_recommendations(
    repo: BaseRepository,
    workspace_id: str,
    roster_id: str,
    conflict_id: str,
    revision: int | None = None,
) -> ConflictRecommendationsResponse:
    """Evaluate every active employee deterministically for a conflict's target requirement."""
    meta = roster_svc.get_roster(repo, workspace_id, roster_id)
    roster_doc = repo.get("rosters", roster_id, workspace_id)
    if not roster_doc:
        raise AppError(
            code="NOT_FOUND",
            message=f"Roster '{roster_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    target_rev = revision or meta.revision
    if target_rev < 1 or target_rev > meta.revision:
        raise AppError(
            code="NOT_FOUND",
            message=f"Revision {target_rev} was not found for roster '{roster_id}'.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    conflicts = roster_svc._list_all_matching(
        repo,
        "rosterConflicts",
        workspace_id,
        {"rosterId": roster_id, "revision": target_rev},
    )
    conflict = next((c for c in conflicts if c.get("id") == conflict_id), None)
    if conflict is None:
        raise AppError(
            code="NOT_FOUND",
            message=f"Conflict '{conflict_id}' was not found on revision {target_rev}.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    is_historical_or_immutable = (
        target_rev != meta.revision or roster_doc.get("lifecycleStatus") == "published"
    )
    ctype = conflict.get("conflictType", "")
    iso_date = conflict.get("date")
    bp_ids = conflict.get("brandProcessIds") or []
    bp_id = bp_ids[0] if bp_ids else None
    brand_ids = conflict.get("brandIds") or []
    brand_id = brand_ids[0] if brand_ids else None

    if not iso_date or not bp_id or ctype not in _STAFFING_CONFLICT_TYPES:
        return ConflictRecommendationsResponse(
            rosterId=roster_id,
            revision=target_rev,
            conflictId=conflict_id,
            conflictType=ctype,
            date=iso_date,
            brandId=brand_id,
            brandProcessId=bp_id,
            isHistoricalReadOnly=is_historical_or_immutable,
            note="Direct resource assignment recommendations apply to brand-process staffing conflicts with a specific date.",
        )

    inp, _ = _load_snapshot_or_current_input(repo, workspace_id, roster_doc, target_rev)
    bp = inp.brand_processes_by_id.get(bp_id)
    if not bp:
        return ConflictRecommendationsResponse(
            rosterId=roster_id,
            revision=target_rev,
            conflictId=conflict_id,
            conflictType=ctype,
            date=iso_date,
            brandId=brand_id,
            brandProcessId=bp_id,
            isHistoricalReadOnly=is_historical_or_immutable,
            note="The referenced brand-process configuration is no longer active.",
        )

    brand_id = bp.get("brandId")
    process_id = bp.get("processId")
    brand = inp.brands_by_id.get(brand_id, {})
    target_pod_id = brand.get("podId")
    required_effort = int(bp.get("effortMinutes", 0))
    assignment_mode = bp.get("assignmentMode", "flexible")
    shift_start = bp.get("shiftStart")
    shift_end = bp.get("shiftEnd")

    demand = inp.demands.get((iso_date, bp_id))
    if demand is not None and not demand.is_operating:
        return ConflictRecommendationsResponse(
            rosterId=roster_id,
            revision=target_rev,
            conflictId=conflict_id,
            conflictType=ctype,
            date=iso_date,
            brandId=brand_id,
            processId=process_id,
            brandProcessId=bp_id,
            requiredEffortMinutes=required_effort,
            assignmentMode=assignment_mode,
            shiftStart=shift_start,
            shiftEnd=shift_end,
            isHistoricalReadOnly=is_historical_or_immutable,
            note="This brand-process is closed on the selected date.",
        )

    raw_days = roster_svc._list_all_matching(
        repo,
        "rosterDays",
        workspace_id,
        {"rosterId": roster_id, "revision": target_rev},
    )
    days_by_emp_date: dict[tuple[str, str], dict[str, Any]] = {
        (d["employeeId"], d["date"]): d for d in raw_days
    }
    pods_by_id = inp.pods_by_id
    week_dates = _monday_sunday_week_dates(iso_date)

    direct: list[RecommendationCandidate] = []
    adjustment: list[RecommendationCandidate] = []
    excluded: list[RecommendationCandidate] = []

    for emp in inp.employees:
        emp_id = emp["id"]
        emp_code = emp.get("employeeCode", emp_id)
        full_name = emp.get("fullName", emp_id)
        pod_id = emp.get("podId")
        pod_name = pods_by_id.get(pod_id, {}).get("name", pod_id or "")
        cross_pod = bool(target_pod_id and pod_id and pod_id != target_pod_id)

        day_doc = days_by_emp_date.get((emp_id, iso_date)) or {}
        current_status = day_doc.get("status", "W")
        is_locked = bool(day_doc.get("locked", False))
        existing_raw = day_doc.get("assignments") or []
        existing_summaries = [
            ExistingAssignmentSummary(
                brandId=a.get("brandId", ""),
                processId=a.get("processId", ""),
                brandProcessId=a.get("brandProcessId", ""),
                effortMinutes=int(a.get("effortMinutes", 0)),
                assignmentMode=a.get("assignmentMode", "flexible"),
                shiftStart=a.get("shiftStart"),
                shiftEnd=a.get("shiftEnd"),
            )
            for a in existing_raw
        ]
        capacity = int(day_doc.get("dailyCapacityMinutes", emp.get("dailyCapacityMinutes", 480)))
        current_workload = int(
            day_doc.get("totalAssignedMinutes", sum(a.effortMinutes for a in existing_summaries))
        )
        remaining = capacity - current_workload

        weekly_off_count = sum(
            1
            for wd in week_dates
            if (days_by_emp_date.get((emp_id, wd)) or {}).get("status") == "O"
        )
        required_offs = int(emp.get("weeklyOffCount", 1))

        reasons_excluded: list[str] = []
        alc = get_preferred_allocation(emp_id, bp_id, iso_date, inp.allocations)
        alc_id = alc.get("id") if alc else None
        alc_type = alc.get("allocationType") if alc else None

        if alc is None:
            reasons_excluded.append("No effective primary or backup allocation for this brand-process on this date.")

        if not employee_satisfies_skills(emp, bp):
            reasons_excluded.append("Missing one or more required process skills.")

        fixed_status = inp.fixed_day_status.get((emp_id, iso_date))
        if fixed_status == "L":
            reasons_excluded.append("On approved leave on this date.")
        elif fixed_status == "C":
            reasons_excluded.append("On approved comp-off on this date.")
        elif fixed_status == "H":
            reasons_excluded.append("Employee public holiday off (holiday entitlement).")
        elif fixed_status == "U":
            reasons_excluded.append("Marked mandatorily unavailable on this date.")
        elif current_status in ("L", "C", "H", "U"):
            reasons_excluded.append(f"Scheduled status '{current_status}' prevents assignment.")

        if is_locked:
            reasons_excluded.append("Schedule cell is locked and cannot be auto-adjusted.")

        if any(a.brandProcessId == bp_id for a in existing_summaries):
            reasons_excluded.append("Already assigned to this brand-process on this date.")

        for a in existing_summaries:
            existing_bp = inp.brand_processes_by_id.get(a.brandProcessId)
            if existing_bp:
                incompat, incompat_code = assignments_are_incompatible(bp, existing_bp)
                if incompat:
                    if incompat_code == "OVERLAPPING_FIXED_SHIFTS":
                        reasons_excluded.append("Overlaps with an existing fixed-shift assignment.")
                    else:
                        reasons_excluded.append("Conflicts with an exclusive assignment requirement.")
                    break

        if remaining < required_effort:
            reasons_excluded.append(
                f"Insufficient remaining capacity ({remaining}m available, {required_effort}m required)."
            )
        else:
            # Mixed fixed+flexible window validation
            fixed_bps = [
                inp.brand_processes_by_id[a.brandProcessId]
                for a in existing_summaries
                if a.brandProcessId in inp.brand_processes_by_id
                and inp.brand_processes_by_id[a.brandProcessId].get("assignmentMode") == "fixed"
            ]
            if assignment_mode == "fixed":
                fixed_bps = [*fixed_bps, bp]
                flex_used = sum(a.effortMinutes for a in existing_summaries if a.assignmentMode != "fixed")
            else:
                flex_used = (
                    sum(a.effortMinutes for a in existing_summaries if a.assignmentMode != "fixed")
                    + required_effort
                )
            if fixed_bps and mixed_windows_remaining_minutes(emp, fixed_bps) < flex_used:
                reasons_excluded.append("Combined fixed and flexible assignments exceed permitted working windows.")

        if reasons_excluded:
            excluded.append(
                RecommendationCandidate(
                    employeeId=emp_id,
                    employeeCode=emp_code,
                    fullName=full_name,
                    podId=pod_id,
                    podName=pod_name,
                    allocationId=alc_id,
                    allocationType=alc_type,
                    requiredEffortMinutes=required_effort,
                    currentStatus=current_status,
                    currentWorkloadMinutes=current_workload,
                    dailyCapacityMinutes=capacity,
                    remainingCapacityMinutes=remaining,
                    crossPod=cross_pod,
                    isLocked=is_locked,
                    classification="not_eligible",
                    exclusionReasons=reasons_excluded,
                    existingAssignments=existing_summaries,
                    weeklyOffCountInWeek=weekly_off_count,
                    requiredWeeklyOffCount=required_offs,
                )
            )
            continue

        rank_reasons: list[str] = []
        if alc_type == "primary":
            rank_reasons.append("Configured primary allocation for this brand-process.")
        else:
            rank_reasons.append("Configured backup allocation for this brand-process.")
        if cross_pod:
            rank_reasons.append(f"Cross-pod support from {pod_name or pod_id}.")
        else:
            rank_reasons.append(f"Same-pod resource ({pod_name or pod_id}).")
        rank_reasons.append(f"{remaining} min remaining capacity (requires {required_effort} min).")
        if not existing_summaries:
            rank_reasons.append("No existing assignments on this date.")
        else:
            rank_reasons.append("No incompatible or overlapping assignments detected.")

        if current_status == "O":
            if weekly_off_count <= required_offs:
                rank_reasons.append(
                    f"Requires moving from weekly off (O → W); reassign another weekly off in this week to preserve {required_offs} rest day(s)."
                )
            else:
                rank_reasons.append(
                    f"Requires changing status from weekly off (O → W); {weekly_off_count - 1} weekly off day(s) remain in week."
                )
            adjustment.append(
                RecommendationCandidate(
                    employeeId=emp_id,
                    employeeCode=emp_code,
                    fullName=full_name,
                    podId=pod_id,
                    podName=pod_name,
                    allocationId=alc_id,
                    allocationType=alc_type,
                    requiredEffortMinutes=required_effort,
                    currentStatus=current_status,
                    currentWorkloadMinutes=current_workload,
                    dailyCapacityMinutes=capacity,
                    remainingCapacityMinutes=remaining,
                    crossPod=cross_pod,
                    isLocked=is_locked,
                    classification="requires_schedule_adjustment",
                    rankReasons=rank_reasons,
                    existingAssignments=existing_summaries,
                    weeklyOffCountInWeek=weekly_off_count,
                    requiredWeeklyOffCount=required_offs,
                )
            )
        else:
            rank_reasons.append("Already scheduled as Working (W) on this date.")
            direct.append(
                RecommendationCandidate(
                    employeeId=emp_id,
                    employeeCode=emp_code,
                    fullName=full_name,
                    podId=pod_id,
                    podName=pod_name,
                    allocationId=alc_id,
                    allocationType=alc_type,
                    requiredEffortMinutes=required_effort,
                    currentStatus=current_status,
                    currentWorkloadMinutes=current_workload,
                    dailyCapacityMinutes=capacity,
                    remainingCapacityMinutes=remaining,
                    crossPod=cross_pod,
                    isLocked=is_locked,
                    classification="eligible_direct",
                    rankReasons=rank_reasons,
                    existingAssignments=existing_summaries,
                    weeklyOffCountInWeek=weekly_off_count,
                    requiredWeeklyOffCount=required_offs,
                )
            )

    def _sort_key(c: RecommendationCandidate):
        return (
            0 if c.allocationType == "primary" else 1,
            1 if c.crossPod else 0,
            c.currentWorkloadMinutes,
            len(c.existingAssignments),
            c.employeeCode,
        )

    direct.sort(key=_sort_key)
    adjustment.sort(key=_sort_key)
    excluded.sort(key=lambda c: (0 if c.allocationId else 1, c.employeeCode))

    note = ""
    if not direct and not adjustment:
        note = "No eligible replacement currently satisfies allocation, skill, availability, and capacity requirements."
    elif is_historical_or_immutable:
        note = "Read-only historical or published revision. Recommendations are shown for inspection only."

    return ConflictRecommendationsResponse(
        rosterId=roster_id,
        revision=target_rev,
        conflictId=conflict_id,
        conflictType=ctype,
        date=iso_date,
        brandId=brand_id,
        processId=process_id,
        brandProcessId=bp_id,
        requiredEffortMinutes=required_effort,
        assignmentMode=assignment_mode,
        shiftStart=shift_start,
        shiftEnd=shift_end,
        directCandidates=direct,
        adjustmentCandidates=adjustment,
        excludedCandidates=excluded,
        totalEvaluated=len(inp.employees),
        isHistoricalReadOnly=is_historical_or_immutable,
        note=note,
    )
