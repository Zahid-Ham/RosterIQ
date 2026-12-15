"""Domain Pydantic schemas for Phase 01 resource management."""

from __future__ import annotations

from typing import Any, Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.utils.time_utils import parse_iso_date, parse_time_minutes

T = TypeVar("T")

CalendarType = Literal[
    "all_days",
    "except_public_holidays",
    "sundays_and_holidays_off",
    "custom",
]
AssignmentMode = Literal["fixed", "flexible"]
AllocationType = Literal["primary", "backup"]
AbsenceType = Literal["leave", "comp_off", "unavailable"]
AbsenceStatus = Literal["pending", "approved", "rejected", "cancelled"]
EmploymentStatus = Literal["active", "inactive", "on_notice"]
ScenarioKey = Literal["feasible_baseline", "infeasible_shortage"]

# Canonical weekday ordering: 0 = Monday ... 6 = Sunday
VALID_WEEKDAYS = set(range(7))


class DomainBase(BaseModel):
    """Base schema allowing extra=ignore for forwards compatibility."""

    model_config = ConfigDict(extra="ignore", populate_by_name=True)


class PaginatedResponse(BaseModel, Generic[T]):
    """Standard paginated list envelope for resource endpoints."""

    items: list[T]
    total: int
    page: int
    pageSize: int


# ---------------------------------------------------------------------------
# Workspace
# ---------------------------------------------------------------------------
class WorkspaceResponse(DomainBase):
    id: str
    name: str
    ownerId: str
    timezone: str = "Asia/Kolkata"
    workspaceType: Literal["demo", "development", "standard"] = "development"
    scenario: str | None = None
    demo: bool = True
    createdAt: str
    updatedAt: str


# ---------------------------------------------------------------------------
# Pod
# ---------------------------------------------------------------------------
class PodCreate(DomainBase):
    name: str = Field(..., min_length=1, max_length=100)
    description: str = Field(default="", max_length=500)
    leadEmployeeId: str | None = None
    active: bool = True


class PodUpdate(DomainBase):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=500)
    leadEmployeeId: str | None = None
    active: bool | None = None


class PodResponse(DomainBase):
    id: str
    workspaceId: str
    name: str
    description: str = ""
    leadEmployeeId: str | None = None
    active: bool = True
    createdAt: str
    updatedAt: str


# ---------------------------------------------------------------------------
# Employee
# ---------------------------------------------------------------------------
class AvailabilityWindow(DomainBase):
    start: str
    end: str

    @model_validator(mode="after")
    def validate_window(self) -> "AvailabilityWindow":
        start_m = parse_time_minutes(self.start)
        end_m = parse_time_minutes(self.end)
        if end_m <= start_m:
            raise ValueError("Availability window end must be after start (no overnight shifts in MVP).")
        return self


