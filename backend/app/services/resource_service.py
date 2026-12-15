"""Service layer implementing domain validation, CRUD, safe archival, and audit logging."""

from __future__ import annotations

from typing import Any

from fastapi import status

from app.core.errors import AppError
from app.repositories.base import BaseRepository
from app.utils.time_utils import generate_id, parse_iso_date, parse_time_minutes, utc_now_iso


def _dates_overlap(
    a_start: str, a_end: str | None, b_start: str, b_end: str | None
) -> bool:
    """Return True if two inclusive date ranges overlap (None end = open-ended)."""
    a_s = parse_iso_date(a_start)
    b_s = parse_iso_date(b_start)
    a_e = parse_iso_date(a_end) if a_end else None
    b_e = parse_iso_date(b_end) if b_end else None
    if a_e is not None and a_e < b_s:
        return False
    if b_e is not None and b_e < a_s:
        return False
    return True


def _record_audit(
    repo: BaseRepository,
    workspace_id: str,
    actor_id: str,
    entity_type: str,
    entity_id: str,
    action: str,
    changed_fields: dict[str, Any] | None = None,
) -> None:
    event_id = generate_id("aud")
    repo.upsert(
        "auditEvents",
        event_id,
        workspace_id,
        {
            "actorId": actor_id,
            "entityType": entity_type,
            "entityId": entity_id,
            "action": action,
            "changedFields": changed_fields or {},
            "timestamp": utc_now_iso(),
        },
    )


