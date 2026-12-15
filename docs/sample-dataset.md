# Synthetic Sample Dataset

Generated deterministically by `backend/app/services/demo_seed.py` (CLI: `backend/scripts/seed_demo.py`). All names, brands, and holidays are fictional.

## Actual Verified Counts (`feasible_baseline`)

| Metric | Value |
|---|---|
| Active Employees | **32** (`pod_a`: 11, `pod_b`: 11, `pod_c`: 10) |
| Pods / Pod Leads | **3** (leads belong to their own pods: `emp_01`, `emp_12`, `emp_23`) |
| Core Processes | **4** (`CS`, `ACC`, `NDR`, `RET`) |
| Active Brands | **25** |
| Primary Staffing Distribution (distinct primary employees per brand) | `1`: **20**, `2`: **3**, `3`: **2** |
| Single-Resource Brand Ratio | **20 / 25 = 80.0%** |
| Brand-Process Configurations | **36** (mix of `fixed` and `flexible` modes) |
| Allocations | **56** (39 primary, 17 backup) |
| Operating Calendars | **4** (`all_days`, `except_public_holidays`, `sundays_and_holidays_off`, `custom`) |
| Synthetic Public Holidays | **3** |
| Absences | **4** (3 approved: leave, comp-off, unavailable; 1 pending leave) |

## Selectable Scenarios

1. **`feasible_baseline`**: Includes cross-brand and cross-pod backup allocations with slack capacity. (Mathematical feasibility will be formally verified by the Phase 02 CP-SAT solver.)
2. **`infeasible_shortage`**: Removes backups on `brd_01` (`emp_01` on approved leave `2026-12-15`..`2026-12-17`) and creates an approved leave for `emp_20` on `2026-12-18` on `brd_24` CS (requires 2, only 1 available). Verified by `test_infeasible_scenario_has_demonstrable_staffing_shortage`.
