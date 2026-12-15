"""Pure eligibility, skill, effective-date, and shift-compatibility helpers."""

from __future__ import annotations

from typing import Any

from app.utils.time_utils import parse_time_minutes


def is_allocation_effective(allocation: dict[str, Any], iso_date: str) -> bool:
    """Check whether an active allocation is effective on iso_date."""
    if not allocation.get("active", True):
        return False
    start = allocation.get("effectiveFrom", "")
    end = allocation.get("effectiveTo")
    if iso_date < start:
        return False
    if end is not None and end != "" and iso_date > end:
        return False
    return True


def employee_satisfies_skills(employee: dict[str, Any], brand_process: dict[str, Any]) -> bool:
    """Return True if employee holds every required skill for brand_process."""
    required = {s.strip().upper() for s in (brand_process.get("requiredSkills") or []) if s}
    if not required:
        return True
    owned = {s.strip().upper() for s in (employee.get("skills") or []) if s}
    return required.issubset(owned)


def get_preferred_allocation(
    emp_id: str,
    bp_id: str,
    iso_date: str,
    allocations: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """Return the effective allocation for (emp_id, bp_id) on iso_date, preferring primary."""
    primary: dict[str, Any] | None = None
    backup: dict[str, Any] | None = None
    for alc in allocations:
        if alc.get("employeeId") != emp_id or alc.get("brandProcessId") != bp_id:
            continue
        if not is_allocation_effective(alc, iso_date):
            continue
        if alc.get("allocationType") == "primary":
            primary = alc
        else:
            backup = alc
    return primary or backup


def fixed_shifts_overlap(bp_a: dict[str, Any], bp_b: dict[str, Any]) -> bool:
    """Return True if two fixed-mode brand processes have overlapping [start, end) windows."""
    if bp_a.get("assignmentMode") != "fixed" or bp_b.get("assignmentMode") != "fixed":
        return False
    if not (bp_a.get("shiftStart") and bp_a.get("shiftEnd") and bp_b.get("shiftStart") and bp_b.get("shiftEnd")):
        return False
    a_start = parse_time_minutes(bp_a["shiftStart"])
    a_end = parse_time_minutes(bp_a["shiftEnd"])
    b_start = parse_time_minutes(bp_b["shiftStart"])
    b_end = parse_time_minutes(bp_b["shiftEnd"])
    return a_start < b_end and b_start < a_end


def assignments_are_incompatible(bp_a: dict[str, Any], bp_b: dict[str, Any]) -> tuple[bool, str | None]:
    """Check if two distinct brand processes cannot be simultaneously assigned to one employee."""
    if bp_a.get("id") == bp_b.get("id"):
        return False, None
    if bp_a.get("exclusiveAssignment") or bp_b.get("exclusiveAssignment"):
        return True, "INCOMPATIBLE_ASSIGNMENTS"
    if fixed_shifts_overlap(bp_a, bp_b):
        return True, "OVERLAPPING_FIXED_SHIFTS"
    return False, None


def mixed_windows_remaining_minutes(
    employee: dict[str, Any],
    fixed_bps: list[dict[str, Any]],
) -> int:
    """Compute available working-window minutes remaining after fixed blocks.

    Uses the employee's configured availabilityWindows (defaults to 09:00–18:00 = 540 min
    when unconfigured). Ensures flexible tasks fit into remaining working time alongside
    fixed time blocks.
    """
    windows = employee.get("availabilityWindows") or [{"start": "09:00", "end": "18:00"}]
    total_window_minutes = sum(
        parse_time_minutes(w["end"]) - parse_time_minutes(w["start"]) for w in windows
    )
    fixed_used = sum(int(bp.get("effortMinutes", 0)) for bp in fixed_bps)
    return min(int(employee.get("dailyCapacityMinutes", 480)), total_window_minutes) - fixed_used