def _require_exists(
    repo: BaseRepository,
    collection: str,
    doc_id: str,
    workspace_id: str,
    label: str,
) -> dict[str, Any]:
    doc = repo.get(collection, doc_id, workspace_id)
    if not doc:
        raise AppError(
            code="NOT_FOUND",
            message=f"{label} '{doc_id}' was not found in this workspace.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return doc


def _assert_unique_code(
    repo: BaseRepository,
    collection: str,
    workspace_id: str,
    field: str,
    value: str,
    label: str,
    exclude_id: str | None = None,
) -> None:
    needle = value.strip().lower()
    for doc in repo.list(collection, workspace_id):
        if exclude_id and doc.get("id") == exclude_id:
            continue
        if str(doc.get(field, "")).strip().lower() == needle:
            raise AppError(
                code="DUPLICATE_CODE",
                message=f"{label} '{value}' already exists in this workspace.",
                status_code=status.HTTP_409_CONFLICT,
                details={"field": field, "value": value},
            )


def _changed_diff(before: dict[str, Any], updates: dict[str, Any]) -> dict[str, Any]:
    diff: dict[str, Any] = {}
    for key, new_val in updates.items():
        if key in ("updatedAt",):
            continue
        old_val = before.get(key)
        if old_val != new_val:
            diff[key] = {"before": old_val, "after": new_val}
    return diff


# ---------------------------------------------------------------------------
# Generic list / get helpers
# ---------------------------------------------------------------------------
def get_entity(
    repo: BaseRepository, collection: str, doc_id: str, workspace_id: str, label: str
) -> dict[str, Any]:
    return _require_exists(repo, collection, doc_id, workspace_id, label)


# ---------------------------------------------------------------------------
# Pods
# ---------------------------------------------------------------------------
def create_pod(
    repo: BaseRepository, workspace_id: str, actor_id: str, data: dict[str, Any]
) -> dict[str, Any]:
    _assert_unique_code(repo, "pods", workspace_id, "name", data["name"], "Pod name")
    if data.get("leadEmployeeId"):
        raise AppError(
            code="INVALID_POD_LEAD",
            message="Assign a pod lead after employees exist in this pod.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    now = utc_now_iso()
    pod_id = generate_id("pod")
    record = {**data, "createdAt": now, "updatedAt": now}
    saved = repo.upsert("pods", pod_id, workspace_id, record)
    _record_audit(repo, workspace_id, actor_id, "pod", pod_id, "create", {"name": data["name"]})
    return saved


def update_pod(
    repo: BaseRepository, workspace_id: str, actor_id: str, pod_id: str, updates: dict[str, Any]
) -> dict[str, Any]:
    existing = _require_exists(repo, "pods", pod_id, workspace_id, "Pod")
    if "name" in updates and updates["name"] is not None:
        _assert_unique_code(
            repo, "pods", workspace_id, "name", updates["name"], "Pod name", exclude_id=pod_id
        )
    if updates.get("leadEmployeeId"):
        emp = _require_exists(
            repo, "employees", updates["leadEmployeeId"], workspace_id, "Employee"
        )
        if emp.get("podId") != pod_id:
            raise AppError(
                code="INVALID_POD_LEAD",
                message="Pod lead must belong to the same pod.",
                status_code=status.HTTP_400_BAD_REQUEST,
                details={"podId": pod_id, "employeePodId": emp.get("podId")},
            )
    merged = {**existing, **updates, "updatedAt": utc_now_iso()}
    saved = repo.upsert("pods", pod_id, workspace_id, merged)
    _record_audit(repo, workspace_id, actor_id, "pod", pod_id, "update", _changed_diff(existing, updates))
    return saved


def archive_pod(
    repo: BaseRepository, workspace_id: str, actor_id: str, pod_id: str
) -> dict[str, Any]:
    existing = _require_exists(repo, "pods", pod_id, workspace_id, "Pod")
    active_emps = [
        e for e in repo.list("employees", workspace_id) if e.get("podId") == pod_id and e.get("active", True)
    ]
    active_brands = [
        b for b in repo.list("brands", workspace_id) if b.get("podId") == pod_id and b.get("active", True)
    ]
    if active_emps or active_brands:
        raise AppError(
            code="REFERENCED_RECORD",
            message="Cannot archive a pod with active employees or brands.",
            status_code=status.HTTP_409_CONFLICT,
            details={"activeEmployees": len(active_emps), "activeBrands": len(active_brands)},
        )
    merged = {**existing, "active": False, "updatedAt": utc_now_iso()}
    saved = repo.upsert("pods", pod_id, workspace_id, merged)
    _record_audit(repo, workspace_id, actor_id, "pod", pod_id, "archive", {"active": {"before": True, "after": False}})
    return saved


# ---------------------------------------------------------------------------
# Employees
# ---------------------------------------------------------------------------
def create_employee(
    repo: BaseRepository, workspace_id: str, actor_id: str, data: dict[str, Any]
) -> dict[str, Any]:
    _assert_unique_code(
        repo, "employees", workspace_id, "employeeCode", data["employeeCode"], "Employee code"
    )
    _require_exists(repo, "pods", data["podId"], workspace_id, "Pod")
    if data.get("holidayCalendarId"):
        _require_exists(
            repo, "calendars", data["holidayCalendarId"], workspace_id, "Holiday calendar"
        )
    now = utc_now_iso()
    emp_id = generate_id("emp")
    record = {**data, "createdAt": now, "updatedAt": now}
    saved = repo.upsert("employees", emp_id, workspace_id, record)
    _record_audit(
        repo,
        workspace_id,
        actor_id,
        "employee",
        emp_id,
        "create",
        {"employeeCode": data["employeeCode"], "fullName": data["fullName"]},
    )
    return saved


def update_employee(
    repo: BaseRepository, workspace_id: str, actor_id: str, emp_id: str, updates: dict[str, Any]
) -> dict[str, Any]:
    existing = _require_exists(repo, "employees", emp_id, workspace_id, "Employee")
    if updates.get("employeeCode"):
        _assert_unique_code(
            repo,
            "employees",
            workspace_id,
            "employeeCode",
            updates["employeeCode"],
            "Employee code",
            exclude_id=emp_id,
        )
    if updates.get("podId"):
        new_pod_id = updates["podId"]
        _require_exists(repo, "pods", new_pod_id, workspace_id, "Pod")
        if new_pod_id != existing.get("podId"):
            old_pod = repo.get("pods", existing["podId"], workspace_id)
            if old_pod and old_pod.get("leadEmployeeId") == emp_id:
                raise AppError(
                    code="POD_LEAD_CONSTRAINT",
                    message="Reassign the current pod's lead before moving this employee to another pod.",
                    status_code=status.HTTP_409_CONFLICT,
                )
    if updates.get("holidayCalendarId"):
        _require_exists(
            repo, "calendars", updates["holidayCalendarId"], workspace_id, "Holiday calendar"
        )
    merged = {**existing, **updates, "updatedAt": utc_now_iso()}
    saved = repo.upsert("employees", emp_id, workspace_id, merged)
    _record_audit(
        repo, workspace_id, actor_id, "employee", emp_id, "update", _changed_diff(existing, updates)
    )
    return saved


def archive_employee(
    repo: BaseRepository, workspace_id: str, actor_id: str, emp_id: str
) -> dict[str, Any]:
    existing = _require_exists(repo, "employees", emp_id, workspace_id, "Employee")
    leading_pods = [
        p["name"] for p in repo.list("pods", workspace_id) if p.get("leadEmployeeId") == emp_id and p.get("active", True)
    ]
    if leading_pods:
        raise AppError(
            code="REFERENCED_RECORD",
            message="Cannot archive an employee who is currently a pod lead.",
            status_code=status.HTTP_409_CONFLICT,
            details={"leadingPods": leading_pods},
        )
    merged = {**existing, "active": False, "employmentStatus": "inactive", "updatedAt": utc_now_iso()}
    saved = repo.upsert("employees", emp_id, workspace_id, merged)
    _record_audit(repo, workspace_id, actor_id, "employee", emp_id, "archive", {"active": {"before": existing.get("active"), "after": False}})
    return saved


# ---------------------------------------------------------------------------
# Operating Calendars & Public Holidays
# ---------------------------------------------------------------------------
def create_calendar(
    repo: BaseRepository, workspace_id: str, actor_id: str, data: dict[str, Any]
) -> dict[str, Any]:
    _assert_unique_code(repo, "calendars", workspace_id, "name", data["name"], "Calendar name")
    now = utc_now_iso()
    cal_id = generate_id("cal")
    saved = repo.upsert("calendars", cal_id, workspace_id, {**data, "createdAt": now, "updatedAt": now})
    _record_audit(repo, workspace_id, actor_id, "calendar", cal_id, "create", {"name": data["name"]})
    return saved


def update_calendar(
    repo: BaseRepository, workspace_id: str, actor_id: str, cal_id: str, updates: dict[str, Any]
) -> dict[str, Any]:
    existing = _require_exists(repo, "calendars", cal_id, workspace_id, "Operating calendar")
    if updates.get("name"):
        _assert_unique_code(
            repo, "calendars", workspace_id, "name", updates["name"], "Calendar name", exclude_id=cal_id
        )
    merged = {**existing, **updates, "updatedAt": utc_now_iso()}
    saved = repo.upsert("calendars", cal_id, workspace_id, merged)
    _record_audit(repo, workspace_id, actor_id, "calendar", cal_id, "update", _changed_diff(existing, updates))
    return saved


def archive_calendar(
    repo: BaseRepository, workspace_id: str, actor_id: str, cal_id: str
) -> dict[str, Any]:
    existing = _require_exists(repo, "calendars", cal_id, workspace_id, "Operating calendar")
    brand_refs = [
        b for b in repo.list("brands", workspace_id) if b.get("defaultCalendarId") == cal_id and b.get("active", True)
    ]
    bp_refs = [
        bp for bp in repo.list("brandProcesses", workspace_id) if bp.get("calendarOverrideId") == cal_id and bp.get("active", True)
    ]
    if brand_refs or bp_refs:
        raise AppError(
            code="REFERENCED_RECORD",
            message="Cannot archive a calendar referenced by active brands or brand processes.",
            status_code=status.HTTP_409_CONFLICT,
            details={"activeBrands": len(brand_refs), "activeBrandProcesses": len(bp_refs)},
        )
    saved = repo.upsert("calendars", cal_id, workspace_id, {**existing, "active": False, "updatedAt": utc_now_iso()})
    _record_audit(repo, workspace_id, actor_id, "calendar", cal_id, "archive")
    return saved


def create_holiday(
    repo: BaseRepository, workspace_id: str, actor_id: str, data: dict[str, Any]
) -> dict[str, Any]:
    if data.get("calendarId"):
        _require_exists(repo, "calendars", data["calendarId"], workspace_id, "Operating calendar")
    now = utc_now_iso()
    hol_id = generate_id("hol")
    saved = repo.upsert("holidays", hol_id, workspace_id, {**data, "createdAt": now, "updatedAt": now})
    _record_audit(repo, workspace_id, actor_id, "holiday", hol_id, "create", {"name": data["name"], "date": data["date"]})
    return saved


def update_holiday(
    repo: BaseRepository, workspace_id: str, actor_id: str, hol_id: str, updates: dict[str, Any]
) -> dict[str, Any]:
    existing = _require_exists(repo, "holidays", hol_id, workspace_id, "Public holiday")
    if updates.get("calendarId"):
        _require_exists(repo, "calendars", updates["calendarId"], workspace_id, "Operating calendar")
    saved = repo.upsert("holidays", hol_id, workspace_id, {**existing, **updates, "updatedAt": utc_now_iso()})
    _record_audit(repo, workspace_id, actor_id, "holiday", hol_id, "update", _changed_diff(existing, updates))
    return saved


def delete_holiday(
    repo: BaseRepository, workspace_id: str, actor_id: str, hol_id: str
) -> dict[str, Any]:
    existing = _require_exists(repo, "holidays", hol_id, workspace_id, "Public holiday")
    repo.delete("holidays", hol_id, workspace_id)
    _record_audit(repo, workspace_id, actor_id, "holiday", hol_id, "delete", {"date": existing.get("date")})
    return existing


# ---------------------------------------------------------------------------
# Brands
# ---------------------------------------------------------------------------
def create_brand(
    repo: BaseRepository, workspace_id: str, actor_id: str, data: dict[str, Any]
) -> dict[str, Any]:
    _assert_unique_code(repo, "brands", workspace_id, "brandCode", data["brandCode"], "Brand code")
    _require_exists(repo, "pods", data["podId"], workspace_id, "Pod")
    _require_exists(repo, "calendars", data["defaultCalendarId"], workspace_id, "Operating calendar")
    now = utc_now_iso()
    brand_id = generate_id("brd")
    saved = repo.upsert("brands", brand_id, workspace_id, {**data, "createdAt": now, "updatedAt": now})
    _record_audit(repo, workspace_id, actor_id, "brand", brand_id, "create", {"brandCode": data["brandCode"], "name": data["name"]})
    return saved


def update_brand(
    repo: BaseRepository, workspace_id: str, actor_id: str, brand_id: str, updates: dict[str, Any]
) -> dict[str, Any]:
    existing = _require_exists(repo, "brands", brand_id, workspace_id, "Brand")
    if updates.get("brandCode"):
        _assert_unique_code(
            repo, "brands", workspace_id, "brandCode", updates["brandCode"], "Brand code", exclude_id=brand_id
        )
    if updates.get("podId"):
        _require_exists(repo, "pods", updates["podId"], workspace_id, "Pod")
    if updates.get("defaultCalendarId"):
        _require_exists(repo, "calendars", updates["defaultCalendarId"], workspace_id, "Operating calendar")
    saved = repo.upsert("brands", brand_id, workspace_id, {**existing, **updates, "updatedAt": utc_now_iso()})
    _record_audit(repo, workspace_id, actor_id, "brand", brand_id, "update", _changed_diff(existing, updates))
    return saved


def archive_brand(
    repo: BaseRepository, workspace_id: str, actor_id: str, brand_id: str
) -> dict[str, Any]:
    existing = _require_exists(repo, "brands", brand_id, workspace_id, "Brand")
    saved = repo.upsert("brands", brand_id, workspace_id, {**existing, "active": False, "updatedAt": utc_now_iso()})
    _record_audit(repo, workspace_id, actor_id, "brand", brand_id, "archive")
    return saved


# ---------------------------------------------------------------------------
# Processes
# ---------------------------------------------------------------------------
def create_process(
    repo: BaseRepository, workspace_id: str, actor_id: str, data: dict[str, Any]
) -> dict[str, Any]:
    _assert_unique_code(repo, "processes", workspace_id, "code", data["code"], "Process code")
    now = utc_now_iso()
    proc_id = generate_id("prc")
    saved = repo.upsert("processes", proc_id, workspace_id, {**data, "createdAt": now, "updatedAt": now})
    _record_audit(repo, workspace_id, actor_id, "process", proc_id, "create", {"code": data["code"], "name": data["name"]})
    return saved


def update_process(
    repo: BaseRepository, workspace_id: str, actor_id: str, proc_id: str, updates: dict[str, Any]
) -> dict[str, Any]:
    existing = _require_exists(repo, "processes", proc_id, workspace_id, "Process")
    if updates.get("code"):
        _assert_unique_code(
            repo, "processes", workspace_id, "code", updates["code"], "Process code", exclude_id=proc_id
        )
    saved = repo.upsert("processes", proc_id, workspace_id, {**existing, **updates, "updatedAt": utc_now_iso()})
    _record_audit(repo, workspace_id, actor_id, "process", proc_id, "update", _changed_diff(existing, updates))
    return saved


def archive_process(
    repo: BaseRepository, workspace_id: str, actor_id: str, proc_id: str
) -> dict[str, Any]:
    existing = _require_exists(repo, "processes", proc_id, workspace_id, "Process")
    active_bps = [
        bp for bp in repo.list("brandProcesses", workspace_id) if bp.get("processId") == proc_id and bp.get("active", True)
    ]
    if active_bps:
        raise AppError(
            code="REFERENCED_RECORD",
            message="Cannot archive a process referenced by active brand-process configurations.",
            status_code=status.HTTP_409_CONFLICT,
            details={"activeBrandProcesses": len(active_bps)},
        )
    saved = repo.upsert("processes", proc_id, workspace_id, {**existing, "active": False, "updatedAt": utc_now_iso()})
    _record_audit(repo, workspace_id, actor_id, "process", proc_id, "archive")
    return saved


# ---------------------------------------------------------------------------
# BrandProcesses
# ---------------------------------------------------------------------------
def _validate_bp_window(merged: dict[str, Any]) -> None:
    mode = merged.get("assignmentMode", "flexible")
    start = merged.get("shiftStart")
    end = merged.get("shiftEnd")
    if mode == "fixed":
        if not start or not end:
            raise AppError(
                code="INVALID_TIME_WINDOW",
                message="Fixed assignmentMode requires both shiftStart and shiftEnd.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
    elif bool(start) != bool(end):
        raise AppError(
            code="INVALID_TIME_WINDOW",
            message="Provide both shiftStart and shiftEnd or leave both empty.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    if start and end:
        start_m = parse_time_minutes(start)
        end_m = parse_time_minutes(end)
        if end_m <= start_m:
            raise AppError(
                code="INVALID_TIME_WINDOW",
                message="shiftEnd must be after shiftStart (no overnight shifts in MVP).",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        if mode == "fixed" and (end_m - start_m) < int(merged.get("effortMinutes", 0)):
            raise AppError(
                code="INVALID_TIME_WINDOW",
                message="Fixed shift window duration cannot be shorter than effortMinutes.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )


def create_brand_process(
    repo: BaseRepository, workspace_id: str, actor_id: str, data: dict[str, Any]
) -> dict[str, Any]:
    _require_exists(repo, "brands", data["brandId"], workspace_id, "Brand")
    _require_exists(repo, "processes", data["processId"], workspace_id, "Process")
    if data.get("calendarOverrideId"):
        _require_exists(repo, "calendars", data["calendarOverrideId"], workspace_id, "Operating calendar")

    if data.get("active", True):
        for bp in repo.list("brandProcesses", workspace_id):
            if (
                bp.get("active", True)
                and bp.get("brandId") == data["brandId"]
                and bp.get("processId") == data["processId"]
            ):
                raise AppError(
                    code="DUPLICATE_BRAND_PROCESS",
                    message="An active association for this brand and process already exists.",
                    status_code=status.HTTP_409_CONFLICT,
                )

    _validate_bp_window(data)
    now = utc_now_iso()
    bp_id = generate_id("bp")
    saved = repo.upsert("brandProcesses", bp_id, workspace_id, {**data, "createdAt": now, "updatedAt": now})
    _record_audit(
        repo,
        workspace_id,
        actor_id,
        "brandProcess",
        bp_id,
        "create",
        {"brandId": data["brandId"], "processId": data["processId"]},
    )
    return saved


def update_brand_process(
    repo: BaseRepository, workspace_id: str, actor_id: str, bp_id: str, updates: dict[str, Any]
) -> dict[str, Any]:
    existing = _require_exists(repo, "brandProcesses", bp_id, workspace_id, "Brand process")
    if updates.get("calendarOverrideId"):
        _require_exists(repo, "calendars", updates["calendarOverrideId"], workspace_id, "Operating calendar")
    merged = {**existing, **updates, "updatedAt": utc_now_iso()}
    _validate_bp_window(merged)
    saved = repo.upsert("brandProcesses", bp_id, workspace_id, merged)
    _record_audit(repo, workspace_id, actor_id, "brandProcess", bp_id, "update", _changed_diff(existing, updates))
    return saved


def archive_brand_process(
    repo: BaseRepository, workspace_id: str, actor_id: str, bp_id: str
) -> dict[str, Any]:
    existing = _require_exists(repo, "brandProcesses", bp_id, workspace_id, "Brand process")
    active_allocs = [
        a for a in repo.list("allocations", workspace_id) if a.get("brandProcessId") == bp_id and a.get("active", True)
    ]
    if active_allocs:
        raise AppError(
            code="REFERENCED_RECORD",
            message="Archive active allocations referencing this brand process before archiving it.",
            status_code=status.HTTP_409_CONFLICT,
            details={"activeAllocations": len(active_allocs)},
        )
    saved = repo.upsert("brandProcesses", bp_id, workspace_id, {**existing, "active": False, "updatedAt": utc_now_iso()})
    _record_audit(repo, workspace_id, actor_id, "brandProcess", bp_id, "archive")
    return saved


# ---------------------------------------------------------------------------
# Allocations
# ---------------------------------------------------------------------------
def _validate_allocation_overlap(
    repo: BaseRepository,
    workspace_id: str,
    candidate: dict[str, Any],
    exclude_id: str | None = None,
) -> None:
    if not candidate.get("active", True):
        return
    for alloc in repo.list("allocations", workspace_id):
        if exclude_id and alloc.get("id") == exclude_id:
            continue
        if not alloc.get("active", True):
            continue
        if (
            alloc.get("employeeId") == candidate["employeeId"]
            and alloc.get("brandProcessId") == candidate["brandProcessId"]
            and _dates_overlap(
                alloc["effectiveFrom"],
                alloc.get("effectiveTo"),
                candidate["effectiveFrom"],
                candidate.get("effectiveTo"),
            )
        ):
            raise AppError(
                code="DUPLICATE_ALLOCATION",
                message="An overlapping active allocation already exists for this employee and brand process.",
                status_code=status.HTTP_409_CONFLICT,
                details={"conflictingAllocationId": alloc.get("id")},
            )


def create_allocation(
    repo: BaseRepository, workspace_id: str, actor_id: str, data: dict[str, Any]
) -> dict[str, Any]:
    _require_exists(repo, "employees", data["employeeId"], workspace_id, "Employee")
    _require_exists(repo, "brandProcesses", data["brandProcessId"], workspace_id, "Brand process")
    _validate_allocation_overlap(repo, workspace_id, data)
    now = utc_now_iso()
    alloc_id = generate_id("alc")
    saved = repo.upsert("allocations", alloc_id, workspace_id, {**data, "createdAt": now, "updatedAt": now})
    _record_audit(
        repo,
        workspace_id,
        actor_id,
        "allocation",
        alloc_id,
        "create",
        {"employeeId": data["employeeId"], "brandProcessId": data["brandProcessId"], "allocationType": data["allocationType"]},
    )
    return saved


def update_allocation(
    repo: BaseRepository, workspace_id: str, actor_id: str, alloc_id: str, updates: dict[str, Any]
) -> dict[str, Any]:
    existing = _require_exists(repo, "allocations", alloc_id, workspace_id, "Allocation")
    merged = {**existing, **updates, "updatedAt": utc_now_iso()}
    start = parse_iso_date(merged["effectiveFrom"])
    if merged.get("effectiveTo"):
        if parse_iso_date(merged["effectiveTo"]) < start:
            raise AppError(
                code="INVALID_DATE_RANGE",
                message="effectiveTo must be on or after effectiveFrom.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
    _validate_allocation_overlap(repo, workspace_id, merged, exclude_id=alloc_id)
    saved = repo.upsert("allocations", alloc_id, workspace_id, merged)
    _record_audit(repo, workspace_id, actor_id, "allocation", alloc_id, "update", _changed_diff(existing, updates))
    return saved


def archive_allocation(
    repo: BaseRepository, workspace_id: str, actor_id: str, alloc_id: str
) -> dict[str, Any]:
    existing = _require_exists(repo, "allocations", alloc_id, workspace_id, "Allocation")
    saved = repo.upsert("allocations", alloc_id, workspace_id, {**existing, "active": False, "updatedAt": utc_now_iso()})
    _record_audit(repo, workspace_id, actor_id, "allocation", alloc_id, "archive")
    return saved


# ---------------------------------------------------------------------------
# Absences
# ---------------------------------------------------------------------------
def _validate_absence_overlap(
    repo: BaseRepository,
    workspace_id: str,
    candidate: dict[str, Any],
    exclude_id: str | None = None,
) -> None:
    if candidate.get("status") != "approved":
        return
    for abs_doc in repo.list("absences", workspace_id):
        if exclude_id and abs_doc.get("id") == exclude_id:
            continue
        if abs_doc.get("status") != "approved":
            continue
        if abs_doc.get("employeeId") == candidate["employeeId"] and _dates_overlap(
            abs_doc["startDate"],
            abs_doc["endDate"],
            candidate["startDate"],
            candidate["endDate"],
        ):
            raise AppError(
                code="CONTRADICTORY_ABSENCE",
                message="Employee already has an overlapping approved absence during these dates.",
                status_code=status.HTTP_409_CONFLICT,
                details={"conflictingAbsenceId": abs_doc.get("id")},
            )


def create_absence(
    repo: BaseRepository, workspace_id: str, actor_id: str, data: dict[str, Any]
) -> dict[str, Any]:
    _require_exists(repo, "employees", data["employeeId"], workspace_id, "Employee")
    _validate_absence_overlap(repo, workspace_id, data)
    now = utc_now_iso()
    if data.get("status") == "approved" and not data.get("approvedBy"):
        data = {**data, "approvedBy": actor_id}
    abs_id = generate_id("abs")
    saved = repo.upsert("absences", abs_id, workspace_id, {**data, "createdAt": now, "updatedAt": now})
    _record_audit(
        repo,
        workspace_id,
        actor_id,
        "absence",
        abs_id,
        "create",
        {"employeeId": data["employeeId"], "absenceType": data["absenceType"], "status": data["status"]},
    )
    return saved


def update_absence(
    repo: BaseRepository, workspace_id: str, actor_id: str, abs_id: str, updates: dict[str, Any]
) -> dict[str, Any]:
    existing = _require_exists(repo, "absences", abs_id, workspace_id, "Absence")
    merged = {**existing, **updates, "updatedAt": utc_now_iso()}
    if parse_iso_date(merged["endDate"]) < parse_iso_date(merged["startDate"]):
        raise AppError(
            code="INVALID_DATE_RANGE",
            message="endDate must be on or after startDate.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    if merged.get("status") == "approved" and not merged.get("approvedBy"):
        merged["approvedBy"] = actor_id
    _validate_absence_overlap(repo, workspace_id, merged, exclude_id=abs_id)
    saved = repo.upsert("absences", abs_id, workspace_id, merged)
    _record_audit(repo, workspace_id, actor_id, "absence", abs_id, "update", _changed_diff(existing, updates))
    return saved


def cancel_absence(
    repo: BaseRepository, workspace_id: str, actor_id: str, abs_id: str
) -> dict[str, Any]:
    existing = _require_exists(repo, "absences", abs_id, workspace_id, "Absence")
    saved = repo.upsert("absences", abs_id, workspace_id, {**existing, "status": "cancelled", "updatedAt": utc_now_iso()})
    _record_audit(repo, workspace_id, actor_id, "absence", abs_id, "cancel", {"status": {"before": existing.get("status"), "after": "cancelled"}})
    return saved
