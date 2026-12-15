"""Integration tests for Phase 01 resource CRUD, validation, and demo endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient


def test_demo_initialize_and_summary_flow(client: TestClient) -> None:
    res = client.post("/api/v1/demo/initialize", json={"scenario": "feasible_baseline"})
    assert res.status_code == 200
    summary = res.json()
    assert summary["employeeCount"] == 32
    assert summary["brandCount"] == 25
    assert summary["singleResourceBrandRatio"] == 0.8

    # Verify list/search/filter/pagination on employees
    emp_res = client.get("/api/v1/employees?podId=pod_a&page=1&pageSize=5")
    assert emp_res.status_code == 200
    emp_body = emp_res.json()
    assert emp_body["total"] == 11
    assert len(emp_body["items"]) == 5


def test_employee_crud_duplicate_code_and_archive(client: TestClient) -> None:
    client.post("/api/v1/demo/initialize", json={"scenario": "feasible_baseline"})

    # Duplicate employee code rejected with 409
    dup = client.post(
        "/api/v1/employees",
        json={
            "employeeCode": "EMP001",
            "fullName": "Duplicate Test",
            "email": "dup@demo.local",
            "podId": "pod_a",
        },
    )
    assert dup.status_code == 409
    assert dup.json()["code"] == "DUPLICATE_CODE"

    # Valid create
    created = client.post(
        "/api/v1/employees",
        json={
            "employeeCode": "EMP099",
            "fullName": "Zara Test",
            "email": "zara.test@demo.local",
            "podId": "pod_a",
            "dailyCapacityMinutes": 420,
            "preferredWeeklyOffDays": [5],
            "worksOnPublicHolidays": True,
        },
    )
    assert created.status_code == 201
    emp_id = created.json()["id"]

    # Update
    updated = client.patch(f"/api/v1/employees/{emp_id}", json={"designation": "Lead Backup"})
    assert updated.status_code == 200
    assert updated.json()["designation"] == "Lead Backup"

    # Archive
    archived = client.delete(f"/api/v1/employees/{emp_id}")
    assert archived.status_code == 200
    assert archived.json()["active"] is False

    # Audit events recorded
    aud = client.get(f"/api/v1/audit-events?entityId={emp_id}")
    assert aud.status_code == 200
    actions = {ev["action"] for ev in aud.json()["items"]}
    assert {"create", "update", "archive"}.issubset(actions)


def test_pod_lead_cross_pod_validation(client: TestClient) -> None:
    client.post("/api/v1/demo/initialize", json={"scenario": "feasible_baseline"})
    # emp_12 belongs to pod_b, cannot lead pod_a
    res = client.patch("/api/v1/pods/pod_a", json={"leadEmployeeId": "emp_12"})
    assert res.status_code == 400
    assert res.json()["code"] == "INVALID_POD_LEAD"


def test_brand_process_fixed_window_and_allocation_overlap_validation(client: TestClient) -> None:
    client.post("/api/v1/demo/initialize", json={"scenario": "feasible_baseline"})

    # Fixed mode without shift times -> 422
    bad_bp = client.post(
        "/api/v1/brand-processes",
        json={
            "brandId": "brd_02",
            "processId": "proc_ret",
            "assignmentMode": "fixed",
            "effortMinutes": 180,
        },
    )
    assert bad_bp.status_code == 422

    # Overnight shift rejected -> 422
    overnight = client.post(
        "/api/v1/brand-processes",
        json={
            "brandId": "brd_02",
            "processId": "proc_ret",
            "assignmentMode": "fixed",
            "shiftStart": "22:00",
            "shiftEnd": "06:00",
            "effortMinutes": 180,
        },
    )
    assert overnight.status_code == 422

    # Valid fixed brand-process
    good_bp = client.post(
        "/api/v1/brand-processes",
        json={
            "brandId": "brd_02",
            "processId": "proc_ret",
            "assignmentMode": "fixed",
            "shiftStart": "09:00",
            "shiftEnd": "13:00",
            "effortMinutes": 180,
        },
    )
    assert good_bp.status_code == 201
    bp_id = good_bp.json()["id"]

    # Create allocation then test duplicate overlap rejection
    alc = client.post(
        "/api/v1/allocations",
        json={
            "employeeId": "emp_02",
            "brandProcessId": bp_id,
            "allocationType": "primary",
            "effectiveFrom": "2026-12-01",
            "effectiveTo": "2026-12-31",
        },
    )
    assert alc.status_code == 201

    dup_alc = client.post(
        "/api/v1/allocations",
        json={
            "employeeId": "emp_02",
            "brandProcessId": bp_id,
            "allocationType": "backup",
            "effectiveFrom": "2026-12-15",
            "effectiveTo": "2027-01-15",
        },
    )
    assert dup_alc.status_code == 409
    assert dup_alc.json()["code"] == "DUPLICATE_ALLOCATION"


def test_workspace_isolation_and_demo_reset(client: TestClient) -> None:
    headers_a = {"X-Demo-Session": "session_a"}
    headers_b = {"X-Demo-Session": "session_b"}

    client.post("/api/v1/demo/initialize", json={"scenario": "feasible_baseline"}, headers=headers_a)
    client.post("/api/v1/demo/initialize", json={"scenario": "infeasible_shortage"}, headers=headers_b)

    # Create custom employee only in session A
    created = client.post(
        "/api/v1/employees",
        json={
            "employeeCode": "ONLYA1",
            "fullName": "Only In A",
            "email": "onlya@demo.local",
            "podId": "pod_a",
        },
        headers=headers_a,
    )
    assert created.status_code == 201
    emp_a_id = created.json()["id"]

    # Session B cannot read session A's employee
    assert client.get(f"/api/v1/employees/{emp_a_id}", headers=headers_b).status_code == 404

    # Resetting session B does not affect session A
    reset_b = client.post("/api/v1/demo/reset", json={"scenario": "feasible_baseline"}, headers=headers_b)
    assert reset_b.status_code == 200
    assert client.get(f"/api/v1/employees/{emp_a_id}", headers=headers_a).status_code == 200


def test_production_auth_rejects_missing_token() -> None:
    from fastapi.testclient import TestClient as LocalClient
    from app.core.config import Settings, get_settings
    from app.main import create_app
    from app.repositories.factory import get_repository
    from app.repositories.in_memory import InMemoryRepository

    prod_settings = Settings(
        app_env="production",
        repository_backend="firestore",
        firebase_project_id="dummy-project",
        cors_origins="https://rosteriq.vercel.app",
    )
    app = create_app(prod_settings)
    app.dependency_overrides[get_settings] = lambda: prod_settings
    app.dependency_overrides[get_repository] = lambda: InMemoryRepository()

    with LocalClient(app) as prod_client:
        res = prod_client.get("/api/v1/employees", headers={"X-Demo-Session": "bypass"})
        assert res.status_code == 401
        assert res.json()["code"] == "UNAUTHORIZED"
