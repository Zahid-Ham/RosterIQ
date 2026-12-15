"""Pure scheduling input preparation, demand expansion, and fingerprinting."""

from __future__ import annotations

import calendar as py_calendar
import hashlib
import json
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any

from app.scheduling.exceptions import SchedulingConfigError
from app.services.calendar_eval import (
    BrandProcessDayDemand,
    evaluate_brand_process_date,
    is_employee_holiday_off,
)
from app.utils.time_utils import parse_time_minutes


@dataclass(frozen=True)
class SchedulingInput:
    """Immutable, pure Python representation of all inputs for a single monthly solve."""

    workspace_id: str
    month: int
    year: int
    timezone: str
    dates: list[str]
    employees: list[dict[str, Any]]
    employees_by_id: dict[str, dict[str, Any]]
    pods_by_id: dict[str, dict[str, Any]]
    brands: list[dict[str, Any]]
    brands_by_id: dict[str, dict[str, Any]]
    processes_by_id: dict[str, dict[str, Any]]
    brand_processes: list[dict[str, Any]]
    brand_processes_by_id: dict[str, dict[str, Any]]
    allocations: list[dict[str, Any]]
    calendars_by_id: dict[str, dict[str, Any]]
    holidays: list[dict[str, Any]]
    approved_absences: list[dict[str, Any]]
    demands: dict[tuple[str, str], BrandProcessDayDemand]  # (date, bp_id) -> demand
    fixed_day_status: dict[tuple[str, str], str]  # (emp_id, date) -> 'L'|'C'|'U'|'H'
    weeks: list[list[str]]  # Complete Monday–Sunday 7-day weeks inside the month
    partial_boundary_weeks: list[list[str]]  # Partial leading/trailing weeks
    locked_days: dict[tuple[str, str], dict[str, Any]] = field(default_factory=dict)
    fingerprint: str = ""
    snapshot_dict: dict[str, Any] = field(default_factory=dict)


def expand_month_dates(year: int, month: int) -> list[str]:
    """Return sorted ISO YYYY-MM-DD strings for every day of the given month."""
    if not (1 <= month <= 12):
        raise SchedulingConfigError(f"Month must be 1..12, got {month}.")
    if not (2020 <= year <= 2035):
        raise SchedulingConfigError(f"Year must be 2020..2035, got {year}.")
    num_days = py_calendar.monthrange(year, month)[1]
    return [date(year, month, day).isoformat() for day in range(1, num_days + 1)]


def partition_iso_weeks(dates: list[str]) -> tuple[list[list[str]], list[list[str]]]:
    """Partition month dates into complete Monday–Sunday (7-day) weeks vs partial boundary weeks."""
    groups: dict[date, list[str]] = {}
    for iso_d in dates:
        d = date.fromisoformat(iso_d)
        monday = d - timedelta(days=d.weekday())
        groups.setdefault(monday, []).append(iso_d)

    complete: list[list[str]] = []
    partial: list[list[str]] = []
    for monday in sorted(groups.keys()):
        days = sorted(groups[monday])
        if len(days) == 7:
            complete.append(days)
        else:
            partial.append(days)
    return complete, partial


def _strip_timestamps(doc: dict[str, Any]) -> dict[str, Any]:
    """Remove non-scheduling metadata timestamps before fingerprinting."""
    return {k: v for k, v in sorted(doc.items()) if k not in ("createdAt", "updatedAt")}


