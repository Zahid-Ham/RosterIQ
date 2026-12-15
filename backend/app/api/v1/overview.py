"""Aggregated Operations Overview API endpoint.

Computes every metric dynamically from complete (un-truncated) workspace and
persisted roster records. Preserves strict workspace isolation.
"""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.core.auth import AuthContext, get_auth_context
from app.repositories.base import BaseRepository
from app.repositories.factory import get_repository
from app.schemas.roster import Conflict, RosterMetadata
from app.services import roster_service as svc

router = APIRouter(tags=["overview"])


class DailyCoveragePoint(BaseModel):
    date: str
    requiredStaff: int
    fulfilledStaff: int
    shortfall: int
    coveragePercentage: float | None = None


class PodOverviewItem(BaseModel):
    id: str
    name: str
    employeeCount: int
    brandCount: int
    requiredStaff: int = 0
    fulfilledStaff: int = 0
    shortfall: int = 0
    coveragePercentage: float | None = None


class OverviewResponse(BaseModel):
    year: int
    month: int
    activeEmployees: int
    activeBrands: int
    selectedRoster: RosterMetadata | None = None
    dailyCoverageTrend: list[DailyCoveragePoint] = Field(default_factory=list)
    podOverview: list[PodOverviewItem] = Field(default_factory=list)
    recentRosters: list[RosterMetadata] = Field(default_factory=list)
    blockingConflictsPreview: list[Conflict] = Field(default_factory=list)


@router.get("/overview", response_model=OverviewResponse)
def get_overview(
    year: int = Query(default=2026, ge=2020, le=2035),
    month: int = Query(default=12, ge=1, le=12),
    rosterId: str | None = None,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
) -> OverviewResponse:
    ws_id = auth.workspace_id
    employees = [e for e in repo.list("employees", ws_id) if e.get("active", True)]
    brands = [b for b in repo.list("brands", ws_id) if b.get("active", True)]
    pods = sorted(
        [p for p in repo.list("pods", ws_id) if p.get("active", True)],
        key=lambda x: x.get("name", ""),
    )

    all_rosters, _ = svc.list_rosters(repo, ws_id, page=1, page_size=200)
    all_rosters.sort(key=lambda r: r.updatedAt or r.generatedAt, reverse=True)
    recent_rosters = all_rosters[:5]

    # Select requested roster, else latest non-archived roster for (year, month)
    selected: RosterMetadata | None = None
    if rosterId:
        selected = next((r for r in all_rosters if r.id == rosterId), None)
    if selected is None:
        selected = next(
            (
                r
                for r in all_rosters
                if r.year == year and r.month == month and r.lifecycleStatus != "archived"
            ),
            None,
        )

    brand_to_pod = {b["id"]: b.get("podId") for b in brands}
    pod_emp_counts: dict[str, int] = defaultdict(int)
    for e in employees:
        pod_emp_counts[e.get("podId", "")] += 1
    pod_brand_counts: dict[str, int] = defaultdict(int)
    for b in brands:
        pod_brand_counts[b.get("podId", "")] += 1

    daily_trend: list[DailyCoveragePoint] = []
    pod_req: dict[str, int] = defaultdict(int)
    pod_ful: dict[str, int] = defaultdict(int)
    pod_short: dict[str, int] = defaultdict(int)
    blocking_preview: list[Conflict] = []

    if selected is not None:
        cov_rows = svc._list_all_matching(
            repo,
            "rosterCoverage",
            ws_id,
            {"rosterId": selected.id, "revision": selected.revision},
        )
        by_date: dict[str, dict[str, int]] = defaultdict(
            lambda: {"req": 0, "ful": 0, "short": 0}
        )
        for row in cov_rows:
            if not row.get("operating") or int(row.get("requiredStaff", 0)) <= 0:
                continue
            d = row["date"]
            req = int(row["requiredStaff"])
            actual = int(row.get("actualStaff", 0))
            ful = min(actual, req)
            short = max(0, req - actual)

            by_date[d]["req"] += req
            by_date[d]["ful"] += ful
            by_date[d]["short"] += short

            pod_id = brand_to_pod.get(row.get("brandId", ""))
            if pod_id:
                pod_req[pod_id] += req
                pod_ful[pod_id] += ful
                pod_short[pod_id] += short

        for iso_d in sorted(by_date.keys()):
            bucket = by_date[iso_d]
            pct = (
                round((bucket["ful"] / bucket["req"]) * 100.0, 2)
                if bucket["req"] > 0
                else None
            )
            daily_trend.append(
                DailyCoveragePoint(
                    date=iso_d,
                    requiredStaff=bucket["req"],
                    fulfilledStaff=bucket["ful"],
                    shortfall=bucket["short"],
                    coveragePercentage=pct,
                )
            )

        raw_conflicts = svc._list_all_matching(
            repo,
            "rosterConflicts",
            ws_id,
            {"rosterId": selected.id, "revision": selected.revision, "blocking": True},
        )
        raw_conflicts.sort(key=lambda c: (c.get("date") or "", c.get("conflictType") or ""))
        blocking_preview = [Conflict(**c) for c in raw_conflicts[:5]]

    pod_items: list[PodOverviewItem] = []
    for p in pods:
        pid = p["id"]
        req = pod_req.get(pid, 0)
        ful = pod_ful.get(pid, 0)
        short = pod_short.get(pid, 0)
        pct = round((ful / req) * 100.0, 2) if (selected is not None and req > 0) else None
        pod_items.append(
            PodOverviewItem(
                id=pid,
                name=p.get("name", pid),
                employeeCount=pod_emp_counts.get(pid, 0),
                brandCount=pod_brand_counts.get(pid, 0),
                requiredStaff=req,
                fulfilledStaff=ful,
                shortfall=short,
                coveragePercentage=pct,
            )
        )

    return OverviewResponse(
        year=year,
        month=month,
        activeEmployees=len(employees),
        activeBrands=len(brands),
        selectedRoster=selected,
        dailyCoverageTrend=daily_trend,
        podOverview=pod_items,
        recentRosters=recent_rosters,
        blockingConflictsPreview=blocking_preview,
    )
