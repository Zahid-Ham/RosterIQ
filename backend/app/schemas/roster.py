"""Pydantic v2 schemas for rosters, days, assignments, coverage, conflicts, and metrics."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

LifecycleStatus = Literal["draft", "published", "archived"]
SolverStatus = Literal[
    "optimal",
    "feasible",
    "infeasible",
    "unknown",
    "model_invalid",
    "partial",
    "failed",
]
ValidationStatus = Literal["valid", "invalid", "stale", "not_validated"]
DayStatus = Literal["W", "O", "L", "C", "H", "U"]
CoverageStatus = Literal["covered", "understaffed", "uncovered", "closed"]
ConflictSeverity = Literal["critical", "high", "warning", "info"]
ConflictType = Literal[
    "ZERO_COVERAGE",
    "INSUFFICIENT_STAFFING",
    "EMPLOYEE_OVER_CAPACITY",
    "INCOMPATIBLE_ASSIGNMENTS",
    "OVERLAPPING_FIXED_SHIFTS",
    "INVALID_ALLOCATION",
    "MISSING_REQUIRED_SKILL",
    "ASSIGNMENT_ON_CLOSED_DAY",
    "ASSIGNMENT_DURING_APPROVED_LEAVE",
    "ASSIGNMENT_DURING_COMP_OFF",
    "ASSIGNMENT_DURING_UNAVAILABILITY",
    "EMPLOYEE_HOLIDAY_VIOLATION",
    "WEEKLY_REST_VIOLATION",
    "LOCKED_DECISION_CONFLICT",
    "MULTI_BRAND_IMPACT",
    "PREFERENCE_VIOLATION",
    "STALE_CONFIGURATION",
    "INVALID_CONFIGURATION",
    "MISSING_EMPLOYEE_DATE",
    "DUPLICATE_ASSIGNMENT",
]


class RosterBase(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)


class DailyAssignment(RosterBase):
    employeeId: str
    brandId: str
    processId: str
    brandProcessId: str
    allocationId: str
    allocationType: Literal["primary", "backup"]
    effortMinutes: int
    assignmentMode: Literal["fixed", "flexible"]
    shiftStart: str | None = None
    shiftEnd: str | None = None
    source: str = "solver"


class RosterDay(RosterBase):
    id: str
    rosterId: str
    revision: int = 1
    employeeId: str
    date: str
    status: DayStatus
    assignments: list[DailyAssignment] = Field(default_factory=list)
    totalAssignedMinutes: int = 0
    dailyCapacityMinutes: int = 480
    remainingCapacityMinutes: int = 480
    locked: bool = False
    source: str = "solver"
    notes: str = ""


class ProcessDayCoverage(RosterBase):
    id: str
    rosterId: str
    revision: int = 1
    date: str
    brandId: str
    processId: str
    brandProcessId: str
    operating: bool
    requiredStaff: int
    actualStaff: int
    assignedEmployeeIds: list[str] = Field(default_factory=list)
    shortfall: int = 0
    coverageStatus: CoverageStatus


class Conflict(RosterBase):
    id: str
    rosterId: str
    revision: int = 1
    conflictType: ConflictType
    severity: ConflictSeverity
    constraintType: Literal["hard", "soft", "configuration", "staleness"]
    date: str | None = None
    endDate: str | None = None
    employeeIds: list[str] = Field(default_factory=list)
    brandIds: list[str] = Field(default_factory=list)
    brandProcessIds: list[str] = Field(default_factory=list)
    title: str
    description: str
    expected: Any = None
    actual: Any = None
    shortfall: int = 0
    possibleResolution: str = ""
    blocking: bool = True
    status: Literal["open", "resolved", "acknowledged"] = "open"
    createdAt: str


class RosterMetrics(RosterBase):
    totalEmployees: int = 0
    totalBrands: int = 0
    totalBrandProcesses: int = 0
    totalRequiredProcessDays: int = 0
    fullyCoveredProcessDays: int = 0
    understaffedProcessDays: int = 0
    uncoveredProcessDays: int = 0
    processDayCoverageRate: float | None = None
    totalRequiredStaffingUnits: int = 0
    totalFulfilledStaffingUnits: int = 0
    totalStaffingShortfall: int = 0
    coveragePercentage: float | None = None
    workingEmployeeDays: int = 0
    weeklyOffEmployeeDays: int = 0
    leaveEmployeeDays: int = 0
    compOffEmployeeDays: int = 0
    holidayEmployeeDays: int = 0
    unavailableEmployeeDays: int = 0
    primaryAssignments: int = 0
    backupAssignments: int = 0
    averageWorkloadUtilization: float = 0.0
    maxWorkloadUtilization: float = 0.0
    preferenceSatisfactionRate: float | None = None
    blockingConflicts: int = 0
    warningConflicts: int = 0


class SolverMetadata(RosterBase):
    strictStatus: str = "not_run"
    diagnosticUsed: bool = False
    diagnosticStatus: str | None = None
    timeoutSeconds: float = 10.0
    numWorkers: int = 1
    randomSeed: int = 42
    inputPrepMs: float = 0.0
    solveMs: float = 0.0
    validationMs: float = 0.0
    persistenceMs: float = 0.0
    totalMs: float = 0.0
    numVariables: int = 0
    numConstraints: int = 0
    eligibleCombinations: int = 0
    objectiveValue: float | None = None
    bestBound: float | None = None
    boundaryWeekWarnings: list[str] = Field(default_factory=list)
    note: str = ""


class ValidationResult(RosterBase):
    isValid: bool
    blockingConflictCount: int
    warningCount: int
    conflicts: list[Conflict] = Field(default_factory=list)
    metrics: RosterMetrics
    validatedAt: str
    validatedInputFingerprint: str


class RosterMetadata(RosterBase):
    id: str
    workspaceId: str
    name: str
    month: int
    year: int
    timezone: str = "Asia/Kolkata"
    revision: int = 1
    lifecycleStatus: LifecycleStatus = "draft"
    solverStatus: SolverStatus = "failed"
    validationStatus: ValidationStatus = "not_validated"
    inputFingerprint: str
    isStale: bool = False
    solverMetadata: SolverMetadata
    metrics: RosterMetrics
    blockingConflictCount: int = 0
    warningConflictCount: int = 0
    generatedAt: str
    generatedBy: str
    publishedAt: str | None = None
    publishedBy: str | None = None
    createdAt: str
    updatedAt: str


class RosterGenerateRequest(RosterBase):
    month: int = Field(..., ge=1, le=12)
    year: int = Field(..., ge=2020, le=2035)
    name: str | None = Field(default=None, max_length=140)
    existingRosterId: str | None = None
    expectedRevision: int | None = None
    preserveLocks: bool = True
    timeoutSeconds: float = Field(default=10.0, ge=1.0, le=60.0)
    numWorkers: int = Field(default=1, ge=1, le=8)
    randomSeed: int = Field(default=42, ge=0)


class RosterPublishRequest(RosterBase):
    expectedRevision: int = Field(..., ge=1)


class RosterValidateRequest(RosterBase):
    basis: Literal["current", "snapshot"] = "current"


class RosterRevisionSummary(RosterBase):
    revision: int
    lifecycleStatus: LifecycleStatus
    solverStatus: SolverStatus
    validationStatus: ValidationStatus
    inputFingerprint: str
    blockingConflictCount: int
    warningConflictCount: int
    generatedAt: str
    generatedBy: str
    metrics: RosterMetrics


class RosterGenerateResponse(RosterBase):
    roster: RosterMetadata
    conflictSummary: dict[str, int]
    publishable: bool


# ---------------------------------------------------------------------------
# Manual editing & impact preview schemas (Phase 03 | Frame 02)
# ---------------------------------------------------------------------------
class ProposedAssignment(RosterBase):
    brandProcessId: str
    allocationType: Literal["primary", "backup"] | None = None


class CellEdit(RosterBase):
    employeeId: str
    date: str
    status: Literal["W", "O"] | None = None
    assignments: list[ProposedAssignment] | None = None
    locked: bool | None = None
    notes: str | None = None


class EditPreviewRequest(RosterBase):
    expectedRevision: int = Field(..., ge=1)
    edits: list[CellEdit] = Field(..., min_length=1, max_length=100)
    reason: str = Field(default="", max_length=400)


class CellEditImpact(RosterBase):
    employeeId: str
    date: str
    beforeStatus: DayStatus
    afterStatus: DayStatus
    beforeMinutes: int
    afterMinutes: int
    dailyCapacityMinutes: int
    beforeBrandProcessIds: list[str] = Field(default_factory=list)
    afterBrandProcessIds: list[str] = Field(default_factory=list)


class EditImpactPreviewResponse(RosterBase):
    rosterId: str
    baseRevision: int
    isValid: bool
    canApply: bool
    blockedReason: str | None = None
    cellImpacts: list[CellEditImpact] = Field(default_factory=list)
    beforeCoveragePercentage: float | None = None
    afterCoveragePercentage: float | None = None
    beforeShortfall: int = 0
    afterShortfall: int = 0
    beforeBlockingConflicts: int = 0
    afterBlockingConflicts: int = 0
    newConflicts: list[Conflict] = Field(default_factory=list)
    resolvedConflicts: list[Conflict] = Field(default_factory=list)
    affectedBrandIds: list[str] = Field(default_factory=list)
    affectedBrandProcessIds: list[str] = Field(default_factory=list)
    metricsAfter: RosterMetrics


class ApplyEditsResponse(RosterBase):
    roster: RosterMetadata
    impact: EditImpactPreviewResponse
    appliedCount: int

