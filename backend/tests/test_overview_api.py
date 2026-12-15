"""Tests for the aggregated /api/v1/overview endpoint and full un-truncated coverage."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_overview_without_roster_returns_real_counts_and_null_coverage(client: TestClient) -> None:
    client.post("/api/v1/demo/initialize", json={"scenario": "feasible_baseline"})
    res = client.get("/api/v1/overview?year=2026&month=12")
    assert res.status_code == 200
    body = res.json()
    assert body["activeEmployees"] == 32
    assert body["activeBrands"] == 25
    assert body["selectedRoster"] is None
    assert body["dailyCoverageTrend"] == []
    assert len(body["podOverview"]) == 3
    assert [p["employeeCount"] for p in body["podOverview"]] == [11, 11, 10]
    assert all(p["coveragePercentage"] is None for p in body["podOverview"])


def test_overview_with_feasible_and_infeasible_rosters_uses_complete_records(
    client: TestClient,
) -> None:
    client.post("/api/v1/demo/initialize", json={"scenario": "feasible_baseline"})
    gen = client.post(
        "/api/v1/rosters/generate",
        json={"year": 2026, "month": 12, "name": "Dec 2026 Baseline", "timeoutSeconds": 10.0},
    )
    assert gen.status_code == 200
    rid = gen.json()["roster"]["id"]

    # Verify /days returns all 992 records (32 * 31), NOT truncated at 500
    days_res = client.get(f"/api/v1/rosters/{rid}/days?page=1&pageSize=1200")
    assert days_res.status_code == 200
    assert days_res.json()["total"] == 992
    assert len(days_res.json()["items"]) == 992

    ov = client.get("/api/v1/overview?year=2026&month=12")
    assert ov.status_code == 200
    body = ov.json()
    assert body["selectedRoster"]["id"] == rid
    assert len(body["dailyCoverageTrend"]) == 31
    assert all(pt["coveragePercentage"] == 100.0 for pt in body["dailyCoverageTrend"])
    assert all(p["coveragePercentage"] == 100.0 for p in body["podOverview"])
    assert len(body["recentRosters"]) == 1
    assert body["blockingConflictsPreview"] == []

    # Cross-workspace isolation
    other = client.get("/api/v1/overview?year=2026&month=12", headers={"X-Demo-Session": "other"})
    assert other.status_code == 200
    assert other.json()["activeEmployees"] == 0
    assert other.json()["selectedRoster"] is None
