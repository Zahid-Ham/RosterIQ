"""Tests for deterministic conflict resolution recommendations and lifecycle safety."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
from app.main import create_app


def _make_client() -> TestClient:
    settings = Settings(
        app_env="test",
        repository_backend="in_memory",
        firebase_project_id="",
        google_application_credentials="",
        cors_origins="http://localhost:5173",
        _env_file=None,
    )

    app = create_app(settings)

    # Ensure authentication and other dependencies use
    # the same isolated test configuration.
    app.dependency_overrides[get_settings] = lambda: settings

    return TestClient(app)





def _seed_minimal_resolution_workspace(client: TestClient, headers: dict[str, str]):
    pod_a = client.post("/api/v1/pods", json={"name": "Pod A"}, headers=headers)
    assert pod_a.status_code == 201, pod_a.text
    pod_a_id = pod_a.json()["id"]

    pod_b = client.post("/api/v1/pods", json={"name": "Pod B"}, headers=headers)
    assert pod_b.status_code == 201, pod_b.text
    pod_b_id = pod_b.json()["id"]

    cal = client.post(
        "/api/v1/calendars",
        json={
            "name": "All 365",
            "calendarType": "all_days",
            "workingWeekdays": [0, 1, 2, 3, 4, 5, 6],
            "operatesOnPublicHolidays": True,
        },
        headers=headers,
    )
    assert cal.status_code == 201, cal.text
    cal_id = cal.json()["id"]

    prc_cs = client.post("/api/v1/processes", json={"name": "Customer Support", "code": "CS"}, headers=headers)
    assert prc_cs.status_code == 201, prc_cs.text
    prc_cs_id = prc_cs.json()["id"]

    prc_ndr = client.post("/api/v1/processes", json={"name": "NDR", "code": "NDR"}, headers=headers)
    assert prc_ndr.status_code == 201, prc_ndr.text
    prc_ndr_id = prc_ndr.json()["id"]

    brd_1 = client.post(
        "/api/v1/brands",
        json={"name": "Alpha", "brandCode": "BRD-01", "podId": pod_a_id, "defaultCalendarId": cal_id},
        headers=headers,
    )
    assert brd_1.status_code == 201, brd_1.text
    brd_1_id = brd_1.json()["id"]

    brd_2 = client.post(
        "/api/v1/brands",
        json={"name": "Beta", "brandCode": "BRD-02", "podId": pod_b_id, "defaultCalendarId": cal_id},
        headers=headers,
    )
    assert brd_2.status_code == 201, brd_2.text
    brd_2_id = brd_2.json()["id"]

    bp_1 = client.post(
        "/api/v1/brand-processes",
        json={
            "brandId": brd_1_id,
            "processId": prc_cs_id,
            "minimumStaff": 1,
            "effortMinutes": 180,
            "assignmentMode": "flexible",
            "requiredSkills": ["CS"],
        },
        headers=headers,
    )
    assert bp_1.status_code == 201, bp_1.text
    bp_1_id = bp_1.json()["id"]

    bp_2 = client.post(
        "/api/v1/brand-processes",
        json={
            "brandId": brd_2_id,
            "processId": prc_ndr_id,
            "minimumStaff": 1,
            "effortMinutes": 360,
            "assignmentMode": "flexible",
            "requiredSkills": ["NDR"],
        },
        headers=headers,
    )
    assert bp_2.status_code == 201, bp_2.text
    bp_2_id = bp_2.json()["id"]

    specs = [
        ("emp_1", "EMP-01", "Primary One", pod_a_id, ["CS", "NDR"], [6]),
        ("emp_2", "EMP-02", "SamePod Backup", pod_a_id, ["CS"], [5]),
        ("emp_3", "EMP-03", "CrossPod Backup", pod_b_id, ["CS", "NDR"], [0]),
        ("emp_4", "EMP-04", "OnLeave Backup", pod_a_id, ["CS"], [1]),
        ("emp_5", "EMP-05", "LowCap Backup", pod_a_id, ["CS", "NDR"], [2]),
    ]
    emp_ids: dict[str, str] = {}
    for key, code, name, pid, skills, pref_offs in specs:
        r = client.post(
            "/api/v1/employees",
            json={
                "employeeCode": code,
                "fullName": name,
                "email": f"{key}@example.com",
                "designation": "Specialist",
                "podId": pid,
                "employmentStatus": "active",
                "skills": skills,
                "dailyCapacityMinutes": 480,
                "preferredWeeklyOffDays": pref_offs,
                "weeklyOffCount": 1,
                "holidayCalendarId": cal_id,
                "worksOnPublicHolidays": True,
            },
            headers=headers,
        )
        assert r.status_code == 201, r.text
        emp_ids[key] = r.json()["id"]

    allocs = [
        (emp_ids["emp_1"], bp_1_id, "primary"),
        (emp_ids["emp_2"], bp_1_id, "backup"),
        (emp_ids["emp_3"], bp_1_id, "backup"),
        (emp_ids["emp_4"], bp_1_id, "backup"),
        (emp_ids["emp_5"], bp_1_id, "backup"),
        (emp_ids["emp_5"], bp_2_id, "primary"),
    ]
    for eid, bpid, atype in allocs:
        r = client.post(
            "/api/v1/allocations",
            json={"employeeId": eid, "brandProcessId": bpid, "allocationType": atype, "effectiveFrom": "2026-12-01"},
            headers=headers,
        )
        assert r.status_code == 201, r.text

    ab = client.post(
        "/api/v1/absences",
        json={
            "employeeId": emp_ids["emp_4"],
            "absenceType": "leave",
            "startDate": "2026-12-02",
            "endDate": "2026-12-02",
            "status": "approved",
            "reason": "Medical leave",
        },
        headers=headers,
    )
    assert ab.status_code == 201, ab.text

    return {"emp_ids": emp_ids, "bp_1": bp_1_id, "bp_2": bp_2_id}


def test_recommendations_ranking_exclusions_preview_apply_and_stale_rejection():
    client = _make_client()
    headers = {"X-Demo-Session": "res_test_a"}
    ids = _seed_minimal_resolution_workspace(client, headers)
    emp_ids = ids["emp_ids"]
    bp_1 = ids["bp_1"]
    bp_2 = ids["bp_2"]

    # Generate initial feasible roster
    gen = client.post(
        "/api/v1/rosters/generate",
        json={"year": 2026, "month": 12, "name": "Resolution Test Roster", "timeoutSeconds": 10},
        headers=headers,
    )
    assert gen.status_code == 200, gen.text
    roster = gen.json()["roster"]
    rid = roster["id"]
    rev = roster["revision"]

    # Create a real staffing shortage on 2026-12-02 by clearing bp_1 from whichever employee holds it,
    # and placing emp_5 on bp_2 (360m -> only 120m left, cannot take 180m bp_1).
    days_res = client.get(f"/api/v1/rosters/{rid}/days?dateFrom=2026-12-02&dateTo=2026-12-02&pageSize=100", headers=headers)
    assert days_res.status_code == 200
    day_items = days_res.json()["items"]
    edits = []
    for d in day_items:
        eid = d["employeeId"]
        if eid == emp_ids["emp_5"]:
            edits.append({"employeeId": eid, "date": "2026-12-02", "status": "W", "assignments": [{"brandProcessId": bp_2}]})
        elif any(a["brandProcessId"] == bp_1 for a in d["assignments"]):
            remaining = [{"brandProcessId": a["brandProcessId"]} for a in d["assignments"] if a["brandProcessId"] != bp_1]
            edits.append({"employeeId": eid, "date": "2026-12-02", "status": "W", "assignments": remaining})
    patch = client.patch(
        f"/api/v1/rosters/{rid}/days",
        json={"expectedRevision": rev, "edits": edits, "reason": "Simulate staffing shortage"},
        headers=headers,
    )
    assert patch.status_code == 200, patch.text
    rev2 = patch.json()["roster"]["revision"]

    conflicts = client.get(f"/api/v1/rosters/{rid}/conflicts?blocking=true", headers=headers).json()["items"]
    shortage = next(c for c in conflicts if c["date"] == "2026-12-02" and bp_1 in c["brandProcessIds"])

    # Fetch deterministic recommendations
    rec_res = client.get(
        f"/api/v1/rosters/{rid}/conflicts/{shortage['id']}/recommendations",
        headers=headers,
    )
    assert rec_res.status_code == 200, rec_res.text
    rec = rec_res.json()
    assert rec["rosterId"] == rid
    assert rec["revision"] == rev2
    assert rec["requiredEffortMinutes"] == 180
    assert rec["isHistoricalReadOnly"] is False

    excluded_by_id = {c["employeeId"]: c for c in rec["excludedCandidates"]}
    # Approved leave excluded
    assert emp_ids["emp_4"] in excluded_by_id
    assert any("approved leave" in r.lower() for r in excluded_by_id[emp_ids["emp_4"]]["exclusionReasons"])
    # Insufficient capacity excluded (emp_5 has 360m / 480m -> 120m left < 180m)
    assert emp_ids["emp_5"] in excluded_by_id
    assert any("capacity" in r.lower() for r in excluded_by_id[emp_ids["emp_5"]]["exclusionReasons"])

    # Eligible direct or adjustment candidates must include emp_1, emp_2, emp_3
    eligible_ids = {c["employeeId"] for c in rec["directCandidates"] + rec["adjustmentCandidates"]}
    assert {emp_ids["emp_1"], emp_ids["emp_2"], emp_ids["emp_3"]}.issubset(eligible_ids)

    # Pick top direct candidate (or adjustment if all W happened to be O)
    chosen = (rec["directCandidates"] or rec["adjustmentCandidates"])[0]
    edit_payload = {
        "expectedRevision": rev2,
        "edits": [
            {
                "employeeId": chosen["employeeId"],
                "date": "2026-12-02",
                "status": "W",
                "assignments": [
                    *[{"brandProcessId": a["brandProcessId"]} for a in chosen["existingAssignments"]],
                    {"brandProcessId": bp_1},
                ],
            }
        ],
        "reason": "Assign backup to cover CS shortage",
    }

    # Preview MUST NOT persist
    preview_res = client.post(f"/api/v1/rosters/{rid}/edits/preview", json=edit_payload, headers=headers)
    assert preview_res.status_code == 200, preview_res.text
    preview = preview_res.json()
    assert preview["afterShortfall"] < preview["beforeShortfall"]
    assert any(c["id"] == shortage["id"] for c in preview["resolvedConflicts"])
    assert client.get(f"/api/v1/rosters/{rid}", headers=headers).json()["revision"] == rev2

    # Apply resolution -> creates new revision & resolves conflict via validator
    apply_res = client.patch(f"/api/v1/rosters/{rid}/days", json=edit_payload, headers=headers)
    assert apply_res.status_code == 200, apply_res.text
    rev3 = apply_res.json()["roster"]["revision"]
    assert rev3 == rev2 + 1

    conflicts_after = client.get(f"/api/v1/rosters/{rid}/conflicts?blocking=true", headers=headers).json()["items"]
    assert all(c["id"] != shortage["id"] for c in conflicts_after)

    # Stale revision rejection
    stale_res = client.patch(f"/api/v1/rosters/{rid}/days", json=edit_payload, headers=headers)
    assert stale_res.status_code == 409
    assert stale_res.json()["code"] == "REVISION_CONFLICT"

    # Historical revision recommendations marked read-only
    hist_rec = client.get(
        f"/api/v1/rosters/{rid}/conflicts/{shortage['id']}/recommendations?revision={rev2}",
        headers=headers,
    )
    assert hist_rec.status_code == 200
    assert hist_rec.json()["isHistoricalReadOnly"] is True

    # Workspace isolation
    other_headers = {"X-Demo-Session": "res_test_other"}
    iso_res = client.get(
        f"/api/v1/rosters/{rid}/conflicts/{shortage['id']}/recommendations",
        headers=other_headers,
    )
    assert iso_res.status_code == 404


def test_recommendations_infeasible_shortage_returns_no_eligible_when_all_unavailable():
    client = _make_client()
    headers = {"X-Demo-Session": "res_no_cand"}
    client.post("/api/v1/demo/initialize", json={"scenario": "infeasible_shortage", "reset": True}, headers=headers)
    gen = client.post(
        "/api/v1/rosters/generate",
        json={"year": 2026, "month": 12, "name": "Shortage Diag", "timeoutSeconds": 10},
        headers=headers,
    )
    assert gen.status_code == 200
    rid = gen.json()["roster"]["id"]
    conflicts = client.get(f"/api/v1/rosters/{rid}/conflicts?blocking=true", headers=headers).json()["items"]
    assert len(conflicts) > 0
    target = next(c for c in conflicts if c.get("brandProcessIds") and c.get("date"))
    rec = client.get(f"/api/v1/rosters/{rid}/conflicts/{target['id']}/recommendations", headers=headers)
    assert rec.status_code == 200
    body = rec.json()
    assert body["totalEvaluated"] == 32
    assert len(body["excludedCandidates"]) > 0
    assert len(body["directCandidates"]) == 0
