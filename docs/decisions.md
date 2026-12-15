# Architectural Decisions Log

Finalized decisions recorded prior to Phase 00 implementation (synced with [context.md](../context.md)).

## 1. Frontend Language Constraint
- **Decision:** React.js + Vite using **JavaScript and JSX only**. No TypeScript, TSX, `tsconfig`, or Next.js.
- **Reason:** Project constraint; keeps build minimal and matches assessment scope.

## 2. Operating Calendars
- **Decision:** Support three predefined calendar presets:
  1. All 365 days, including Sundays and public holidays.
  2. Every day except public holidays.
  3. Sundays and public holidays off.
- Plus custom weekdays, date-specific overrides, and process-level calendar overrides.

## 3. Demo Workspace Isolation
- **Decision:** Use **Firebase Anonymous Authentication** in production so each anonymous visitor gets an isolated workspace bound to their Firebase UID with no manual credentials or sign-up.
- Demo reset affects only the caller's workspace.
- Local development supports isolated dev sessions without Firebase credentials; dev bypasses must never be enabled in production.

## 4. Employee Holiday Entitlement
- **Decision:** Add `holidayCalendarId` and `worksOnPublicHolidays` to the employee schema.
- Employee holiday entitlement remains independent of brand/process operating calendars.

## 5. Weekly Rest & Approved Leave
- **Decision:** Maintain one weekly off per complete Mon–Sun week by default.
- If an employee is unavailable for the **entire week** due to approved leave or other mandatory unavailability, exempt that week from the weekly-off requirement.
- Never silently convert approved leave into weekly off. Handle partially unavailable weeks and contradictory rest requirements explicitly during validation.

## 6. Assignment Time Blocks
- **Decision:** Add explicit `assignmentMode` values: `fixed` (defined time windows) and `flexible` (consumes configured `effortMinutes` within permitted working windows).
- Validate total capacity, overlapping fixed assignments, incompatible shifts, and ambiguous mixed-window combinations.

## 7. Roster Editing & Repair
- **Decision:** Support both single-cell and batch edits with revision-based optimistic concurrency control (`409` on mismatch).
- Separate `preview` and `apply` operations for localized repair; applying must revalidate against the latest revision and require manager confirmation.

## 8. Sample Scenarios
- **Decision:** Provide two selectable sample scenarios:
  1. **Feasible baseline** with sufficient eligible backup coverage.
  2. **Infeasible scenario** demonstrating unavoidable staffing shortages.

## 9. Repository Configuration
- **Decision:** Environment-configurable `REPOSITORY_BACKEND`:
  - `in_memory` for local development and automated tests (explicitly non-persistent across restarts).
  - `firestore` for production persistence (enforced by Pydantic validation when `APP_ENV=production`).
- Firebase credentials are not required for Phase 00 or local development with `in_memory`.
