# Constraint Model & Objective Hierarchy

## Decision Variables (integer/binary only)

- `x[e, d, p] ∈ {0, 1}`: employee `e` is assigned to brand-process `p` on date `d`.
- `w[e, d] ∈ {0, 1}`: employee `e` is working (`W`) on date `d`.
- `o[e, d] ∈ {0, 1}`: employee `e` takes a weekly off (`O`) on date `d`.
- `s[d, p] ∈ [0, req]`: staffing shortfall on `(date, brandProcess)` (**diagnostic mode only**).
- `over[d, p] ≥ 0`: excess staffing above `required_staff` (soft penalty).

## Hard Constraints

1. **Status consistency**: On mandatory non-working days (`L`, `C`, `U`, `H`), `w = 0` and `o = 0`. On free days, `w + o = 1`. Assignments imply `x[e, d, p] ≤ w[e, d]`.
2. **Approved absences & holidays**: Approved `leave` (`L`), `comp_off` (`C`), `unavailable` (`U`), and employee public holiday off (`H`) exclude work assignments and are never converted to `O`. Pending/rejected leaves do not block availability.
3. **Eligibility & skills**: `x[e, d, p]` is created only for active employees with an active, effective allocation and all required skills on operating days.
4. **Daily capacity**: `∑ effortMinutes[p] · x[e, d, p] ≤ min(dailyCapacityMinutes[e], availabilityWindowMinutes[e])`.
5. **Fixed/exclusive compatibility**: Overlapping fixed shifts and `exclusiveAssignment=True` tasks enforce `x[e, d, p1] + x[e, d, p2] ≤ 1`.
6. **Weekly rest**: Complete Mon–Sun weeks require `∑ o[e, d] == weeklyOffCount[e]`. Fully unavailable weeks (all 7 days in `L/C/U/H`) are exempt. Partial boundary weeks emit explicit warnings when adjacent-month data is absent.
7. **Locked decisions**: Valid locked statuses/assignments are enforced; contradictory locks raise `ContradictoryConstraintError`.
8. **Coverage**: Distinct employees per `(d, p)`: `∑ x[e, d, p] ≥ req` (strict) or `∑ x[e, d, p] + s[d, p] ≥ req` (diagnostic).

## Objective Weights (Strict Integer Hierarchy)

| Priority | Term | Weight |
|---|---|---|
| 1 (Diagnostic only) | Staffing shortfall `s[d, p]` | `1,000,000` |
| 2 | Overstaffing `over[d, p]` | `50` |
| 3 | Backup allocation usage | `20` |
| 4 | Weekly off outside preferred weekday | `10` |
