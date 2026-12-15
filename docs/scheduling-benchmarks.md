# Scheduling Benchmarks (Actual Measured Results)

Measured locally on Windows 11, Python 3.14.7, OR-Tools `9.15.6755`, single-worker deterministic mode (`num_workers=1`, `random_seed=42`, `timeout_seconds=10.0`), December 2026 (31 days, 32 employees, 25 brands, 36 brand-processes).

| Metric | `feasible_baseline` | `infeasible_shortage` |
|---|---|---|
| Strict solver status | `feasible` | `infeasible` (proven) |
| Diagnostic fallback used | `false` | `true` (`optimal`) |
| Final `solverStatus` | `feasible` | `partial` |
| Independent validator `isValid` | **`true`** | **`false`** |
| Coverage % | **`100.0%`** | `94.13%` |
| Staffing shortfall | **`0`** | `66` |
| Blocking conflicts | **`0`** | `66` |
| Soft preference warnings | `34` | `45` |
| Eligible assignment variables `x` | `3,156` | `1,205` |
| Total CP-SAT variables | `6,178` | `5,254` |
| Total CP-SAT constraints | `7,323` | `5,300` |
| Objective value | `2,560.0` | `66,000,550.0` |
| Input preparation time | `17.9 ms` | `30.4 ms` |
| Solver execution time | `10,021.49 ms` | `299.29 ms` |
| Independent validation time | `1,385.0 ms` | `1,595.8 ms` |

> Note: `feasible_baseline` found a 100%-covered, validator-approved feasible solution within the 10-second deterministic single-worker limit, but did not finish proving global optimality of soft-preference weights inside 10s. It is accurately reported as `feasible` (not `optimal`).
