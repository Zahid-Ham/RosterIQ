"""Independent validator corruption tests — verifies injected violations are caught."""

from __future__ import annotations

from app.schemas.roster import DailyAssignment
from app.scheduling.input_builder import build_scheduling_input
from app.scheduling.solver import solve_roster
from app.scheduling.validator import validate_roster


def _base_valid_roster():
    inp = build_scheduling_input(
        workspace_id="ws_val",
        year=2026,
        month=12,
        employees=[
            {
                "id": "e1",
                "fullName": "Alice",
                "podId": "p1",
                "skills": ["CS"],
                "dailyCapacityMinutes": 300,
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
                "dailyCapacityMinutes": 300,
                "weeklyOffCount": 1,
                "preferredWeeklyOffDays": [0],
                "worksOnPublicHolidays": True,
                "active": True,
            },
        ],
        pods=[{"id": "p1", "name": "Pod 1", "active": True}],
        brands=[{"id": "b1", "name": "Brand 1", "podId": "p1", "defaultCalendarId": "c_sun_off", "active": True}],
        processes=[{"id": "pr1", "name": "CS", "code": "CS", "active": True}],
        brand_processes=[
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
        allocations=[
            {"id": "a1", "employeeId": "e1", "brandProcessId": "bp1", "allocationType": "primary", "effectiveFrom": "2026-01-01", "active": True},
            {"id": "a2", "employeeId": "e2", "brandProcessId": "bp1", "allocationType": "backup", "effectiveFrom": "2026-01-01", "active": True},
        ],
        calendars=[
            {
                "id": "c_sun_off",
                "name": "Sun Off",
                "calendarType": "sundays_and_holidays_off",
                "workingWeekdays": [0, 1, 2, 3, 4, 5],
                "operatesOnPublicHolidays": False,
                "dateOverrides": {},
                "active": True,
            }
        ],
        holidays=[],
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
    )
    out = solve_roster("rv", 1, inp, timeout_seconds=5.0, num_workers=1)
    assert validate_roster("rv", 1, inp, out.days)[0].isValid is True
    return inp, out.days


def test_validator_detects_missing_coverage() -> None:
    inp, days = _base_valid_roster()
    # Strip assignments on 2026-12-08 (Tuesday, operating)
    for d in days:
        if d.date == "2026-12-08":
            d.assignments = []
    val, _ = validate_roster("rv", 1, inp, days)
    assert val.isValid is False
    assert any(c.conflictType == "ZERO_COVERAGE" and c.date == "2026-12-08" for c in val.conflicts)


def test_validator_detects_duplicate_assignment() -> None:
    inp, days = _base_valid_roster()
    target = next(d for d in days if d.assignments)
    target.assignments.append(target.assignments[0].model_copy())
    val, _ = validate_roster("rv", 1, inp, days)
    assert any(c.conflictType == "DUPLICATE_ASSIGNMENT" for c in val.conflicts)


def test_validator_detects_assignment_during_approved_leave() -> None:
    inp, days = _base_valid_roster()
    target = next(d for d in days if d.employeeId == "e1" and d.date == "2026-12-10")
    target.assignments.append(
        DailyAssignment(
            employeeId="e1",
            brandId="b1",
            processId="pr1",
            brandProcessId="bp1",
            allocationId="a1",
            allocationType="primary",
            effortMinutes=240,
            assignmentMode="flexible",
        )
    )
    val, _ = validate_roster("rv", 1, inp, days)
    assert any(c.conflictType == "ASSIGNMENT_DURING_APPROVED_LEAVE" for c in val.conflicts)


def test_validator_detects_capacity_violation() -> None:
    inp, days = _base_valid_roster()
    # Add a second 240m brand process -> 480m > 300m capacity
    inp.brand_processes_by_id["bp2"] = {
        "id": "bp2",
        "brandId": "b1",
        "processId": "pr1",
        "effortMinutes": 240,
        "assignmentMode": "flexible",
        "requiredSkills": ["CS"],
    }
    target = next(d for d in days if d.assignments)
    target.assignments.append(
        DailyAssignment(
            employeeId=target.employeeId,
            brandId="b1",
            processId="pr1",
            brandProcessId="bp2",
            allocationId="fake",
            allocationType="backup",
            effortMinutes=240,
            assignmentMode="flexible",
        )
    )
    val, _ = validate_roster("rv", 1, inp, days)
    assert any(c.conflictType == "EMPLOYEE_OVER_CAPACITY" for c in val.conflicts)
    assert any(c.conflictType == "INVALID_ALLOCATION" for c in val.conflicts)


def test_validator_detects_missing_employee_date_and_closed_day_assignment() -> None:
    inp, days = _base_valid_roster()
    # Inject assignment on Sunday 2026-12-20 (closed)
    sun = next(d for d in days if d.employeeId == "e2" and d.date == "2026-12-20")
    sun.status = "W"
    sun.assignments.append(
        DailyAssignment(
            employeeId="e2",
            brandId="b1",
            processId="pr1",
            brandProcessId="bp1",
            allocationId="a2",
            allocationType="backup",
            effortMinutes=240,
            assignmentMode="flexible",
        )
    )
    # Remove one employee-date record
    trimmed = [d for d in days if not (d.employeeId == "e1" and d.date == "2026-12-01")]
    val, _ = validate_roster("rv", 1, inp, trimmed)
    assert any(c.conflictType == "MISSING_EMPLOYEE_DATE" for c in val.conflicts)
    assert any(c.conflictType == "ASSIGNMENT_ON_CLOSED_DAY" for c in val.conflicts)
