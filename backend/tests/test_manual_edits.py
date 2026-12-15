"""Tests for manual single-cell/batch edits, impact preview, concurrency, and immutability."""

from __future__ import annotations

from fastapi.testclient import TestClient


def _seed_and_generate(client: TestClient) -> str:
    client.post("/api/v1/demo/initialize", json={"scenario": "feasible_baseline"})
    gen = client.post(
        "/api/v1/rosters/generate",
        json={"year": 2026, "month": 12, "name": "Dec 2026 Editable", "timeoutSeconds": 10.0},
    )
    assert gen.status_code == 200
    assert gen.json()["publishable"] is True
    return gen.json()["roster"]["id"]


def test_edit_preview_does_not_persist_and_detects_shortfall_and_affected_brands(
    client: TestClient,
) -> None:
    rid = _seed_and_generate(client)

    # Find an operating day where an employee has >=1 assignment
    days = client.get(f"/api/v1/rosters/{rid}/days?page=1&pageSize=1200").json()["items"]
    working_day = next(d for d in days if d["status"] == "W" and len(d["assignments"]) > 0)
    emp_id = working_day["employeeId"]
    iso_date = working_day["date"]

    preview = client.post(
        f"/api/v1/rosters/{rid}/edits/preview",
        json={
            "expectedRevision": 1,
            "edits": [{"employeeId": emp_id, "date": iso_date, "status": "O"}],
            "reason": "Testing preview impact",
        },
    )
    assert preview.status_code == 200
    p = preview.json()
    assert p["baseRevision"] == 1
    assert p["canApply"] is True
    assert p["cellImpacts"][0]["beforeStatus"] == "W"
    assert p["cellImpacts"][0]["afterStatus"] == "O"
    assert len(p["affectedBrandIds"]) >= 1

    # Verify persistence was NOT modified (still revision 1)
    meta = client.get(f"/api/v1/rosters/{rid}").json()
    assert meta["revision"] == 1
    assert meta["validationStatus"] == "valid"


def test_apply_edit_creates_new_revision_preserves_history_and_records_audit(
    client: TestClient,
) -> None:
    rid = _seed_and_generate(client)
    days = client.get(f"/api/v1/rosters/{rid}/days?page=1&pageSize=1200").json()["items"]
    working_day = next(d for d in days if d["status"] == "W" and len(d["assignments"]) > 0)
    emp_id = working_day["employeeId"]
    iso_date = working_day["date"]

    # Apply removing assignments -> creates invalid rev 2 draft
    applied = client.patch(
        f"/api/v1/rosters/{rid}/days",
        json={
            "expectedRevision": 1,
            "edits": [{"employeeId": emp_id, "date": iso_date, "status": "W", "assignments": []}],
            "reason": "Manager clears assignment temporarily",
        },
    )
    assert applied.status_code == 200
    res = applied.json()
    assert res["roster"]["revision"] == 2
    assert res["roster"]["validationStatus"] == "invalid"
    assert res["roster"]["blockingConflictCount"] >= 1

    # Publish must be rejected on invalid rev 2
    pub = client.post(f"/api/v1/rosters/{rid}/publish", json={"expectedRevision": 2})
    assert pub.status_code == 409

    # Revision history preserves both rev 1 and rev 2
    revs = client.get(f"/api/v1/rosters/{rid}/revisions").json()
    assert {r["revision"] for r in revs} == {1, 2}

    # Audit event recorded
    aud = client.get(f"/api/v1/audit-events?entityId={rid}").json()["items"]
    assert any(a["action"] == "manual_edit" for a in aud)

    # Restore original assignments -> rev 3 becomes valid again!
    restored_props = [{"brandProcessId": a["brandProcessId"]} for a in working_day["assignments"]]
    restore = client.patch(
        f"/api/v1/rosters/{rid}/days",
        json={
            "expectedRevision": 2,
            "edits": [
                {
                    "employeeId": emp_id,
                    "date": iso_date,
                    "status": "W",
                    "assignments": restored_props,
                    "locked": True,
                }
            ],
            "reason": "Restore valid assignments",
        },
    )
    assert restore.status_code == 200
    assert restore.json()["roster"]["revision"] == 3
    assert restore.json()["roster"]["validationStatus"] == "valid"

    # Publish succeeds on rev 3
    pub_ok = client.post(f"/api/v1/rosters/{rid}/publish", json={"expectedRevision": 3})
    assert pub_ok.status_code == 200
    assert pub_ok.json()["lifecycleStatus"] == "published"

    # Published revision is immutable
    mut = client.patch(
        f"/api/v1/rosters/{rid}/days",
        json={
            "expectedRevision": 3,
            "edits": [{"employeeId": emp_id, "date": iso_date, "status": "O"}],
        },
    )
    assert mut.status_code == 409
    assert mut.json()["code"] == "PUBLISHED_IMMUTABLE"


def test_prohibited_leave_override_and_revision_conflict_rejected(client: TestClient) -> None:
    rid = _seed_and_generate(client)

    # emp_01 has approved leave on 2026-12-16
    bad_leave = client.patch(
        f"/api/v1/rosters/{rid}/days",
        json={
            "expectedRevision": 1,
            "edits": [{"employeeId": "emp_01", "date": "2026-12-16", "status": "W"}],
        },
    )
    assert bad_leave.status_code == 400
    assert bad_leave.json()["code"] == "MANDATORY_ABSENCE_LOCKED"

    # Wrong expectedRevision rejected with 409
    stale = client.patch(
        f"/api/v1/rosters/{rid}/days",
        json={
            "expectedRevision": 99,
            "edits": [{"employeeId": "emp_02", "date": "2026-12-16", "status": "W"}],
        },
    )
    assert stale.status_code == 409
    assert stale.json()["code"] == "REVISION_CONFLICT"


def test_batch_edit_and_workspace_isolation(client: TestClient) -> None:
    rid = _seed_and_generate(client)

    batch = client.patch(
        f"/api/v1/rosters/{rid}/days",
        json={
            "expectedRevision": 1,
            "edits": [
                {"employeeId": "emp_02", "date": "2026-12-01", "locked": True},
                {"employeeId": "emp_03", "date": "2026-12-01", "locked": True},
            ],
            "reason": "Batch lock",
        },
    )
    assert batch.status_code == 200
    assert batch.json()["appliedCount"] == 2
    assert batch.json()["roster"]["revision"] == 2

    # Cross-workspace isolation
    other = client.post(
        f"/api/v1/rosters/{rid}/edits/preview",
        json={
            "expectedRevision": 2,
            "edits": [{"employeeId": "emp_02", "date": "2026-12-01", "locked": False}],
        },
        headers={"X-Demo-Session": "other_ws"},
    )
    assert other.status_code == 404