def compute_input_fingerprint(
    year: int,
    month: int,
    timezone: str,
    employees: list[dict[str, Any]],
    brands: list[dict[str, Any]],
    processes: list[dict[str, Any]],
    brand_processes: list[dict[str, Any]],
    allocations: list[dict[str, Any]],
    calendars: list[dict[str, Any]],
    holidays: list[dict[str, Any]],
    approved_absences: list[dict[str, Any]],
) -> str:
    """Compute deterministic SHA-256 fingerprint of all scheduling-relevant inputs."""
    canonical = {
        "year": year,
        "month": month,
        "timezone": timezone,
        "employees": [_strip_timestamps(e) for e in sorted(employees, key=lambda x: x["id"])],
        "brands": [_strip_timestamps(b) for b in sorted(brands, key=lambda x: x["id"])],
        "processes": [_strip_timestamps(p) for p in sorted(processes, key=lambda x: x["id"])],
        "brandProcesses": [_strip_timestamps(bp) for bp in sorted(brand_processes, key=lambda x: x["id"])],
        "allocations": [_strip_timestamps(a) for a in sorted(allocations, key=lambda x: x["id"])],
        "calendars": [_strip_timestamps(c) for c in sorted(calendars, key=lambda x: x["id"])],
        "holidays": [_strip_timestamps(h) for h in sorted(holidays, key=lambda x: x["id"])],
        "approvedAbsences": [_strip_timestamps(ab) for ab in sorted(approved_absences, key=lambda x: x["id"])],
    }
    encoded = json.dumps(canonical, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def _absence_priority_status(absence_type: str) -> str:
    if absence_type == "leave":
        return "L"
    if absence_type == "comp_off":
        return "C"
    return "U"


def _validate_bp_config(bp: dict[str, Any], brand_ids: set[str], proc_ids: set[str], cal_ids: set[str]) -> None:
    if bp.get("brandId") not in brand_ids:
        raise SchedulingConfigError(
            f"Brand process '{bp.get('id')}' references missing/inactive brand '{bp.get('brandId')}'."
        )
    if bp.get("processId") not in proc_ids:
        raise SchedulingConfigError(
            f"Brand process '{bp.get('id')}' references missing/inactive process '{bp.get('processId')}'."
        )
    cal_override = bp.get("calendarOverrideId")
    if cal_override and cal_override not in cal_ids:
        raise SchedulingConfigError(
            f"Brand process '{bp.get('id')}' references missing calendar '{cal_override}'."
        )
    mode = bp.get("assignmentMode", "flexible")
    start = bp.get("shiftStart")
    end = bp.get("shiftEnd")
    if mode == "fixed":
        if not start or not end:
            raise SchedulingConfigError(
                f"Fixed brand process '{bp.get('id')}' must define both shiftStart and shiftEnd."
            )
    if start and end:
        s_m = parse_time_minutes(start)
        e_m = parse_time_minutes(end)
        if e_m <= s_m:
            raise SchedulingConfigError(
                f"Brand process '{bp.get('id')}' uses unsupported overnight shift ({start}–{end})."
            )
        if mode == "fixed" and (e_m - s_m) < int(bp.get("effortMinutes", 0)):
            raise SchedulingConfigError(
                f"Brand process '{bp.get('id')}' shift duration is shorter than effortMinutes."
            )


def build_scheduling_input(
    *,
    workspace_id: str,
    year: int,
    month: int,
    timezone: str = "Asia/Kolkata",
    employees: list[dict[str, Any]],
    pods: list[dict[str, Any]],
    brands: list[dict[str, Any]],
    processes: list[dict[str, Any]],
    brand_processes: list[dict[str, Any]],
    allocations: list[dict[str, Any]],
    calendars: list[dict[str, Any]],
    holidays: list[dict[str, Any]],
    absences: list[dict[str, Any]],
    locked_days: dict[tuple[str, str], dict[str, Any]] | None = None,
) -> SchedulingInput:
    """Build and validate a complete pure SchedulingInput from raw domain dicts."""
    dates = expand_month_dates(year, month)
    complete_weeks, partial_weeks = partition_iso_weeks(dates)

    active_emps = sorted(
        [e for e in employees if e.get("active", True)],
        key=lambda x: x["id"],
    )
    active_pods = {p["id"]: p for p in pods if p.get("active", True)}
    active_brands = sorted(
        [b for b in brands if b.get("active", True)],
        key=lambda x: x["id"],
    )
    active_procs = {p["id"]: p for p in processes if p.get("active", True)}
    active_bps = sorted(
        [bp for bp in brand_processes if bp.get("active", True)],
        key=lambda x: x["id"],
    )
    active_allocs = [a for a in allocations if a.get("active", True)]
    cals_by_id = {c["id"]: c for c in calendars if c.get("active", True)}
    approved_abs = [a for a in absences if a.get("status") == "approved"]

    if not active_emps:
        raise SchedulingConfigError("Cannot generate a roster with zero active employees.")

    brand_ids = {b["id"] for b in active_brands}
    proc_ids = set(active_procs.keys())
    cal_ids = set(cals_by_id.keys())

    for b in active_brands:
        if b.get("defaultCalendarId") not in cal_ids:
            raise SchedulingConfigError(
                f"Brand '{b.get('id')}' references missing/inactive default calendar '{b.get('defaultCalendarId')}'."
            )
    for bp in active_bps:
        _validate_bp_config(bp, brand_ids, proc_ids, cal_ids)

    brands_by_id = {b["id"]: b for b in active_brands}
    emps_by_id = {e["id"]: e for e in active_emps}
    bps_by_id = {bp["id"]: bp for bp in active_bps}

    # Expand daily demands reusing calendar_eval.py
    demands: dict[tuple[str, str], BrandProcessDayDemand] = {}
    for iso_d in dates:
        for bp in active_bps:
            brand = brands_by_id[bp["brandId"]]
            demands[(iso_d, bp["id"])] = evaluate_brand_process_date(
                iso_d, bp, brand, cals_by_id, holidays
            )

    # Pre-compute mandatory non-working employee-day statuses: L > C > U > H
    fixed_day_status: dict[tuple[str, str], str] = {}
    priority_order = {"L": 4, "C": 3, "U": 2, "H": 1}

    for ab in approved_abs:
        emp_id = ab.get("employeeId")
        if emp_id not in emps_by_id:
            continue
        code = _absence_priority_status(ab.get("absenceType", "unavailable"))
        s_date = ab.get("startDate", "")
        e_date = ab.get("endDate", "")
        for iso_d in dates:
            if s_date <= iso_d <= e_date:
                existing = fixed_day_status.get((emp_id, iso_d))
                if existing is None or priority_order[code] > priority_order[existing]:
                    fixed_day_status[(emp_id, iso_d)] = code

    for emp in active_emps:
        emp_id = emp["id"]
        for iso_d in dates:
            if (emp_id, iso_d) in fixed_day_status:
                continue
            is_hol_off, _ = is_employee_holiday_off(iso_d, emp, holidays)
            if is_hol_off:
                fixed_day_status[(emp_id, iso_d)] = "H"

    fingerprint = compute_input_fingerprint(
        year=year,
        month=month,
        timezone=timezone,
        employees=active_emps,
        brands=active_brands,
        processes=list(active_procs.values()),
        brand_processes=active_bps,
        allocations=active_allocs,
        calendars=list(cals_by_id.values()),
        holidays=holidays,
        approved_absences=approved_abs,
    )

    snapshot = {
        "year": year,
        "month": month,
        "timezone": timezone,
        "employees": active_emps,
        "pods": list(active_pods.values()),
        "brands": active_brands,
        "processes": list(active_procs.values()),
        "brandProcesses": active_bps,
        "allocations": active_allocs,
        "calendars": list(cals_by_id.values()),
        "holidays": holidays,
        "absences": approved_abs,
    }

    return SchedulingInput(
        workspace_id=workspace_id,
        month=month,
        year=year,
        timezone=timezone,
        dates=dates,
        employees=active_emps,
        employees_by_id=emps_by_id,
        pods_by_id=active_pods,
        brands=active_brands,
        brands_by_id=brands_by_id,
        processes_by_id=active_procs,
        brand_processes=active_bps,
        brand_processes_by_id=bps_by_id,
        allocations=active_allocs,
        calendars_by_id=cals_by_id,
        holidays=holidays,
        approved_absences=approved_abs,
        demands=demands,
        fixed_day_status=fixed_day_status,
        weeks=complete_weeks,
        partial_boundary_weeks=partial_weeks,
        locked_days=locked_days or {},
        fingerprint=fingerprint,
        snapshot_dict=snapshot,
    )
