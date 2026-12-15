"""Pure OR-Tools CP-SAT optimization model builder for RosterIQ.

Decision variables (integer/binary only, no floats):
  x[e, d, p] in {0, 1}   Employee e assigned to brand process p on date d
  w[e, d]    in {0, 1}   Employee e is working on date d
  o[e, d]    in {0, 1}   Employee e takes weekly off on date d
  s[d, p]    in [0, req] Staffing shortfall on (date d, bp p) [diagnostic mode only]
  over[d, p] >= 0        Excess staffing above required_staff (soft penalty)

Objective weights (strict integer hierarchy):
  Diagnostic shortfall:       1_000_000 per missing staffing unit (dominates all secondary terms)
  Overstaffing:                      50 per excess assigned employee above required_staff
  Backup allocation usage:           20 per backup assignment (prefers primary employees)
  Preferred off-day violation:       10 per weekly off outside preferredWeeklyOffDays
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from typing import Any

from ortools.sat.python import cp_model

from app.scheduling.eligibility import (
    assignments_are_incompatible,
    employee_satisfies_skills,
    get_preferred_allocation,
)
from app.scheduling.exceptions import ContradictoryConstraintError
from app.scheduling.input_builder import SchedulingInput

WEIGHT_SHORTFALL = 1_000_000
WEIGHT_OVERSTAFF = 50
WEIGHT_BACKUP = 20
WEIGHT_OFF_PREF = 10


@dataclass
class BuiltCpSatModel:
    model: cp_model.CpModel
    x: dict[tuple[str, str, str], cp_model.IntVar]
    w: dict[tuple[str, str], cp_model.IntVar]
    o: dict[tuple[str, str], cp_model.IntVar]
    shortfalls: dict[tuple[str, str], cp_model.IntVar]
    eligible_allocations: dict[tuple[str, str, str], dict[str, Any]]
    num_constraints: int
    boundary_week_warnings: list[str] = field(default_factory=list)


def build_cp_sat_model(
    inp: SchedulingInput,
    *,
    diagnostic: bool = False,
) -> BuiltCpSatModel:
    """Build a pure CP-SAT model from SchedulingInput."""
    model = cp_model.CpModel()
    x: dict[tuple[str, str, str], cp_model.IntVar] = {}
    w: dict[tuple[str, str], cp_model.IntVar] = {}
    o: dict[tuple[str, str], cp_model.IntVar] = {}
    shortfalls: dict[tuple[str, str], cp_model.IntVar] = {}
    eligible_allocations: dict[tuple[str, str, str], dict[str, Any]] = {}
    boundary_warnings: list[str] = []

    if inp.partial_boundary_weeks:
        for wk in inp.partial_boundary_weeks:
            boundary_warnings.append(
                f"Partial boundary week {wk[0]}..{wk[-1]} ({len(wk)} days): weekly rest "
                "is enforced only on complete Monday–Sunday weeks without adjacent-month data."
            )

    # 1. Employee-day status variables w[e, d] and o[e, d]
    for emp in inp.employees:
        emp_id = emp["id"]
        for iso_d in inp.dates:
            fixed_status = inp.fixed_day_status.get((emp_id, iso_d))
            w_var = model.new_bool_var(f"w_{emp_id}_{iso_d}")
            o_var = model.new_bool_var(f"o_{emp_id}_{iso_d}")
            w[(emp_id, iso_d)] = w_var
            o[(emp_id, iso_d)] = o_var

            if fixed_status is not None:
                # L, C, U, or H: cannot work and cannot be silently turned into weekly off O
                model.add(w_var == 0)
                model.add(o_var == 0)
            else:
                model.add(w_var + o_var == 1)

            # Locked status constraints
            lock = inp.locked_days.get((emp_id, iso_d))
            if lock and lock.get("locked"):
                locked_status = lock.get("status")
                if fixed_status is not None and locked_status in ("W", "O"):
                    raise ContradictoryConstraintError(
                        f"Locked decision for employee '{emp_id}' on {iso_d} ({locked_status}) "
                        f"contradicts mandatory status '{fixed_status}'."
                    )
                if locked_status == "W":
                    model.add(w_var == 1)
                elif locked_status == "O":
                    model.add(o_var == 1)

    # 2. Eligible assignment variables x[e, d, p]
    for iso_d in inp.dates:
        for bp in inp.brand_processes:
            bp_id = bp["id"]
            demand = inp.demands[(iso_d, bp_id)]
            if not demand.is_operating or demand.required_staff <= 0:
                continue

            for emp in inp.employees:
                emp_id = emp["id"]
                if (emp_id, iso_d) in inp.fixed_day_status:
                    continue
                if not employee_satisfies_skills(emp, bp):
                    continue
                alc = get_preferred_allocation(emp_id, bp_id, iso_d, inp.allocations)
                if alc is None:
                    continue

                var = model.new_bool_var(f"x_{emp_id}_{iso_d}_{bp_id}")
                x[(emp_id, iso_d, bp_id)] = var
                eligible_allocations[(emp_id, iso_d, bp_id)] = alc

                # Assignment implies working status
                model.add(var <= w[(emp_id, iso_d)])

    # 3. Preserve valid locked assignments
    for (emp_id, iso_d), lock in inp.locked_days.items():
        if not lock.get("locked"):
            continue
        locked_bp_ids = {
            a.get("brandProcessId") for a in (lock.get("assignments") or []) if a.get("brandProcessId")
        }
        for bp_id in locked_bp_ids:
            if (emp_id, iso_d, bp_id) not in x:
                raise ContradictoryConstraintError(
                    f"Locked assignment for employee '{emp_id}' on {iso_d} to '{bp_id}' "
                    "is ineligible, closed, or conflicts with mandatory unavailability."
                )
            model.add(x[(emp_id, iso_d, bp_id)] == 1)

    # 4. Daily capacity & fixed/exclusive shift compatibility
    for emp in inp.employees:
        emp_id = emp["id"]
        capacity = int(emp.get("dailyCapacityMinutes", 480))
        windows = emp.get("availabilityWindows") or [{"start": "09:00", "end": "18:00"}]
        from app.utils.time_utils import parse_time_minutes

        window_minutes = sum(
            parse_time_minutes(win["end"]) - parse_time_minutes(win["start"]) for win in windows
        )
        effective_capacity = min(capacity, window_minutes)

        for iso_d in inp.dates:
            emp_day_bps = [
                bp_id
                for (e, d, bp_id) in x.keys()
                if e == emp_id and d == iso_d
            ]
            if not emp_day_bps:
                continue

            model.add(
                sum(
                    int(inp.brand_processes_by_id[bp_id].get("effortMinutes", 0))
                    * x[(emp_id, iso_d, bp_id)]
                    for bp_id in emp_day_bps
                )
                <= effective_capacity
            )

            # Pairwise incompatibility (overlapping fixed shifts or exclusiveAssignment)
            for i in range(len(emp_day_bps)):
                bp_a = inp.brand_processes_by_id[emp_day_bps[i]]
                for j in range(i + 1, len(emp_day_bps)):
                    bp_b = inp.brand_processes_by_id[emp_day_bps[j]]
                    incompatible, _ = assignments_are_incompatible(bp_a, bp_b)
                    if incompatible:
                        model.add(
                            x[(emp_id, iso_d, emp_day_bps[i])]
                            + x[(emp_id, iso_d, emp_day_bps[j])]
                            <= 1
                        )

    # 5. Weekly rest constraints on complete Monday–Sunday weeks
    for emp in inp.employees:
        emp_id = emp["id"]
        weekly_off_count = int(emp.get("weeklyOffCount", 1))
        if weekly_off_count <= 0:
            continue

        for week_days in inp.weeks:
            free_days = [d for d in week_days if (emp_id, d) not in inp.fixed_day_status]
            # Full-week mandatory unavailability is exempt from weekly-off requirement
            if len(free_days) == 0:
                continue
            if len(free_days) < weekly_off_count:
                raise ContradictoryConstraintError(
                    f"Employee '{emp_id}' requires {weekly_off_count} weekly off(s) during "
                    f"{week_days[0]}..{week_days[-1]} but only has {len(free_days)} free day(s) "
                    "outside approved absences/holidays."
                )
            model.add(sum(o[(emp_id, d)] for d in free_days) == weekly_off_count)

    # 6. Process-day minimum staffing coverage + objective terms
    obj_terms: list[Any] = []

    for iso_d in inp.dates:
        for bp in inp.brand_processes:
            bp_id = bp["id"]
            demand = inp.demands[(iso_d, bp_id)]
            if not demand.is_operating or demand.required_staff <= 0:
                continue

            req = demand.required_staff
            assigned_vars = [
                x[(e["id"], iso_d, bp_id)]
                for e in inp.employees
                if (e["id"], iso_d, bp_id) in x
            ]

            if diagnostic:
                s_var = model.new_int_var(0, req, f"s_{iso_d}_{bp_id}")
                shortfalls[(iso_d, bp_id)] = s_var
                model.add(sum(assigned_vars) + s_var >= req)
                obj_terms.append(WEIGHT_SHORTFALL * s_var)
            else:
                model.add(sum(assigned_vars) >= req)

            if assigned_vars:
                over_var = model.new_int_var(0, len(assigned_vars), f"over_{iso_d}_{bp_id}")
                model.add(over_var >= sum(assigned_vars) - req)
                obj_terms.append(WEIGHT_OVERSTAFF * over_var)

    # Soft penalties: prefer primary allocations and preferred weekly off weekdays
    for (emp_id, iso_d, bp_id), var in x.items():
        if eligible_allocations[(emp_id, iso_d, bp_id)].get("allocationType") == "backup":
            obj_terms.append(WEIGHT_BACKUP * var)

    for emp in inp.employees:
        emp_id = emp["id"]
        pref_days = set(emp.get("preferredWeeklyOffDays") or [])
        if not pref_days:
            continue
        for iso_d in inp.dates:
            if (emp_id, iso_d) in inp.fixed_day_status:
                continue
            if date.fromisoformat(iso_d).weekday() not in pref_days:
                obj_terms.append(WEIGHT_OFF_PREF * o[(emp_id, iso_d)])

    model.minimize(sum(obj_terms) if obj_terms else 0)

    return BuiltCpSatModel(
        model=model,
        x=x,
        w=w,
        o=o,
        shortfalls=shortfalls,
        eligible_allocations=eligible_allocations,
        num_constraints=len(model.proto.constraints),
        boundary_week_warnings=boundary_warnings,
    )
