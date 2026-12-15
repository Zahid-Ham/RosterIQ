"""Domain-specific exceptions for the scheduling engine."""

from __future__ import annotations

from typing import Any


class SchedulingError(Exception):
    """Base error raised by the pure scheduling engine."""

    def __init__(self, code: str, message: str, details: dict[str, Any] | None = None) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.details = details or {}


class SchedulingConfigError(SchedulingError):
    """Raised when workspace inputs are malformed or contradictory before solving."""

    def __init__(self, message: str, details: dict[str, Any] | None = None) -> None:
        super().__init__("INVALID_CONFIGURATION", message, details)


class ContradictoryConstraintError(SchedulingError):
    """Raised when employee hard constraints cannot be satisfied even in diagnostic mode."""

    def __init__(self, message: str, details: dict[str, Any] | None = None) -> None:
        super().__init__("CONTRADICTORY_CONSTRAINTS", message, details)
