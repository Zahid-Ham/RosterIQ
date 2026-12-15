"""Comprehensive tests for the pure OR-Tools CP-SAT scheduling engine."""

from __future__ import annotations

import pytest

from app.repositories.in_memory import InMemoryRepository
from app.scheduling.exceptions import ContradictoryConstraintError
from app.scheduling.input_builder import (
    build_scheduling_input,
    expand_month_dates,
    partition_iso_weeks,
)
from app.scheduling.solver import solve_roster
from app.scheduling.validator import validate_roster
from app.services.demo_seed import seed_workspace


def _mini_input(
    *,
    year: int = 2026,
    month: int = 12,
    employees=None,
    brands=None,
    processes=None,
    brand_processes=None,
    allocations=None,
    calendars=None,
    holidays=None,
    absences=None,
    locked_days=None,
):
    return build_scheduling_input(
        workspace_id="ws_mini",
        year=year,
        month=month,
        employees=employees
        or [
            {
                "id": "e1",
                "fullName": "Alice",
                "podId": "p1",
                "skills": ["CS"],
                "dailyCapacityMinutes": 480,
                "weeklyOffCount": 1,
                "preferredWeeklyOffDays": [6],
                "worksOnPublicHolidays": True,
                "active": True,
            },
            {
                "id": "e2",
                "fullName": "Bob",
                "podId": "p1",
                "skills": ["CS"],
                "dailyCapacityMinutes": 480,
                "weeklyOffCount": 1,
                "preferredWeeklyOffDays": [0],
                "worksOnPublicHolidays": True,
                "active": True,
            },
        ],
        pods=[{"id": "p1", "name": "Pod 1", "active": True}],
        brands=brands or [{"id": "b1", "name": "Brand 1", "podId": "p1", "defaultCalendarId": "c1", "active": True}],
        processes=processes or [{"id": "pr1", "name": "CS", "code": "CS", "active": True}],
        brand_processes=brand_processes
        or [
            {
                "id": "bp1",
                "brandId": "b1",
                "processId": "pr1",
                "minimumStaff": 1,
                "effortMinutes": 240,
                "assignmentMode": "flexible",
                "requiredSkills": ["CS"],
                "active": True,
            }
        ],
        allocations=allocations
        or [
            {"id": "a1", "employeeId": "e1", "brandProcessId": "bp1", "allocationType": "primary", "effectiveFrom": "2026-01-01", "active": True},
            {"id": "a2", "employeeId": "e2", "brandProcessId": "bp1", "allocationType": "backup", "effectiveFrom": "2026-01-01", "active": True},
        ],
        calendars=calendars
        or [
            {
                "id": "c1",
                "name": "365",
                "calendarType": "all_days",
                "workingWeekdays": [0, 1, 2, 3, 4, 5, 6],
                "operatesOnPublicHolidays": True,
                "dateOverrides": {},
                "active": True,
            }
        ],
        holidays=holidays or [],
        absences=absences or [],
        locked_days=locked_days,
    )


def test_month_expansion_normal_leap_and_boundary_weeks() -> None:
    assert len(expand_month_dates(2025, 2)) == 28
    assert len(expand_month_dates(2024, 2)) == 29
    assert len(expand_month_dates(2026, 4)) == 30
    assert len(expand_month_dates(2026, 12)) == 31

    complete, partial = partition_iso_weeks(expand_month_dates(2026, 12))
    assert all(len(w) == 7 for w in complete)
    assert all(len(w) < 7 for w in partial)
    assert len(partial) >= 1


def test_fingerprint_ignores_timestamps() -> None:
    inp1 = _mini_input()
    inp2 = _mini_input(
        employees=[
            {
                "id": "e1",
                "fullName": "Alice",
                "podId": "p1",
                "skills": ["CS"],
                "dailyCapacityMinutes": 480,
                "weeklyOffCount": 1,
                "preferredWeeklyOffDays": [6],
                "worksOnPublicHolidays": True,
                "active": True,
                "updatedAt": "2099-01-01T00:00:00+00:00",
            },
            {
                "id": "e2",
                "fullName": "Bob",
                "podId": "p1",
                "skills": ["CS"],
                "dailyCapacityMinutes": 480,
                "weeklyOffCount": 1,
                "preferredWeeklyOffDays": [0],
                "worksOnPublicHolidays": True,
                "active": True,
            },
        ]
    )
    assert inp1.fingerprint == inp2.fingerprint


