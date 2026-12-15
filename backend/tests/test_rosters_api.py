"""Integration tests for Phase 02 roster APIs, persistence, staleness, and publish guard."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_generate_list_filter_validate_and_publish_feasible_roster(client: TestClient) -> None:
    client.post("/api/v1/demo/initialize", json={"scenario": "feasible_baseline"})

    gen = client.post(
        "/api/v1/rosters/generate",
        json={"year": 2026, "month": 12, "name": "Dec 2026 Baseline", "timeoutSeconds": 10.0},
    )
    assert gen.status_code == 200
    body = gen.json()
    roster = body["roster"]
    rid = roster["id"]
    assert body["publishable"] is True
    assert roster["solverStatus"] in ("optimal", "feasible")
    assert roster["validationStatus"] == "valid"
    assert roster["metrics"]["coveragePercentage"] == 100.0
    assert roster["metrics"]["totalEmployees"] == 32

    # Days filter
    days_res = client.get(f"/api/v1/rosters/{rid}/days?employeeId=emp_01")
    assert days_res.status_code == 200
    assert days_res.json()["total"] == 31

    # Coverage filter
    cov_res = client.get(f"/api/v1/rosters/{rid}/coverage?brandId=brd_01")
    assert cov_res.status_code == 200
    assert cov_res.json()["total"] >= 31

    # Conflicts (no blocking)
    cnf_res = client.get(f"/api/v1/rosters/{rid}/conflicts?blocking=true")
    assert cnf_res.status_code == 200
    assert cnf_res.json()["total"] == 0

    # Wrong revision rejected
    bad_pub = client.post(f"/api/v1/rosters/{rid}/publish", json={"expectedRevision": 99})
    assert bad_pub.status_code == 409
    assert bad_pub.json()["code"] == "REVISION_CONFLICT"

    # Valid publish succeeds
    pub = client.post(f"/api/v1/rosters/{rid}/publish", json={"expectedRevision": 1})
    assert pub.status_code == 200
    assert pub.json()["lifecycleStatus"] == "published"

    # Revisions endpoint exposes rev 1
    revs = client.get(f"/api/v1/rosters/{rid}/revisions")
    assert revs.status_code == 200
    assert len(revs.json()) == 1

    # Cross-workspace isolation
    other = client.get(f"/api/v1/rosters/{rid}", headers={"X-Demo-Session": "other_ws"})
    assert other.status_code == 404


def test_infeasible_roster_cannot_be_published(client: TestClient) -> None:
    client.post("/api/v1/demo/initialize", json={"scenario": "infeasible_shortage"})

    gen = client.post(
        "/api/v1/rosters/generate",
        json={"year": 2026, "month": 12, "name": "Dec 2026 Infeasible", "timeoutSeconds": 10.0},
    )
    assert gen.status_code == 200
    body = gen.json()
    rid = body["roster"]["id"]
    assert body["publishable"] is False
    assert body["roster"]["solverStatus"] == "partial"
    assert body["roster"]["validationStatus"] == "invalid"
    assert body["conflictSummary"]["blocking"] > 0

    pub = client.post(f"/api/v1/rosters/{rid}/publish", json={"expectedRevision": 1})
    assert pub.status_code == 409
    assert pub.json()["code"] == "CANNOT_PUBLISH_INVALID"


def test_staleness_detection_blocks_publish_after_config_change(client: TestClient) -> None:
    client.post("/api/v1/demo/initialize", json={"scenario": "feasible_baseline"})
    gen = client.post(
        "/api/v1/rosters/generate",
        json={"year": 2026, "month": 12, "timeoutSeconds": 10.0},
    )
    rid = gen.json()["roster"]["id"]

    # Mutate scheduling-relevant employee capacity
    patch = client.patch("/api/v1/employees/emp_02", json={"dailyCapacityMinutes": 420})
    assert patch.status_code == 200

    # Roster is now detected as stale
    detail = client.get(f"/api/v1/rosters/{rid}")
    assert detail.status_code == 200
    assert detail.json()["isStale"] is True
    assert detail.json()["validationStatus"] == "stale"

    # Publish blocked with STALE_CONFIGURATION
    pub = client.post(f"/api/v1/rosters/{rid}/publish", json={"expectedRevision": 1})
    assert pub.status_code == 409
    assert pub.json()["code"] == "STALE_CONFIGURATION"
