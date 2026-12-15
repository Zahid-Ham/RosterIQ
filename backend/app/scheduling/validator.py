"""Independent roster validator and deterministic conflict detector.

Never trusts solver status or output metrics. Recomputes correctness directly
from SchedulingInput and persisted RosterDay records.
"""

from __future__ import annotations

import hashlib
from datetime import date
from typing import Any

from app.schemas.roster import (
    Conflict,
    ConflictSeverity,
    ConflictType,
    ProcessDayCoverage,
    RosterDay,
    ValidationResult,
)
from app.scheduling.eligibility import (
    assignments_are_incompatible,
    employee_satisfies_skills,
    get_preferred_allocation,
)
from app.scheduling.input_builder import SchedulingInput
from app.scheduling.metrics import compute_roster_metrics
from app.utils.time_utils import utc_now_iso


def _det_conflict_id(roster_id: str, conflict_type: str, key: str) -> str:
    raw = f"{roster_id}:{conflict_type}:{key}".encode("utf-8")
    return f"cnf_{hashlib.sha1(raw).hexdigest()[:12]}"


def _brand_label(inp: SchedulingInput, brand_id: str) -> str:
    b = inp.brands_by_id.get(brand_id)
    return b.get("name", brand_id) if b else brand_id


def _proc_label(inp: SchedulingInput, proc_id: str) -> str:
    p = inp.processes_by_id.get(proc_id)
    return p.get("name", proc_id) if p else proc_id


def _emp_label(inp: SchedulingInput, emp_id: str) -> str:
    e = inp.employees_by_id.get(emp_id)
    return e.get("fullName", emp_id) if e else emp_id


def recompute_coverage(
    roster_id: str,
    revision: int,
    inp: SchedulingInput,
    days: list[RosterDay],
) -> list[ProcessDayCoverage]:
    """Derive actual daily brand-process coverage strictly from scheduled assignments."""
    assigned_by_key: dict[tuple[str, str], set[str]] = {}
    for d in days:
        for a in d.assignments:
            assigned_by_key.setdefault((d.date, a.brandProcessId), set()).add(d.employeeId)

    coverage: list[ProcessDayCoverage] = []
    for iso_d in inp.dates:
        for bp in inp.brand_processes:
            bp_id = bp["id"]
            demand = inp.demands[(iso_d, bp_id)]
            emp_ids = sorted(assigned_by_key.get((iso_d, bp_id), set()))
            actual = len(emp_ids)
            if not demand.is_operating or demand.required_staff <= 0:
                status = "closed"
                shortfall = 0
            else:
                shortfall = max(0, demand.required_staff - actual)
                if shortfall == 0:
                    status = "covered"
                elif actual == 0:
                    status = "uncovered"
                else:
                    status = "understaffed"

            cov_id = f"cov_{iso_d}_{bp_id}"
            coverage.append(
                ProcessDayCoverage(
                    id=cov_id,
                    rosterId=roster_id,
                    revision=revision,
                    date=iso_d,
                    brandId=bp["brandId"],
                    processId=bp["processId"],
                    brandProcessId=bp_id,
                    operating=demand.is_operating,
                    requiredStaff=demand.required_staff,
                    actualStaff=actual,
                    assignedEmployeeIds=emp_ids,
                    shortfall=shortfall,
                    coverageStatus=status,
                )
            )
    return coverage


