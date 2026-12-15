# Conflict Detection Reference

All conflicts carry deterministic SHA-1-based IDs (`cnf_...`) scoped to `(rosterId, conflictType, key)` and distinguish `blocking: true` (hard/configuration) from `blocking: false` (soft warnings).

## Implemented Conflict Types

- `ZERO_COVERAGE` (blocking)
- `INSUFFICIENT_STAFFING` (blocking)
- `EMPLOYEE_OVER_CAPACITY` (blocking)
- `INCOMPATIBLE_ASSIGNMENTS` (blocking)
- `OVERLAPPING_FIXED_SHIFTS` (blocking)
- `INVALID_ALLOCATION` (blocking)
- `MISSING_REQUIRED_SKILL` (blocking)
- `ASSIGNMENT_ON_CLOSED_DAY` (blocking)
- `ASSIGNMENT_DURING_APPROVED_LEAVE` (blocking)
- `ASSIGNMENT_DURING_COMP_OFF` (blocking)
- `ASSIGNMENT_DURING_UNAVAILABILITY` (blocking)
- `EMPLOYEE_HOLIDAY_VIOLATION` (blocking)
- `WEEKLY_REST_VIOLATION` (blocking)
- `MISSING_EMPLOYEE_DATE` (blocking)
- `DUPLICATE_ASSIGNMENT` (blocking)
- `PREFERENCE_VIOLATION` (non-blocking warning)
- `LOCKED_DECISION_CONFLICT` / `STALE_CONFIGURATION` / `INVALID_CONFIGURATION` (enforced via explicit HTTP 400/409 guards and schema types)
