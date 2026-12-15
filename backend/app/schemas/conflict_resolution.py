"""Pydantic v2 schemas for deterministic conflict resolution recommendations."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

CandidateClassification = Literal[
    "eligible_direct",
    "requires_schedule_adjustment",
    "not_eligible",
]


class ExistingAssignmentSummary(BaseModel):
    model_config = ConfigDict(extra="ignore")

    brandId: str
    processId: str
    brandProcessId: str
    effortMinutes: int
    assignmentMode: str = "flexible"
    shiftStart: str | None = None
    shiftEnd: str | None = None


class RecommendationCandidate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    employeeId: str
    employeeCode: str
    fullName: str
    podId: str | None = None
    podName: str = ""
    allocationId: str | None = None
    allocationType: Literal["primary", "backup"] | None = None
    requiredEffortMinutes: int = 0
    currentStatus: str = "W"
    currentWorkloadMinutes: int = 0
    dailyCapacityMinutes: int = 480
    remainingCapacityMinutes: int = 480
    crossPod: bool = False
    isLocked: bool = False
    classification: CandidateClassification
    rankReasons: list[str] = Field(default_factory=list)
    exclusionReasons: list[str] = Field(default_factory=list)
    existingAssignments: list[ExistingAssignmentSummary] = Field(default_factory=list)
    weeklyOffCountInWeek: int = 0
    requiredWeeklyOffCount: int = 1


class ConflictRecommendationsResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")

    rosterId: str
    revision: int
    conflictId: str
    conflictType: str
    date: str | None = None
    brandId: str | None = None
    processId: str | None = None
    brandProcessId: str | None = None
    requiredEffortMinutes: int = 0
    assignmentMode: str = "flexible"
    shiftStart: str | None = None
    shiftEnd: str | None = None
    directCandidates: list[RecommendationCandidate] = Field(default_factory=list)
    adjustmentCandidates: list[RecommendationCandidate] = Field(default_factory=list)
    excludedCandidates: list[RecommendationCandidate] = Field(default_factory=list)
    totalEvaluated: int = 0
    isHistoricalReadOnly: bool = False
    note: str = ""