def validate_roster(
    roster_id: str,
    revision: int,
    inp: SchedulingInput,
    days: list[RosterDay],
) -> tuple[ValidationResult, list[ProcessDayCoverage]]:
    """Independently validate all mandatory and soft scheduling rules."""
    now = utc_now_iso()
    conflicts: list[Conflict] = []

    def add_conflict(
        conflict_type: ConflictType,
        severity: ConflictSeverity,
        constraint_type: str,
        key: str,
        *,
        title: str,
        description: str,
        iso_date: str | None = None,
        emp_ids: list[str] | None = None,
        brand_ids: list[str] | None = None,
        bp_ids: list[str] | None = None,
        expected: Any = None,
        actual: Any = None,
        shortfall: int = 0,
        resolution: str = "",
        blocking: bool = True,
    ) -> None:
        conflicts.append(
            Conflict(
                id=_det_conflict_id(roster_id, conflict_type, key),
                rosterId=roster_id,
                revision=revision,
                conflictType=conflict_type,
                severity=severity,
                constraintType=constraint_type,  # type: ignore[arg-type]
                date=iso_date,
                employeeIds=emp_ids or [],
                brandIds=brand_ids or [],
                brandProcessIds=bp_ids or [],
                title=title,
                description=description,
                expected=expected,
                actual=actual,
                shortfall=shortfall,
                possibleResolution=resolution,
                blocking=blocking,
                status="open",
                createdAt=now,
            )
        )

    day_map: dict[tuple[str, str], RosterDay] = {}
    for d in days:
        key = (d.employeeId, d.date)
        if key in day_map:
            add_conflict(
                "DUPLICATE_ASSIGNMENT",
                "critical",
                "hard",
                f"dupday_{d.employeeId}_{d.date}",
                title="Duplicate employee-date record",
                description=f"Multiple roster-day records exist for {_emp_label(inp, d.employeeId)} on {d.date}.",
                iso_date=d.date,
                emp_ids=[d.employeeId],
                resolution="Remove duplicate record and regenerate.",
            )
        day_map[key] = d

    # 1. Check completeness, statuses, absences, holidays, eligibility, capacity, shifts
    for emp in inp.employees:
        emp_id = emp["id"]
        capacity = int(emp.get("dailyCapacityMinutes", 480))
        pref_days = set(emp.get("preferredWeeklyOffDays") or [])

        for iso_d in inp.dates:
            rd = day_map.get((emp_id, iso_d))
            if rd is None:
                add_conflict(
                    "MISSING_EMPLOYEE_DATE",
                    "critical",
                    "hard",
                    f"miss_{emp_id}_{iso_d}",
                    title="Missing employee-date record",
                    description=f"No roster entry found for {_emp_label(inp, emp_id)} on {iso_d}.",
                    iso_date=iso_d,
                    emp_ids=[emp_id],
                    resolution="Regenerate the roster for the full month.",
                )
                continue

            fixed_status = inp.fixed_day_status.get((emp_id, iso_d))
            # Check approved absence / holiday violations
            if rd.assignments and fixed_status == "L":
                add_conflict(
                    "ASSIGNMENT_DURING_APPROVED_LEAVE",
                    "critical",
                    "hard",
                    f"leave_{emp_id}_{iso_d}",
                    title="Assignment during approved leave",
                    description=f"{_emp_label(inp, emp_id)} has work assigned on {iso_d} despite approved leave.",
                    iso_date=iso_d,
                    emp_ids=[emp_id],
                    resolution="Remove assignment and assign an eligible backup.",
                )
            elif rd.assignments and fixed_status == "C":
                add_conflict(
                    "ASSIGNMENT_DURING_COMP_OFF",
                    "critical",
                    "hard",
                    f"comp_{emp_id}_{iso_d}",
                    title="Assignment during approved comp-off",
                    description=f"{_emp_label(inp, emp_id)} has work assigned on {iso_d} despite approved comp-off.",
                    iso_date=iso_d,
                    emp_ids=[emp_id],
                    resolution="Remove assignment and assign an eligible backup.",
                )
            elif rd.assignments and fixed_status == "U":
                add_conflict(
                    "ASSIGNMENT_DURING_UNAVAILABILITY",
                    "critical",
                    "hard",
                    f"unav_{emp_id}_{iso_d}",
                    title="Assignment during unavailability",
                    description=f"{_emp_label(inp, emp_id)} is marked unavailable on {iso_d} but has assignments.",
                    iso_date=iso_d,
                    emp_ids=[emp_id],
                    resolution="Remove assignment and review employee availability.",
                )
            elif rd.assignments and fixed_status == "H":
                add_conflict(
                    "EMPLOYEE_HOLIDAY_VIOLATION",
                    "critical",
                    "hard",
                    f"hol_{emp_id}_{iso_d}",
                    title="Assignment on employee public holiday",
                    description=f"{_emp_label(inp, emp_id)} is entitled to a holiday off on {iso_d} but is assigned work.",
                    iso_date=iso_d,
                    emp_ids=[emp_id],
                    resolution="Assign an employee available on public holidays.",
                )

            if rd.assignments and rd.status != "W":
                add_conflict(
                    "INCOMPATIBLE_ASSIGNMENTS",
                    "critical",
                    "hard",
                    f"status_{emp_id}_{iso_d}",
                    title="Inconsistent employee-day status",
                    description=f"{_emp_label(inp, emp_id)} has status '{rd.status}' on {iso_d} with active assignments.",
                    iso_date=iso_d,
                    emp_ids=[emp_id],
                    expected="W",
                    actual=rd.status,
                    resolution="Ensure working status when assignments exist.",
                )

            if fixed_status is not None and rd.status == "O":
                add_conflict(
                    "WEEKLY_REST_VIOLATION",
                    "critical",
                    "hard",
                    f"abs_as_off_{emp_id}_{iso_d}",
                    title="Mandatory absence converted to weekly off",
                    description=f"{_emp_label(inp, emp_id)}'s mandatory status '{fixed_status}' on {iso_d} was marked as weekly off 'O'.",
                    iso_date=iso_d,
                    emp_ids=[emp_id],
                    expected=fixed_status,
                    actual="O",
                    resolution="Do not convert approved leave or holidays into weekly offs.",
                )

            # Duplicate assignment check & per-assignment eligibility
            seen_bps: set[str] = set()
            total_effort = 0
            assigned_bp_docs: list[dict[str, Any]] = []
            for a in rd.assignments:
                bp_id = a.brandProcessId
                if bp_id in seen_bps:
                    add_conflict(
                        "DUPLICATE_ASSIGNMENT",
                        "critical",
                        "hard",
                        f"dupasg_{emp_id}_{iso_d}_{bp_id}",
                        title="Duplicate brand-process assignment",
                        description=f"{_emp_label(inp, emp_id)} is assigned twice to '{bp_id}' on {iso_d}.",
                        iso_date=iso_d,
                        emp_ids=[emp_id],
                        bp_ids=[bp_id],
                        resolution="Deduplicate assignment entry.",
                    )
                    continue
                seen_bps.add(bp_id)

                bp = inp.brand_processes_by_id.get(bp_id)
                if not bp:
                    add_conflict(
                        "INVALID_ALLOCATION",
                        "critical",
                        "hard",
                        f"nobp_{emp_id}_{iso_d}_{bp_id}",
                        title="Unknown brand-process reference",
                        description=f"Assignment references missing/inactive brand process '{bp_id}' on {iso_d}.",
                        iso_date=iso_d,
                        emp_ids=[emp_id],
                        bp_ids=[bp_id],
                        resolution="Remove invalid assignment.",
                    )
                    continue

                assigned_bp_docs.append(bp)
                total_effort += int(bp.get("effortMinutes", a.effortMinutes))

                demand = inp.demands.get((iso_d, bp_id))
                if demand and not demand.is_operating:
                    add_conflict(
                        "ASSIGNMENT_ON_CLOSED_DAY",
                        "critical",
                        "hard",
                        f"closed_{emp_id}_{iso_d}_{bp_id}",
                        title="Assignment on closed operating day",
                        description=(
                            f"{_emp_label(inp, emp_id)} is assigned to {_brand_label(inp, bp['brandId'])} "
                            f"{_proc_label(inp, bp['processId'])} on closed date {iso_d}."
                        ),
                        iso_date=iso_d,
                        emp_ids=[emp_id],
                        brand_ids=[bp["brandId"]],
                        bp_ids=[bp_id],
                        resolution="Remove assignment on non-operating day.",
                    )

                if not employee_satisfies_skills(emp, bp):
                    add_conflict(
                        "MISSING_REQUIRED_SKILL",
                        "critical",
                        "hard",
                        f"skill_{emp_id}_{iso_d}_{bp_id}",
                        title="Missing required skill",
                        description=f"{_emp_label(inp, emp_id)} lacks required skills for {_brand_label(inp, bp['brandId'])} {_proc_label(inp, bp['processId'])}.",
                        iso_date=iso_d,
                        emp_ids=[emp_id],
                        brand_ids=[bp["brandId"]],
                        bp_ids=[bp_id],
                        expected=bp.get("requiredSkills", []),
                        actual=emp.get("skills", []),
                        resolution="Assign a qualified employee with required skills.",
                    )

                alc = get_preferred_allocation(emp_id, bp_id, iso_d, inp.allocations)
                if alc is None:
                    add_conflict(
                        "INVALID_ALLOCATION",
                        "critical",
                        "hard",
                        f"alc_{emp_id}_{iso_d}_{bp_id}",
                        title="Ineligible or expired allocation",
                        description=(
                            f"{_emp_label(inp, emp_id)} has no active effective allocation for "
                            f"{_brand_label(inp, bp['brandId'])} {_proc_label(inp, bp['processId'])} on {iso_d}."
                        ),
                        iso_date=iso_d,
                        emp_ids=[emp_id],
                        brand_ids=[bp["brandId"]],
                        bp_ids=[bp_id],
                        resolution="Assign an employee with an effective allocation.",
                    )

            # Daily capacity check
            if total_effort > capacity:
                add_conflict(
                    "EMPLOYEE_OVER_CAPACITY",
                    "critical",
                    "hard",
                    f"cap_{emp_id}_{iso_d}",
                    title="Daily workload capacity exceeded",
                    description=(
                        f"{_emp_label(inp, emp_id)} is assigned {total_effort} minutes on {iso_d}, "
                        f"exceeding daily capacity of {capacity} minutes."
                    ),
                    iso_date=iso_d,
                    emp_ids=[emp_id],
                    expected=f"<= {capacity}m",
                    actual=f"{total_effort}m",
                    resolution="Redistribute assignments or assign an eligible backup.",
                )

            # Pairwise shift compatibility
            for i in range(len(assigned_bp_docs)):
                for j in range(i + 1, len(assigned_bp_docs)):
                    incompatible, ctype = assignments_are_incompatible(
                        assigned_bp_docs[i], assigned_bp_docs[j]
                    )
                    if incompatible and ctype:
                        add_conflict(
                            ctype,  # type: ignore[arg-type]
                            "critical",
                            "hard",
                            f"inc_{emp_id}_{iso_d}_{assigned_bp_docs[i]['id']}_{assigned_bp_docs[j]['id']}",
                            title="Incompatible concurrent assignments",
                            description=(
                                f"{_emp_label(inp, emp_id)} has incompatible assignments "
                                f"({assigned_bp_docs[i]['id']} and {assigned_bp_docs[j]['id']}) on {iso_d}."
                            ),
                            iso_date=iso_d,
                            emp_ids=[emp_id],
                            bp_ids=[assigned_bp_docs[i]["id"], assigned_bp_docs[j]["id"]],
                            resolution="Resolve overlapping fixed shifts or exclusive assignment conflict.",
                        )

            # Soft preference warning for weekly off placement
            if rd.status == "O" and pref_days and date.fromisoformat(iso_d).weekday() not in pref_days:
                add_conflict(
                    "PREFERENCE_VIOLATION",
                    "warning",
                    "soft",
                    f"pref_{emp_id}_{iso_d}",
                    title="Weekly off outside preferred weekday",
                    description=f"{_emp_label(inp, emp_id)}'s weekly off on {iso_d} falls outside their preferred off day(s).",
                    iso_date=iso_d,
                    emp_ids=[emp_id],
                    resolution="Adjust a movable weekly-off preference if coverage allows.",
                    blocking=False,
                )

        # Weekly rest check on complete Monday–Sunday weeks
        weekly_off_count = int(emp.get("weeklyOffCount", 1))
        if weekly_off_count > 0:
            for wk in inp.weeks:
                free_days = [d for d in wk if (emp_id, d) not in inp.fixed_day_status]
                if not free_days:
                    continue  # Exempt: full week mandatory unavailability
                actual_offs = sum(
                    1
                    for d in free_days
                    if (rd := day_map.get((emp_id, d))) is not None and rd.status == "O"
                )
                if actual_offs != weekly_off_count:
                    add_conflict(
                        "WEEKLY_REST_VIOLATION",
                        "critical",
                        "hard",
                        f"rest_{emp_id}_{wk[0]}",
                        title="Weekly rest requirement violated",
                        description=(
                            f"{_emp_label(inp, emp_id)} has {actual_offs} weekly off(s) during "
                            f"{wk[0]}..{wk[-1]}, expected {weekly_off_count}."
                        ),
                        iso_date=wk[0],
                        emp_ids=[emp_id],
                        expected=weekly_off_count,
                        actual=actual_offs,
                        resolution="Ensure required weekly rest within each complete Mon–Sun week.",
                    )

    # 2. Coverage recomputation & shortfall conflicts
    coverage = recompute_coverage(roster_id, revision, inp, days)
    for cov in coverage:
        if not cov.operating or cov.requiredStaff <= 0 or cov.shortfall == 0:
            continue
        b_name = _brand_label(inp, cov.brandId)
        p_name = _proc_label(inp, cov.processId)
        is_zero = cov.actualStaff == 0
        ctype: ConflictType = "ZERO_COVERAGE" if is_zero else "INSUFFICIENT_STAFFING"
        add_conflict(
            ctype,
            "critical",
            "hard",
            f"cov_{cov.date}_{cov.brandProcessId}",
            title=(
                f"Zero coverage: {b_name} {p_name}"
                if is_zero
                else f"Insufficient staffing: {b_name} {p_name}"
            ),
            description=(
                f"{b_name} {p_name} requires {cov.requiredStaff} employee(s) on {cov.date}, "
                f"but only {cov.actualStaff} eligible employee(s) are assigned (shortfall: {cov.shortfall})."
            ),
            iso_date=cov.date,
            emp_ids=cov.assignedEmployeeIds,
            brand_ids=[cov.brandId],
            bp_ids=[cov.brandProcessId],
            expected=cov.requiredStaff,
            actual=cov.actualStaff,
            shortfall=cov.shortfall,
            resolution="Assign an eligible backup, add qualified resources, or review staffing requirements.",
            blocking=True,
        )

    # 3. Compute metrics from actual validated state
    metrics = compute_roster_metrics(inp, days, coverage, conflicts)
    blocking_count = metrics.blockingConflicts
    warning_count = metrics.warningConflicts

    return (
        ValidationResult(
            isValid=(blocking_count == 0),
            blockingConflictCount=blocking_count,
            warningCount=warning_count,
            conflicts=conflicts,
            metrics=metrics,
            validatedAt=now,
            validatedInputFingerprint=inp.fingerprint,
        ),
        coverage,
    )
