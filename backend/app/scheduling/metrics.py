"""Coverage and workforce metrics computed directly from persisted roster records."""

from __future__ import annotations

from datetime import date

from app.schemas.roster import Conflict, ProcessDayCoverage, RosterDay, RosterMetrics
from app.scheduling.input_builder import SchedulingInput


def compute_roster_metrics(
    inp: SchedulingInput,
    days: list[RosterDay],
    coverage: list[ProcessDayCoverage],
    conflicts: list[Conflict],
) -> RosterMetrics:
    """Compute exact, non-fabricated coverage and workforce metrics."""
    required_cov = [c for c in coverage if c.operating and c.requiredStaff > 0]
    total_req_days = len(required_cov)
    fully_covered = sum(1 for c in required_cov if c.coverageStatus == "covered")
    understaffed = sum(1 for c in required_cov if c.coverageStatus == "understaffed")
    uncovered = sum(1 for c in required_cov if c.coverageStatus == "uncovered")

    total_req_units = sum(c.requiredStaff for c in required_cov)
    total_fulfilled_units = sum(min(c.actualStaff, c.requiredStaff) for c in required_cov)
    total_shortfall = sum(c.shortfall for c in required_cov)

    coverage_pct = (
        round((total_fulfilled_units / total_req_units) * 100.0, 2)
        if total_req_units > 0
        else None
    )
    process_day_rate = (
        round((fully_covered / total_req_days) * 100.0, 2)
        if total_req_days > 0
        else None
    )

    status_counts = {"W": 0, "O": 0, "L": 0, "C": 0, "H": 0, "U": 0}
    primary_count = 0
    backup_count = 0
    utilizations: list[float] = []
    total_offs_checked = 0
    preferred_offs_met = 0

    for d in days:
        if d.status in status_counts:
            status_counts[d.status] += 1
        for a in d.assignments:
            if a.allocationType == "primary":
                primary_count += 1
            else:
                backup_count += 1
        if d.status == "W" and d.dailyCapacityMinutes > 0:
            utilizations.append((d.totalAssignedMinutes / d.dailyCapacityMinutes) * 100.0)
        if d.status == "O":
            emp = inp.employees_by_id.get(d.employeeId, {})
            pref_days = set(emp.get("preferredWeeklyOffDays") or [])
            if pref_days:
                total_offs_checked += 1
                if date.fromisoformat(d.date).weekday() in pref_days:
                    preferred_offs_met += 1

    avg_util = round(sum(utilizations) / len(utilizations), 2) if utilizations else 0.0
    max_util = round(max(utilizations), 2) if utilizations else 0.0
    pref_rate = (
        round((preferred_offs_met / total_offs_checked) * 100.0, 2)
        if total_offs_checked > 0
        else None
    )

    blocking_count = sum(1 for c in conflicts if c.blocking)
    warning_count = sum(1 for c in conflicts if not c.blocking)

    return RosterMetrics(
        totalEmployees=len(inp.employees),
        totalBrands=len(inp.brands),
        totalBrandProcesses=len(inp.brand_processes),
        totalRequiredProcessDays=total_req_days,
        fullyCoveredProcessDays=fully_covered,
        understaffedProcessDays=understaffed,
        uncoveredProcessDays=uncovered,
        processDayCoverageRate=process_day_rate,
        totalRequiredStaffingUnits=total_req_units,
        totalFulfilledStaffingUnits=total_fulfilled_units,
        totalStaffingShortfall=total_shortfall,
        coveragePercentage=coverage_pct,
        workingEmployeeDays=status_counts["W"],
        weeklyOffEmployeeDays=status_counts["O"],
        leaveEmployeeDays=status_counts["L"],
        compOffEmployeeDays=status_counts["C"],
        holidayEmployeeDays=status_counts["H"],
        unavailableEmployeeDays=status_counts["U"],
        primaryAssignments=primary_count,
        backupAssignments=backup_count,
        averageWorkloadUtilization=avg_util,
        maxWorkloadUtilization=max_util,
        preferenceSatisfactionRate=pref_rate,
        blockingConflicts=blocking_count,
        warningConflicts=warning_count,
    )