def test_single_resource_with_backup_and_pending_leave_ignored() -> None:
    inp = _mini_input(
        absences=[
            {
                "id": "ab1",
                "employeeId": "e1",
                "absenceType": "leave",
                "startDate": "2026-12-10",
                "endDate": "2026-12-12",
                "status": "approved",
            },
            {
                "id": "ab2",
                "employeeId": "e2",
                "absenceType": "leave",
                "startDate": "2026-12-10",
                "endDate": "2026-12-12",
                "status": "pending",  # Must NOT block e2!
            },
        ]
    )
    out = solve_roster("r1", 1, inp, timeout_seconds=5.0, num_workers=1)
    assert out.solver_status in ("optimal", "feasible")
    val, _ = validate_roster("r1", 1, inp, out.days)
    assert val.isValid is True
    assert val.metrics.coveragePercentage == 100.0


def test_full_week_approved_leave_is_exempt_from_weekly_off() -> None:
    # 2026-12-07..2026-12-13 is a complete Mon–Sun week.
    # Include a 3rd eligible employee so coverage remains 100% while e2 takes weekly off.
    inp = _mini_input(
        employees=[
            {
                "id": "e1", "fullName": "Alice", "podId": "p1", "skills": ["CS"],
                "dailyCapacityMinutes": 480, "weeklyOffCount": 1, "preferredWeeklyOffDays": [6],
                "worksOnPublicHolidays": True, "active": True,
            },
            {
                "id": "e2", "fullName": "Bob", "podId": "p1", "skills": ["CS"],
                "dailyCapacityMinutes": 480, "weeklyOffCount": 1, "preferredWeeklyOffDays": [0],
                "worksOnPublicHolidays": True, "active": True,
            },
            {
                "id": "e3", "fullName": "Carol", "podId": "p1", "skills": ["CS"],
                "dailyCapacityMinutes": 480, "weeklyOffCount": 1, "preferredWeeklyOffDays": [1],
                "worksOnPublicHolidays": True, "active": True,
            },
        ],
        allocations=[
            {"id": "a1", "employeeId": "e1", "brandProcessId": "bp1", "allocationType": "primary", "effectiveFrom": "2026-01-01", "active": True},
            {"id": "a2", "employeeId": "e2", "brandProcessId": "bp1", "allocationType": "backup", "effectiveFrom": "2026-01-01", "active": True},
            {"id": "a3", "employeeId": "e3", "brandProcessId": "bp1", "allocationType": "backup", "effectiveFrom": "2026-01-01", "active": True},
        ],
        absences=[
            {
                "id": "ab_full",
                "employeeId": "e1",
                "absenceType": "leave",
                "startDate": "2026-12-07",
                "endDate": "2026-12-13",
                "status": "approved",
            }
        ],
    )
    out = solve_roster("r1", 1, inp, timeout_seconds=5.0, num_workers=1)
    val, _ = validate_roster("r1", 1, inp, out.days)
    assert val.isValid is True
    e1_week = [d for d in out.days if d.employeeId == "e1" and "2026-12-07" <= d.date <= "2026-12-13"]
    assert all(d.status == "L" for d in e1_week)


