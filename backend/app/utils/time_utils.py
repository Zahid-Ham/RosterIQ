"""Pure date, time, and identifier utility helpers."""

from __future__ import annotations

import re
from datetime import date, datetime, timezone
from uuid import uuid4

ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_HHMM_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format with timezone."""
    return datetime.now(timezone.utc).isoformat()


def generate_id(prefix: str) -> str:
    """Generate a stable prefixed identifier."""
    return f"{prefix}_{uuid4().hex[:12]}"


def parse_iso_date(value: str) -> date:
    """Parse strict YYYY-MM-DD date string."""
    if not isinstance(value, str) or not ISO_DATE_RE.match(value):
        raise ValueError(f"Date must use YYYY-MM-DD format, got {value!r}.")
    return date.fromisoformat(value)


def parse_time_minutes(value: str) -> int:
    """Convert HH:MM (24-hour) to integer minutes since midnight."""
    if not isinstance(value, str) or not TIME_HHMM_RE.match(value):
        raise ValueError(f"Time must use HH:MM 24-hour format, got {value!r}.")
    hours, minutes = value.split(":")
    return int(hours) * 60 + int(minutes)
