"""Tests for pure operating calendar and staffing requirement evaluation."""

from __future__ import annotations

import pytest

from app.services.calendar_eval import (
    evaluate_brand_process_date,
    is_employee_holiday_off,
)


def _fixtures():
    calendars = {
        "cal_365": {
            "id": "cal_365",
            "workingWeekdays": [0, 1, 2, 3, 4, 5, 6],
            "operatesOnPublicHolidays": True,
            "dateOverrides": {},
        },
        "cal_no_hol": {
            "id": "cal_no_hol",
            "workingWeekdays": [0, 1, 2, 3, 4, 5, 6],
            "operatesOnPublicHolidays": False,
            "dateOverrides": {},
        },
        "cal_sun_hol": {
            "id": "cal_sun_hol",
            "workingWeekdays": [0, 1, 2, 3, 4, 5],
            "operatesOnPublicHolidays": False,
            "dateOverrides": {"2026-12-27": True, "2026-12-26": False},
        },
        "cal_custom": {
            "id": "cal_custom",
            "workingWeekdays": [0, 2, 4],  # Mon, Wed, Fri
            "operatesOnPublicHolidays": False,
            "dateOverrides": {},
        },
    }
    holidays = [
        {"date": "2026-12-25", "name": "Christmas Day", "calendarId": None},
    ]
    return calendars, holidays


def test_365_process_operates_on_sunday_and_public_holiday() -> None:
    calendars, holidays = _fixtures()
    brand = {"id": "b1", "active": True, "defaultCalendarId": "cal_365"}
    bp = {"id": "bp1", "active": True, "minimumStaff": 1}

    # 2026-12-20 is Sunday
    sun = evaluate_brand_process_date("2026-12-20", bp, brand, calendars, holidays)
    assert sun.is_operating is True
    assert sun.required_staff == 1

    # 2026-12-25 is public holiday (Friday)
    hol = evaluate_brand_process_date("2026-12-25", bp, brand, calendars, holidays)
    assert hol.is_operating is True
    assert hol.is_public_holiday is True
    assert hol.required_staff == 1


def test_holiday_and_sunday_exclusions() -> None:
    calendars, holidays = _fixtures()
    brand_no_hol = {"id": "b1", "active": True, "defaultCalendarId": "cal_no_hol"}
    brand_sun_hol = {"id": "b2", "active": True, "defaultCalendarId": "cal_sun_hol"}
    bp = {"id": "bp1", "active": True, "minimumStaff": 2}

    assert evaluate_brand_process_date("2026-12-25", bp, brand_no_hol, calendars, holidays).is_operating is False
    assert evaluate_brand_process_date("2026-12-25", bp, brand_no_hol, calendars, holidays).required_staff == 0
    assert evaluate_brand_process_date("2026-12-20", bp, brand_no_hol, calendars, holidays).is_operating is True

    assert evaluate_brand_process_date("2026-12-20", bp, brand_sun_hol, calendars, holidays).is_operating is False
    assert evaluate_brand_process_date("2026-12-25", bp, brand_sun_hol, calendars, holidays).is_operating is False


def test_date_override_beats_holiday_and_weekday_rules() -> None:
    calendars, holidays = _fixtures()
    brand = {"id": "b1", "active": True, "defaultCalendarId": "cal_sun_hol"}
    bp = {"id": "bp1", "active": True, "minimumStaff": 1}

    # 2026-12-27 is Sunday, overridden to Open
    res_open = evaluate_brand_process_date("2026-12-27", bp, brand, calendars, holidays)
    assert res_open.is_operating is True
    assert res_open.applied_rule == "date_override"

    # 2026-12-26 is Saturday, overridden to Closed
    res_closed = evaluate_brand_process_date("2026-12-26", bp, brand, calendars, holidays)
    assert res_closed.is_operating is False
    assert res_closed.applied_rule == "date_override"


def test_process_calendar_override_and_custom_weekdays() -> None:
    calendars, holidays = _fixtures()
    brand = {"id": "b1", "active": True, "defaultCalendarId": "cal_365"}
    bp = {"id": "bp1", "active": True, "calendarOverrideId": "cal_custom", "minimumStaff": 1}

    # 2026-12-14 Monday (open), 2026-12-15 Tuesday (closed)
    assert evaluate_brand_process_date("2026-12-14", bp, brand, calendars, holidays).is_operating is True
    assert evaluate_brand_process_date("2026-12-15", bp, brand, calendars, holidays).is_operating is False


def test_minimum_staff_precedence_and_leap_year() -> None:
    calendars, holidays = _fixtures()
    brand = {"id": "b1", "active": True, "defaultCalendarId": "cal_365"}
    bp = {
        "id": "bp1",
        "active": True,
        "minimumStaff": 1,
        "weekdayStaffOverrides": {"3": 2},  # Thursday (leap day 2024-02-29)
        "dateStaffOverrides": {"2024-02-29": 3},
    }

    # Leap-year date 2024-02-29 (Thursday): date override (3) > weekday override (2) > default (1)
    leap = evaluate_brand_process_date("2024-02-29", bp, brand, calendars, holidays)
    assert leap.required_staff == 3
    assert leap.staffing_rule == "date_override"

    # Previous Thursday 2024-02-22: weekday override (2)
    thu = evaluate_brand_process_date("2024-02-22", bp, brand, calendars, holidays)
    assert thu.required_staff == 2
    assert thu.staffing_rule == "weekday_override"


def test_employee_holiday_entitlement_is_independent() -> None:
    _, holidays = _fixtures()
    emp_works = {"worksOnPublicHolidays": True, "holidayCalendarId": "cal_no_hol"}
    emp_off = {"worksOnPublicHolidays": False, "holidayCalendarId": "cal_no_hol"}

    assert is_employee_holiday_off("2026-12-25", emp_works, holidays) == (False, None)
    off, name = is_employee_holiday_off("2026-12-25", emp_off, holidays)
    assert off is True
    assert name == "Christmas Day"
