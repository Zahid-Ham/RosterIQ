"""Strict + diagnostic CP-SAT solver execution and result extraction."""

from __future__ import annotations

import time
from dataclasses import dataclass

from ortools.sat.python import cp_model

from app.schemas.roster import DailyAssignment, RosterDay, SolverMetadata, SolverStatus
from app.scheduling.exceptions import ContradictoryConstraintError
from app.scheduling.input_builder import SchedulingInput
from app.scheduling.model import BuiltCpSatModel, build_cp_sat_model


@dataclass
class SolveOutput:
    solver_status: SolverStatus
    days: list[RosterDay]
    metadata: SolverMetadata
    diagnostic_used: bool


def _map_status(cp_status: int) -> str:
    if cp_status == cp_model.OPTIMAL:
        return "optimal"
    if cp_status == cp_model.FEASIBLE:
        return "feasible"
    if cp_status == cp_model.INFEASIBLE:
        return "infeasible"
    if cp_status == cp_model.MODEL_INVALID:
        return "model_invalid"
    return "unknown"


def _extract_days(
    roster_id: str,
    revision: int,
    inp: SchedulingInput,
    built: BuiltCpSatModel,
    solver: cp_model.CpSolver,
) -> list[RosterDay]:
    days: list[RosterDay] = []
    for emp in inp.employees:
        emp_id = emp["id"]
        capacity = int(emp.get("dailyCapacityMinutes", 480))
        for iso_d in inp.dates:
            fixed_status = inp.fixed_day_status.get((emp_id, iso_d))
            if fixed_status is not None:
                status = fixed_status
            elif solver.value(built.o[(emp_id, iso_d)]) == 1:
                status = "O"
            else:
                status = "W"

            assignments: list[DailyAssignment] = []
            total_minutes = 0
            if status == "W":
                for bp in inp.brand_processes:
                    bp_id = bp["id"]
                    var = built.x.get((emp_id, iso_d, bp_id))
                    if var is not None and solver.value(var) == 1:
                        alc = built.eligible_allocations[(emp_id, iso_d, bp_id)]
                        effort = int(bp.get("effortMinutes", 0))
                        total_minutes += effort
                        assignments.append(
                            DailyAssignment(
                                employeeId=emp_id,
                                brandId=bp["brandId"],
                                processId=bp["processId"],
                                brandProcessId=bp_id,
                                allocationId=alc["id"],
                                allocationType=alc.get("allocationType", "primary"),
                                effortMinutes=effort,
                                assignmentMode=bp.get("assignmentMode", "flexible"),
                                shiftStart=bp.get("shiftStart"),
                                shiftEnd=bp.get("shiftEnd"),
                                source="solver",
                            )
                        )

            lock = inp.locked_days.get((emp_id, iso_d))
            is_locked = bool(lock and lock.get("locked"))
            days.append(
                RosterDay(
                    id=f"rday_{emp_id}_{iso_d}",
                    rosterId=roster_id,
                    revision=revision,
                    employeeId=emp_id,
                    date=iso_d,
                    status=status,  # type: ignore[arg-type]
                    assignments=assignments,
                    totalAssignedMinutes=total_minutes,
                    dailyCapacityMinutes=capacity,
                    remainingCapacityMinutes=capacity - total_minutes,
                    locked=is_locked,
                    source="lock" if is_locked else "solver",
                )
            )
    return days


def _run_cp_sat(
    built: BuiltCpSatModel,
    timeout_seconds: float,
    num_workers: int,
    random_seed: int,
) -> tuple[cp_model.CpSolver, int, float]:
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = timeout_seconds
    solver.parameters.num_search_workers = num_workers
    solver.parameters.random_seed = random_seed
    t0 = time.perf_counter()
    cp_status = solver.solve(built.model)
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return solver, cp_status, elapsed_ms


def solve_roster(
    roster_id: str,
    revision: int,
    inp: SchedulingInput,
    *,
    timeout_seconds: float = 10.0,
    num_workers: int = 1,
    random_seed: int = 42,
) -> SolveOutput:
    """Execute strict CP-SAT solve; fall back to diagnostic model if infeasible/unknown."""
    strict_built = build_cp_sat_model(inp, diagnostic=False)
    strict_solver, strict_code, strict_ms = _run_cp_sat(
        strict_built, timeout_seconds, num_workers, random_seed
    )
    strict_status = _map_status(strict_code)

    meta = SolverMetadata(
        strictStatus=strict_status,
        diagnosticUsed=False,
        timeoutSeconds=timeout_seconds,
        numWorkers=num_workers,
        randomSeed=random_seed,
        solveMs=round(strict_ms, 2),
        numVariables=len(strict_built.model.proto.variables),
        numConstraints=strict_built.num_constraints,
        eligibleCombinations=len(strict_built.x),
        boundaryWeekWarnings=strict_built.boundary_week_warnings,
    )

    if strict_status in ("optimal", "feasible"):
        meta.objectiveValue = strict_solver.objective_value
        meta.bestBound = strict_solver.best_objective_bound
        days = _extract_days(roster_id, revision, inp, strict_built, strict_solver)
        return SolveOutput(
            solver_status=strict_status,  # type: ignore[arg-type]
            days=days,
            metadata=meta,
            diagnostic_used=False,
        )

    if strict_status == "model_invalid":
        meta.note = "Strict CP-SAT model was invalid."
        return SolveOutput(
            solver_status="model_invalid",
            days=[],
            metadata=meta,
            diagnostic_used=False,
        )

    # Diagnostic fallback: keep all employee hard constraints, allow shortfall variables
    diag_built = build_cp_sat_model(inp, diagnostic=True)
    diag_solver, diag_code, diag_ms = _run_cp_sat(
        diag_built, timeout_seconds, num_workers, random_seed
    )
    diag_status = _map_status(diag_code)
    meta.diagnosticUsed = True
    meta.diagnosticStatus = diag_status
    meta.solveMs = round(strict_ms + diag_ms, 2)
    meta.numVariables = len(diag_built.model.proto.variables)
    meta.numConstraints = diag_built.num_constraints

    if diag_status in ("optimal", "feasible"):
        meta.objectiveValue = diag_solver.objective_value
        meta.bestBound = diag_solver.best_objective_bound
        if strict_status == "unknown":
            meta.note = (
                "Strict solver hit time limit (UNKNOWN — not proof of infeasibility). "
                "Diagnostic fallback produced a partial roster for review."
            )
        else:
            meta.note = (
                "Strict solver proved coverage infeasibility. Diagnostic fallback minimized "
                "staffing shortfalls while preserving all mandatory employee constraints."
            )
        days = _extract_days(roster_id, revision, inp, diag_built, diag_solver)
        return SolveOutput(
            solver_status="partial",
            days=days,
            metadata=meta,
            diagnostic_used=True,
        )

    if diag_status == "infeasible":
        raise ContradictoryConstraintError(
            "Even the diagnostic model (with coverage shortfalls allowed) is infeasible. "
            "Check contradictory locked decisions or employee availability vs weekly-rest rules."
        )

    meta.note = f"Diagnostic solver ended with status '{diag_status}'."
    return SolveOutput(
        solver_status="unknown" if diag_status == "unknown" else "failed",
        days=[],
        metadata=meta,
        diagnostic_used=True,
    )