class EmployeeCreate(DomainBase):
    employeeCode: str = Field(..., min_length=1, max_length=32)
    fullName: str = Field(..., min_length=1, max_length=120)
    email: str = Field(..., min_length=3, max_length=160)
    designation: str = Field(default="Operations Specialist", max_length=120)
    podId: str = Field(..., min_length=1)
    employmentStatus: EmploymentStatus = "active"
    skills: list[str] = Field(default_factory=list)
    dailyCapacityMinutes: int = Field(default=480, ge=60, le=960)
    preferredWeeklyOffDays: list[int] = Field(default_factory=lambda: [6])
    weeklyOffCount: int = Field(default=1, ge=0, le=3)
    availabilityWindows: list[AvailabilityWindow] = Field(default_factory=list)
    holidayCalendarId: str | None = None
    worksOnPublicHolidays: bool = False
    active: bool = True

    @field_validator("preferredWeeklyOffDays")
    @classmethod
    def validate_off_days(cls, value: list[int]) -> list[int]:
        deduped = sorted(set(value))
        for day in deduped:
            if day not in VALID_WEEKDAYS:
                raise ValueError("Weekday values must be integers between 0 (Mon) and 6 (Sun).")
        return deduped

    @field_validator("email")
    @classmethod
    def validate_email_simple(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("A valid email address is required.")
        return cleaned


class EmployeeUpdate(DomainBase):
    employeeCode: str | None = Field(default=None, min_length=1, max_length=32)
    fullName: str | None = Field(default=None, min_length=1, max_length=120)
    email: str | None = Field(default=None, min_length=3, max_length=160)
    designation: str | None = Field(default=None, max_length=120)
    podId: str | None = None
    employmentStatus: EmploymentStatus | None = None
    skills: list[str] | None = None
    dailyCapacityMinutes: int | None = Field(default=None, ge=60, le=960)
    preferredWeeklyOffDays: list[int] | None = None
    weeklyOffCount: int | None = Field(default=None, ge=0, le=3)
    availabilityWindows: list[AvailabilityWindow] | None = None
    holidayCalendarId: str | None = None
    worksOnPublicHolidays: bool | None = None
    active: bool | None = None

    @field_validator("preferredWeeklyOffDays")
    @classmethod
    def validate_off_days(cls, value: list[int] | None) -> list[int] | None:
        if value is None:
            return None
        deduped = sorted(set(value))
        for day in deduped:
            if day not in VALID_WEEKDAYS:
                raise ValueError("Weekday values must be integers between 0 (Mon) and 6 (Sun).")
        return deduped

    @field_validator("email")
    @classmethod
    def validate_email_simple(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("A valid email address is required.")
        return cleaned


class EmployeeResponse(DomainBase):
    id: str
    workspaceId: str
    employeeCode: str
    fullName: str
    email: str
    designation: str = ""
    podId: str
    employmentStatus: EmploymentStatus = "active"
    skills: list[str] = Field(default_factory=list)
    dailyCapacityMinutes: int = 480
    preferredWeeklyOffDays: list[int] = Field(default_factory=list)
    weeklyOffCount: int = 1
    availabilityWindows: list[AvailabilityWindow] = Field(default_factory=list)
    holidayCalendarId: str | None = None
    worksOnPublicHolidays: bool = False
    active: bool = True
    createdAt: str
    updatedAt: str


# ---------------------------------------------------------------------------
# Brand
# ---------------------------------------------------------------------------
class BrandCreate(DomainBase):
    name: str = Field(..., min_length=1, max_length=120)
    brandCode: str = Field(..., min_length=1, max_length=32)
    industry: str = Field(default="D2C Retail", max_length=100)
    podId: str = Field(..., min_length=1)
    defaultCalendarId: str = Field(..., min_length=1)
    description: str = Field(default="", max_length=500)
    active: bool = True


class BrandUpdate(DomainBase):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    brandCode: str | None = Field(default=None, min_length=1, max_length=32)
    industry: str | None = Field(default=None, max_length=100)
    podId: str | None = None
    defaultCalendarId: str | None = None
    description: str | None = Field(default=None, max_length=500)
    active: bool | None = None


class BrandResponse(DomainBase):
    id: str
    workspaceId: str
    name: str
    brandCode: str
    industry: str = ""
    podId: str
    defaultCalendarId: str
    description: str = ""
    active: bool = True
    createdAt: str
    updatedAt: str


# ---------------------------------------------------------------------------
# Process
# ---------------------------------------------------------------------------
class ProcessCreate(DomainBase):
    name: str = Field(..., min_length=1, max_length=100)
    code: str = Field(..., min_length=1, max_length=24)
    description: str = Field(default="", max_length=500)
    active: bool = True


class ProcessUpdate(DomainBase):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    code: str | None = Field(default=None, min_length=1, max_length=24)
    description: str | None = Field(default=None, max_length=500)
    active: bool | None = None


class ProcessResponse(DomainBase):
    id: str
    workspaceId: str
    name: str
    code: str
    description: str = ""
    active: bool = True
    createdAt: str
    updatedAt: str


# ---------------------------------------------------------------------------
# OperatingCalendar & PublicHoliday
# ---------------------------------------------------------------------------
def _validate_date_overrides_map(value: dict[str, bool]) -> dict[str, bool]:
    for iso_date in value.keys():
        parse_iso_date(iso_date)
    return value


def _validate_staff_date_overrides_map(value: dict[str, int]) -> dict[str, int]:
    for iso_date, staff in value.items():
        parse_iso_date(iso_date)
        if staff < 0:
            raise ValueError(f"Minimum staffing for {iso_date} cannot be negative.")
    return value


def _validate_weekday_staff_map(value: dict[str, int]) -> dict[str, int]:
    for key, staff in value.items():
        if key not in {str(d) for d in VALID_WEEKDAYS}:
            raise ValueError(f"Weekday override key must be '0'..'6', got {key!r}.")
        if staff < 0:
            raise ValueError(f"Minimum staffing for weekday {key} cannot be negative.")
    return value


def preset_defaults(
    calendar_type: CalendarType,
    working_weekdays: list[int] | None,
    operates_on_public_holidays: bool | None,
) -> tuple[list[int], bool]:
    if calendar_type == "all_days":
        return [0, 1, 2, 3, 4, 5, 6], True
    if calendar_type == "except_public_holidays":
        return [0, 1, 2, 3, 4, 5, 6], False
    if calendar_type == "sundays_and_holidays_off":
        return [0, 1, 2, 3, 4, 5], False
    weekdays = sorted(set(working_weekdays if working_weekdays is not None else [0, 1, 2, 3, 4]))
    for d in weekdays:
        if d not in VALID_WEEKDAYS:
            raise ValueError("workingWeekdays entries must be 0 (Mon) through 6 (Sun).")
    return weekdays, bool(operates_on_public_holidays) if operates_on_public_holidays is not None else False


class OperatingCalendarCreate(DomainBase):
    name: str = Field(..., min_length=1, max_length=120)
    calendarType: CalendarType = "except_public_holidays"
    workingWeekdays: list[int] | None = None
    operatesOnPublicHolidays: bool | None = None
    dateOverrides: dict[str, bool] = Field(default_factory=dict)
    active: bool = True

    @field_validator("dateOverrides")
    @classmethod
    def check_date_overrides(cls, value: dict[str, bool]) -> dict[str, bool]:
        return _validate_date_overrides_map(value)

    @model_validator(mode="after")
    def apply_preset_defaults(self) -> "OperatingCalendarCreate":
        weekdays, works_holidays = preset_defaults(
            self.calendarType, self.workingWeekdays, self.operatesOnPublicHolidays
        )
        self.workingWeekdays = weekdays
        self.operatesOnPublicHolidays = works_holidays
        return self


class OperatingCalendarUpdate(DomainBase):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    calendarType: CalendarType | None = None
    workingWeekdays: list[int] | None = None
    operatesOnPublicHolidays: bool | None = None
    dateOverrides: dict[str, bool] | None = None
    active: bool | None = None

    @field_validator("dateOverrides")
    @classmethod
    def check_date_overrides(cls, value: dict[str, bool] | None) -> dict[str, bool] | None:
        if value is None:
            return None
        return _validate_date_overrides_map(value)

    @field_validator("workingWeekdays")
    @classmethod
    def check_weekdays(cls, value: list[int] | None) -> list[int] | None:
        if value is None:
            return None
        deduped = sorted(set(value))
        for d in deduped:
            if d not in VALID_WEEKDAYS:
                raise ValueError("workingWeekdays entries must be 0 (Mon) through 6 (Sun).")
        return deduped


class OperatingCalendarResponse(DomainBase):
    id: str
    workspaceId: str
    name: str
    calendarType: CalendarType
    workingWeekdays: list[int]
    operatesOnPublicHolidays: bool
    dateOverrides: dict[str, bool] = Field(default_factory=dict)
    active: bool = True
    createdAt: str
    updatedAt: str


class PublicHolidayCreate(DomainBase):
    calendarId: str | None = None
    name: str = Field(..., min_length=1, max_length=120)
    date: str
    description: str = Field(default="", max_length=300)

    @field_validator("date")
    @classmethod
    def check_date(cls, value: str) -> str:
        parse_iso_date(value)
        return value


class PublicHolidayUpdate(DomainBase):
    calendarId: str | None = None
    name: str | None = Field(default=None, min_length=1, max_length=120)
    date: str | None = None
    description: str | None = Field(default=None, max_length=300)

    @field_validator("date")
    @classmethod
    def check_date(cls, value: str | None) -> str | None:
        if value is None:
            return None
        parse_iso_date(value)
        return value


class PublicHolidayResponse(DomainBase):
    id: str
    workspaceId: str
    calendarId: str | None = None
    name: str
    date: str
    description: str = ""
    createdAt: str
    updatedAt: str


# ---------------------------------------------------------------------------
# BrandProcess (primary unit of daily coverage)
# ---------------------------------------------------------------------------
class BrandProcessCreate(DomainBase):
    brandId: str = Field(..., min_length=1)
    processId: str = Field(..., min_length=1)
    calendarOverrideId: str | None = None
    minimumStaff: int = Field(default=1, ge=0, le=50)
    weekdayStaffOverrides: dict[str, int] = Field(default_factory=dict)
    dateStaffOverrides: dict[str, int] = Field(default_factory=dict)
    effortMinutes: int = Field(default=240, ge=15, le=960)
    assignmentMode: AssignmentMode = "flexible"
    shiftStart: str | None = None
    shiftEnd: str | None = None
    exclusiveAssignment: bool = False
    requiredSkills: list[str] = Field(default_factory=list)
    priority: int = Field(default=1, ge=1, le=5)
    active: bool = True

    @field_validator("weekdayStaffOverrides")
    @classmethod
    def check_weekday_staff(cls, value: dict[str, int]) -> dict[str, int]:
        return _validate_weekday_staff_map(value)

    @field_validator("dateStaffOverrides")
    @classmethod
    def check_date_staff(cls, value: dict[str, int]) -> dict[str, int]:
        return _validate_staff_date_overrides_map(value)

    @model_validator(mode="after")
    def validate_shift_window(self) -> "BrandProcessCreate":
        if self.assignmentMode == "fixed":
            if not self.shiftStart or not self.shiftEnd:
                raise ValueError("Fixed assignmentMode requires both shiftStart and shiftEnd.")
            start_m = parse_time_minutes(self.shiftStart)
            end_m = parse_time_minutes(self.shiftEnd)
            if end_m <= start_m:
                raise ValueError("shiftEnd must be after shiftStart (no overnight shifts in MVP).")
        elif self.shiftStart or self.shiftEnd:
            if bool(self.shiftStart) != bool(self.shiftEnd):
                raise ValueError("Provide both shiftStart and shiftEnd or leave both empty.")
            start_m = parse_time_minutes(self.shiftStart)
            end_m = parse_time_minutes(self.shiftEnd)
            if end_m <= start_m:
                raise ValueError("shiftEnd must be after shiftStart (no overnight shifts in MVP).")
        return self


class BrandProcessUpdate(DomainBase):
    calendarOverrideId: str | None = None
    minimumStaff: int | None = Field(default=None, ge=0, le=50)
    weekdayStaffOverrides: dict[str, int] | None = None
    dateStaffOverrides: dict[str, int] | None = None
    effortMinutes: int | None = Field(default=None, ge=15, le=960)
    assignmentMode: AssignmentMode | None = None
    shiftStart: str | None = None
    shiftEnd: str | None = None
    exclusiveAssignment: bool | None = None
    requiredSkills: list[str] | None = None
    priority: int | None = Field(default=None, ge=1, le=5)
    active: bool | None = None

    @field_validator("weekdayStaffOverrides")
    @classmethod
    def check_weekday_staff(cls, value: dict[str, int] | None) -> dict[str, int] | None:
        return None if value is None else _validate_weekday_staff_map(value)

    @field_validator("dateStaffOverrides")
    @classmethod
    def check_date_staff(cls, value: dict[str, int] | None) -> dict[str, int] | None:
        return None if value is None else _validate_staff_date_overrides_map(value)


class BrandProcessResponse(DomainBase):
    id: str
    workspaceId: str
    brandId: str
    processId: str
    calendarOverrideId: str | None = None
    minimumStaff: int = 1
    weekdayStaffOverrides: dict[str, int] = Field(default_factory=dict)
    dateStaffOverrides: dict[str, int] = Field(default_factory=dict)
    effortMinutes: int = 240
    assignmentMode: AssignmentMode = "flexible"
    shiftStart: str | None = None
    shiftEnd: str | None = None
    exclusiveAssignment: bool = False
    requiredSkills: list[str] = Field(default_factory=list)
    priority: int = 1
    active: bool = True
    createdAt: str
    updatedAt: str


# ---------------------------------------------------------------------------
# Allocation (employee N:M brandProcess)
# ---------------------------------------------------------------------------
class AllocationCreate(DomainBase):
    employeeId: str = Field(..., min_length=1)
    brandProcessId: str = Field(..., min_length=1)
    allocationType: AllocationType = "primary"
    effectiveFrom: str
    effectiveTo: str | None = None
    active: bool = True

    @model_validator(mode="after")
    def validate_dates(self) -> "AllocationCreate":
        start = parse_iso_date(self.effectiveFrom)
        if self.effectiveTo is not None:
            end = parse_iso_date(self.effectiveTo)
            if end < start:
                raise ValueError("effectiveTo must be on or after effectiveFrom.")
        return self


class AllocationUpdate(DomainBase):
    allocationType: AllocationType | None = None
    effectiveFrom: str | None = None
    effectiveTo: str | None = None
    active: bool | None = None

    @field_validator("effectiveFrom", "effectiveTo")
    @classmethod
    def check_date(cls, value: str | None) -> str | None:
        if value is None:
            return None
        parse_iso_date(value)
        return value


class AllocationResponse(DomainBase):
    id: str
    workspaceId: str
    employeeId: str
    brandProcessId: str
    allocationType: AllocationType
    effectiveFrom: str
    effectiveTo: str | None = None
    active: bool = True
    createdAt: str
    updatedAt: str


# ---------------------------------------------------------------------------
# Absence
# ---------------------------------------------------------------------------
class AbsenceCreate(DomainBase):
    employeeId: str = Field(..., min_length=1)
    absenceType: AbsenceType
    startDate: str
    endDate: str
    status: AbsenceStatus = "pending"
    reason: str = Field(default="", max_length=400)
    approvedBy: str | None = None

    @model_validator(mode="after")
    def validate_dates(self) -> "AbsenceCreate":
        start = parse_iso_date(self.startDate)
        end = parse_iso_date(self.endDate)
        if end < start:
            raise ValueError("endDate must be on or after startDate.")
        return self


class AbsenceUpdate(DomainBase):
    absenceType: AbsenceType | None = None
    startDate: str | None = None
    endDate: str | None = None
    status: AbsenceStatus | None = None
    reason: str | None = Field(default=None, max_length=400)
    approvedBy: str | None = None

    @field_validator("startDate", "endDate")
    @classmethod
    def check_date(cls, value: str | None) -> str | None:
        if value is None:
            return None
        parse_iso_date(value)
        return value


class AbsenceResponse(DomainBase):
    id: str
    workspaceId: str
    employeeId: str
    absenceType: AbsenceType
    startDate: str
    endDate: str
    status: AbsenceStatus
    reason: str = ""
    approvedBy: str | None = None
    createdAt: str
    updatedAt: str


# ---------------------------------------------------------------------------
# AuditEvent
# ---------------------------------------------------------------------------
class AuditEventResponse(DomainBase):
    id: str
    workspaceId: str
    actorId: str
    entityType: str
    entityId: str
    action: str
    changedFields: dict[str, Any] = Field(default_factory=dict)
    timestamp: str


# ---------------------------------------------------------------------------
# Demo / Dataset Summary
# ---------------------------------------------------------------------------
class DemoScenarioInfo(BaseModel):
    key: ScenarioKey
    name: str
    description: str


class DemoInitializeRequest(BaseModel):
    scenario: ScenarioKey = "feasible_baseline"
    forceReset: bool = False


class DemoResetRequest(BaseModel):
    scenario: ScenarioKey = "feasible_baseline"


class DatasetSummaryResponse(BaseModel):
    workspaceId: str
    scenario: str | None = None
    employeeCount: int
    activeEmployeeCount: int
    brandCount: int
    activeBrandCount: int
    podCount: int
    employeesPerPod: dict[str, int]
    processCount: int
    brandProcessCount: int
    allocationCount: int
    primaryAllocationCount: int
    backupAllocationCount: int
    primaryStaffingDistribution: dict[str, int]
    singleResourceBrandCount: int
    singleResourceBrandRatio: float
    calendarCount: int
    calendarDistribution: dict[str, int]
    holidayCount: int
    absenceCount: int
    absencesByStatus: dict[str, int]
    absencesByType: dict[str, int]
