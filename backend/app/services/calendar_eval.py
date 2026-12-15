"""Pure Python operating calendar and staffing requirement evaluation.

Precedence rules (from context.md):
  Operating calendar: date override > holiday rule > weekday rule
  Minimum staffing:   date override > weekday override > default staffing

Employee holiday entitlement is evaluated independently of brand/process calendars.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.utils.time_utils import parse_iso_date


@dataclass(frozen=True)
class BrandProcessDayDemand:
    date: str
    brand_process_id: str
    calendar_id: str
    is_operating: bool
    required_staff: int
    reason: str
    is_public_holiday: bool
    applied_rule: str  # 'date_override' | 'holiday_rule' | 'weekday_rule'
    staffing_rule: str  # 'date_override' | 'weekday_override' | 'default' | 'closed'


def resolve_effective_calendar(
    brand_process: dict[str, Any],
    brand: dict[str, Any],
    calendars_by_id: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Return the effective operating calendar (process override > brand default)."""
    cal_id = brand_process.get("calendarOverrideId") or brand.get("defaultCalendarId")
    calendar = calendars_by_id.get(str(cal_id))
    if not calendar:
        raise ValueError(
            f"Calendar {cal_id!r} not found for brand process {brand_process.get('id')!r}."
        )
    return calendar


def is_public_holiday_on_date(
    iso_date: str,
    calendar_id: str | None,
    holidays: list[dict[str, Any]],
) -> tuple[bool, str | None]:
    """Return whether iso_date is a public holiday scoped to calendar_id (or global)."""
    for holiday in holidays:
        if holiday.get("date") != iso_date:
            continue
        scope = holiday.get("calendarId")
        if scope is None or scope == "" or scope == calendar_id:
            return True, holiday.get("name")
    return False, None


def evaluate_calendar_operating(
    iso_date: str,
    calendar: dict[str, Any],
    holidays: list[dict[str, Any]],
) -> tuple[bool, str, bool, str]:
    """Evaluate if a calendar operates on iso_date.

    Returns (is_operating, reason, is_public_holiday, applied_rule).
    """
    parsed = parse_iso_date(iso_date)
    weekday = parsed.weekday()  # 0 = Mon .. 6 = Sun
    cal_id = calendar.get("id")
    is_holiday, holiday_name = is_public_holiday_on_date(iso_date, cal_id, holidays)

    # 1. Explicit date override has highest precedence
    date_overrides = calendar.get("dateOverrides") or {}
    if iso_date in date_overrides:
        is_open = bool(date_overrides[iso_date])
        reason = (
            f"Explicit date override: {'operating' if is_open else 'closed'}."
        )
        return is_open, reason, is_holiday, "date_override"

    # 2. Holiday rule
    if is_holiday and not calendar.get("operatesOnPublicHolidays", False):
        return (
            False,
            f"Closed for public holiday: {holiday_name or iso_date}.",
            True,
            "holiday_rule",
        )

    # 3. Weekday rule
    working_weekdays = set(calendar.get("workingWeekdays") or [])
    if weekday in working_weekdays:
        if is_holiday:
            return (
                True,
                f"Operating on public holiday ({holiday_name or iso_date}) per calendar rule.",
                True,
                "holiday_rule",
            )
        return True, "Regular operating weekday.", False, "weekday_rule"

    return False, "Non-operating weekday per calendar rule.", is_holiday, "weekday_rule"


def evaluate_minimum_staff(
    iso_date: str,
    brand_process: dict[str, Any],
    is_operating: bool,
) -> tuple[int, str]:
    """Compute required minimum staffing with precedence:
    date override > weekday override > default staffing.
    Closed processes always have 0 demand.
    """
    if not is_operating:
        return 0, "closed"

    date_overrides = brand_process.get("dateStaffOverrides") or {}
    if iso_date in date_overrides:
        return max(0, int(date_overrides[iso_date])), "date_override"

    weekday_key = str(parse_iso_date(iso_date).weekday())
    weekday_overrides = brand_process.get("weekdayStaffOverrides") or {}
    if weekday_key in weekday_overrides:
        return max(0, int(weekday_overrides[weekday_key])), "weekday_override"

    return max(0, int(brand_process.get("minimumStaff", 1))), "default"


def evaluate_brand_process_date(
    iso_date: str,
    brand_process: dict[str, Any],
    brand: dict[str, Any],
    calendars_by_id: dict[str, dict[str, Any]],
    holidays: list[dict[str, Any]],
) -> BrandProcessDayDemand:
    """Evaluate complete operating status and required staffing for a brand process on a date."""
    if not brand_process.get("active", True) or not brand.get("active", True):
        cal_id = brand_process.get("calendarOverrideId") or brand.get("defaultCalendarId") or ""
        return BrandProcessDayDemand(
            date=iso_date,
            brand_process_id=str(brand_process.get("id", "")),
            calendar_id=str(cal_id),
            is_operating=False,
            required_staff=0,
            reason="Inactive brand or brand process.",
            is_public_holiday=False,
            applied_rule="weekday_rule",
            staffing_rule="closed",
        )

    calendar = resolve_effective_calendar(brand_process, brand, calendars_by_id)
    is_open, reason, is_holiday, applied_rule = evaluate_calendar_operating(
        iso_date, calendar, holidays
    )
    required_staff, staffing_rule = evaluate_minimum_staff(
        iso_date, brand_process, is_open
    )
    if is_open and required_staff == 0:
        reason = "Operating day with minimum staffing explicitly set to 0."

    return BrandProcessDayDemand(
        date=iso_date,
        brand_process_id=str(brand_process.get("id", "")),
        calendar_id=str(calendar.get("id", "")),
        is_operating=is_open,
        required_staff=required_staff,
        reason=reason,
        is_public_holiday=is_holiday,
        applied_rule=applied_rule,
        staffing_rule=staffing_rule,
    )


def is_employee_holiday_off(
    iso_date: str,
    employee: dict[str, Any],
    holidays: list[dict[str, Any]],
) -> tuple[bool, str | None]:
    """Evaluate employee holiday entitlement independently of client operating calendars."""
    if employee.get("worksOnPublicHolidays", False):
        return False, None
    holiday_cal_id = employee.get("holidayCalendarId")
    return is_public_holiday_on_date(iso_date, holiday_cal_id, holidays)
