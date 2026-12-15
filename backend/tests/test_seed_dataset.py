"""Tests verifying deterministic sample dataset invariants and both scenarios."""

from __future__ import annotations

from app.repositories.in_memory import InMemoryRepository
from app.services.calendar_eval import evaluate_brand_process_date
from app.services.demo_seed import compute_dataset_summary, seed_workspace


def test_feasible_baseline_exact_assessment_distribution() -> None:
    repo = InMemoryRepository()
    summary = seed_workspace(repo, "ws_seed_1", "actor_1", scenario="feasible_baseline")

    assert summary.employeeCount == 32
    assert summary.activeEmployeeCount == 32
    assert summary.brandCount == 25
    assert summary.activeBrandCount == 25
    assert summary.podCount == 3
    assert summary.employeesPerPod == {"pod_a": 11, "pod_b": 11, "pod_c": 10}
    assert summary.processCount == 4
    assert summary.primaryStaffingDistribution == {"1": 20, "2": 3, "3": 2}
    assert summary.singleResourceBrandCount == 20
    assert summary.singleResourceBrandRatio == 0.8
    assert summary.backupAllocationCount >= 10
    assert {"all_days", "except_public_holidays", "sundays_and_holidays_off"}.issubset(
        summary.calendarDistribution.keys()
    )


def test_pod_leads_belong_to_their_own_pods_and_all_employees_have_primary() -> None:
    repo = InMemoryRepository()
    seed_workspace(repo, "ws_seed_2", "actor_1", scenario="feasible_baseline")

    employees = {e["id"]: e for e in repo.list("employees", "ws_seed_2")}
    for pod in repo.list("pods", "ws_seed_2"):
        lead_id = pod["leadEmployeeId"]
        assert lead_id in employees
        assert employees[lead_id]["podId"] == pod["id"]

    primary_emp_ids = {
        a["employeeId"]
        for a in repo.list("allocations", "ws_seed_2")
        if a["active"] and a["allocationType"] == "primary"
    }
    assert len(primary_emp_ids) == 32


def test_seeding_is_idempotent() -> None:
    repo = InMemoryRepository()
    first = seed_workspace(repo, "ws_idem", "actor_1", scenario="feasible_baseline")
    # Mutate one record to ensure non-forced seed does not overwrite existing data
    emp = repo.get("employees", "emp_01", "ws_idem")
    assert emp is not None
    emp["designation"] = "Custom Title"
    repo.upsert("employees", "emp_01", "ws_idem", emp)

    second = seed_workspace(repo, "ws_idem", "actor_1", scenario="feasible_baseline", force_reset=False)
    assert second.employeeCount == first.employeeCount
    assert repo.get("employees", "emp_01", "ws_idem")["designation"] == "Custom Title"


def test_infeasible_scenario_has_demonstrable_staffing_shortage() -> None:
    repo = InMemoryRepository()
    summary = seed_workspace(repo, "ws_infeas", "actor_1", scenario="infeasible_shortage")
    assert summary.singleResourceBrandRatio == 0.8

    # Check brd_01 CS on 2026-12-16: operating, min_staff=1, sole primary emp_01 on approved leave, zero backups
    brands = {b["id"]: b for b in repo.list("brands", "ws_infeas")}
    cals = {c["id"]: c for c in repo.list("calendars", "ws_infeas")}
    holidays = repo.list("holidays", "ws_infeas")
    bps = repo.list("brandProcesses", "ws_infeas")
    bp_01_cs = next(bp for bp in bps if bp["brandId"] == "brd_01" and bp["processId"] == "proc_cs")

    demand = evaluate_brand_process_date("2026-12-16", bp_01_cs, brands["brd_01"], cals, holidays)
    assert demand.is_operating is True
    assert demand.required_staff == 1

    allocs = [
        a for a in repo.list("allocations", "ws_infeas") if a["brandProcessId"] == bp_01_cs["id"] and a["active"]
    ]
    absences = repo.list("absences", "ws_infeas")
    available = []
    for alc in allocs:
        on_approved_leave = any(
            ab["employeeId"] == alc["employeeId"]
            and ab["status"] == "approved"
            and ab["startDate"] <= "2026-12-16" <= ab["endDate"]
            for ab in absences
        )
        if not on_approved_leave:
            available.append(alc["employeeId"])

    assert len(available) < demand.required_staff  # Demonstrable shortage!


def test_compute_summary_on_empty_workspace() -> None:
    repo = InMemoryRepository()
    summary = compute_dataset_summary(repo, "ws_empty")
    assert summary.employeeCount == 0
    assert summary.brandCount == 0
    assert summary.singleResourceBrandRatio == 0.0