def test_overlapping_fixed_shifts_and_exclusive_assignment_infeasible() -> None:
    inp = _mini_input(
        employees=[
            {
                "id": "e1",
                "fullName": "Alice",
                "podId": "p1",
                "skills": ["CS"],
                "dailyCapacityMinutes": 480,
                "weeklyOffCount": 0,
                "worksOnPublicHolidays": True,
                "active": True,
            }
        ],
        brand_processes=[
            {
                "id": "bp1",
                "brandId": "b1",
                "processId": "pr1",
                "minimumStaff": 1,
                "effortMinutes": 120,
                "assignmentMode": "fixed",
                "shiftStart": "09:00",
                "shiftEnd": "12:00",
                "requiredSkills": ["CS"],
                "active": True,
            },
            {
                "id": "bp2",
                "brandId": "b1",
                "processId": "pr1",
                "minimumStaff": 1,
                "effortMinutes": 120,
                "assignmentMode": "fixed",
                "shiftStart": "11:00",
                "shiftEnd": "14:00",
                "requiredSkills": ["CS"],
                "active": True,
            },
        ],
        allocations=[
            {"id": "a1", "employeeId": "e1", "brandProcessId": "bp1", "allocationType": "primary", "effectiveFrom": "2026-01-01", "active": True},
            {"id": "a2", "employeeId": "e1", "brandProcessId": "bp2", "allocationType": "primary", "effectiveFrom": "2026-01-01", "active": True},
        ],
    )
    out = solve_roster("r_ov", 1, inp, timeout_seconds=5.0, num_workers=1)
    assert out.metadata.strictStatus == "infeasible"
    assert out.solver_status == "partial"
    val, _ = validate_roster("r_ov", 1, inp, out.days)
    assert val.isValid is False
    assert val.metrics.totalStaffingShortfall > 0


def test_contradictory_locked_decision_raises_explicit_error() -> None:
    inp = _mini_input(
        absences=[
            {
                "id": "ab1",
                "employeeId": "e1",
                "absenceType": "leave",
                "startDate": "2026-12-10",
                "endDate": "2026-12-10",
                "status": "approved",
            }
        ],
        locked_days={
            ("e1", "2026-12-10"): {"locked": True, "status": "W", "assignments": []},
        },
    )
    with pytest.raises(ContradictoryConstraintError):
        solve_roster("r_lock", 1, inp, timeout_seconds=5.0, num_workers=1)


def test_full_feasible_baseline_and_infeasible_shortage_scenarios() -> None:
    # Feasible baseline
    repo_f = InMemoryRepository()
    seed_workspace(repo_f, "ws_f", "u", scenario="feasible_baseline")
    inp_f = build_scheduling_input(
        workspace_id="ws_f",
        year=2026,
        month=12,
        employees=repo_f.list("employees", "ws_f"),
        pods=repo_f.list("pods", "ws_f"),
        brands=repo_f.list("brands", "ws_f"),
        processes=repo_f.list("processes", "ws_f"),
        brand_processes=repo_f.list("brandProcesses", "ws_f"),
        allocations=repo_f.list("allocations", "ws_f"),
        calendars=repo_f.list("calendars", "ws_f"),
        holidays=repo_f.list("holidays", "ws_f"),
        absences=repo_f.list("absences", "ws_f"),
    )
    out_f = solve_roster("ros_f", 1, inp_f, timeout_seconds=10.0, num_workers=1, random_seed=42)
    val_f, _ = validate_roster("ros_f", 1, inp_f, out_f.days)
    assert out_f.solver_status in ("optimal", "feasible")
    assert val_f.isValid is True
    assert val_f.blockingConflictCount == 0
    assert val_f.metrics.coveragePercentage == 100.0
    assert val_f.metrics.totalEmployees == 32
    assert val_f.metrics.totalBrands == 25

    # Infeasible shortage
    repo_i = InMemoryRepository()
    seed_workspace(repo_i, "ws_i", "u", scenario="infeasible_shortage")
    inp_i = build_scheduling_input(
        workspace_id="ws_i",
        year=2026,
        month=12,
        employees=repo_i.list("employees", "ws_i"),
        pods=repo_i.list("pods", "ws_i"),
        brands=repo_i.list("brands", "ws_i"),
        processes=repo_i.list("processes", "ws_i"),
        brand_processes=repo_i.list("brandProcesses", "ws_i"),
        allocations=repo_i.list("allocations", "ws_i"),
        calendars=repo_i.list("calendars", "ws_i"),
        holidays=repo_i.list("holidays", "ws_i"),
        absences=repo_i.list("absences", "ws_i"),
    )
    out_i = solve_roster("ros_i", 1, inp_i, timeout_seconds=10.0, num_workers=1, random_seed=42)
    val_i, _ = validate_roster("ros_i", 1, inp_i, out_i.days)
    assert out_i.metadata.strictStatus == "infeasible"
    assert out_i.solver_status == "partial"
    assert val_i.isValid is False
    assert val_i.metrics.totalStaffingShortfall > 0
