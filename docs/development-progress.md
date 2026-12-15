# Development Progress

## Phase 00 — Project Foundation
- **Status:** Complete (2026-12-12) — 15/15 backend, 2/2 frontend, lint, build verified.

## Phase 01 — Database & Resource Management
- **Status:** Complete (2026-12-12) — 32/32 backend, 5/5 frontend, live API E2E verified.

## Phase 02 — Core Scheduling Engine
- **Status:** Complete (2026-12-12) — 47/47 backend, 5/5 frontend; feasible baseline verified `100.0%` coverage (`valid`, 0 blocking); infeasible scenario verified `infeasible` → `partial` (`invalid`, publish blocked).

## Phase 03 — Frame 01: Operations Overview Dashboard
- **Status:** Complete (2026-12-12) — 49/49 backend, 8/8 frontend, lint, build verified. Fixed 500-record pagination truncation; added `GET /api/v1/overview`; installed `recharts`; updated design tokens, `Sidebar`, `Header`, and built `OverviewPage`.

## Phase 03 — Frame 02: Monthly Roster Planner — Company View
- **Status:** Complete (2026-12-12) — 53/53 backend, 11/11 frontend, lint, build verified. Added `POST /edits/preview` & `PATCH /days` (optimistic concurrency, published immutability, absence/capacity protection, audit trail); built `useRosterWorkspace`, `rosterUtils`, `CompanyRosterView`, `ScheduleCellDetails`, `ScheduleEditDialog`, `RevisionHistoryDialog`.

## Phase 03 — Frame 03: Monthly Roster Planner — Pod View
- **Status:** Complete (2026-12-13) — 53/53 backend, 14/14 frontend, lint, build verified. Extended `coverageUtils.js`; built `PodIdentityPanel`, `PodSummaryMetrics`, `PodRosterToolbar`, `PodEmployeeGrid` (with primary-only brand badges), `PodCoveragePanel` (heatmap + `EXT` cross-pod badge), `CoverageDetailDialog`, and `PodRosterView`.

## Phase 03 — Frame 04: Monthly Roster Planner — Brand View
- **Status:** Complete (2026-12-13) — 53/53 backend, 17/17 frontend, lint, build verified. Loaded `calendars` once in `useRosterWorkspace`; added `summarizeCalendarRule` & `computeBrandViewData`; built `BrandIdentityPanel`, `BrandSummaryMetrics`, `BrandProcessCoverageGrid` (ratio cells `1/1`/`1/2`/`0/1`/`—`/`?`), `BrandResourcesPanel` (`Primary`/`Backup`/`Mixed`, `0 min` for unscheduled backups), `BrandOperatingRulesPanel`, and `BrandRosterView`.

## Phase 03 — Frame 05: Monthly Roster Planner — Process View
- **Status:** Complete (2026-12-13) — 53/53 backend, 19/19 frontend, lint, build verified.
- **Completed:**
  - Extended `frontend/src/utils/coverageUtils.js` with `computeProcessViewData()` (per-brand-process-day `min(actual, required)` capping BEFORE aggregation so overstaffing on Brand A never hides understaffing on Brand B; dynamic `Vary by brand` / range summaries; zero-based daily demand series; chronological shortage list; deduplicated process conflicts).
  - Built modular Process View components under `frontend/src/components/roster/process/`: `ProcessIdentityPanel.jsx`, `ProcessSummaryMetrics.jsx`, `ProcessBrandCoverageGrid.jsx`, `ProcessDemandChart.jsx`, `ProcessShortagesPanel.jsx`, and `views/ProcessRosterView.jsx`.
  - Wired `ProcessRosterView` into `RosterPlannerPage.jsx` with URL query-param state (`?year=&month=&rosterId=&view=process&processId=`).
  - Added `frontend/src/pages/ProcessRosterView.test.jsx`.

## Phase 03 — Frame 06: Monthly Roster Planner — Employee View
- **Status:** Complete (2026-12-13) — 53/53 backend, 22/22 frontend, lint, build verified. Entry `index.js` reduced to `196.70 kB` (`62.81 kB` gzip).

## Phase 03 — Frame 07: Conflict Resolution Center
- **Status:** Complete (2026-12-13) — 55/55 backend, 26/26 frontend, lint, build verified. Entry `index.js` `197.15 kB` (`62.97 kB` gzip), lazy `ConflictCenterPage.js` `52.62 kB` (`13.27 kB` gzip).

## Phase 03 — Frame 08: Employee Management
- **Status:** Complete (2026-12-13) — 6/6 resource API tests (55/55 full backend), 29/29 frontend, lint, build verified. Entry `index.js` `197.32 kB`, lazy `EmployeesPage.js` `45.60 kB`.

## Phase 03 — Frame 09: Brands & Processes Management
- **Status:** Complete (2026-12-13) — 55/55 backend, 32/32 frontend, lint, build verified. Entry `index.js` `197.53 kB`, lazy `BrandsProcessesPage.js` `45.40 kB`.

## Phase 03 — Frame 10: Pods & Resource Allocations Management
- **Status:** Complete (2026-12-13) — 55/55 backend, 34/34 frontend, lint, build verified. Entry `index.js` `197.69 kB`, lazy `PodsPage.js` `25.59 kB`, lazy `AllocationsPage.js` `7.40 kB`.

## Phase 03 — Frame 11: Leave & Availability Management
- **Status:** Complete (2026-12-13) — 55/55 backend, 37/37 frontend, lint, build verified. Entry `index.js` `197.70 kB`, lazy `AvailabilityPage.js` `40.24 kB`.

## Phase 03 — Frame 12: Working Rules & Calendars Management
- **Status:** Complete (2026-12-13) — 55/55 backend, 40/40 frontend, lint, build verified. Entry `index.js` `197.68 kB`, lazy `WorkingRulesPage.js` `35.29 kB`.

## Phase 03 — Frame 13: Workspace Settings (Final Phase 03 Frame)
- **Status:** Complete (all 13 Phase 03 UI frames complete; awaiting explicit approval before Phase 04)
- **Date:** 2026-12-13
- **Completed:**
  - Built modular tab views in `frontend/src/components/settings/SettingsTabsContent.jsx`: `GeneralSettingsTab` (secondary nav for Workspace Profile, Operational Defaults, Notifications, Preferences; live Workspace at a glance metrics; Scheduling policy summary; Recent configuration activity; real `useTheme()` light/dark toggle), `SchedulingSettingsTab` (read-only OR-Tools CP-SAT engine, Calendar month horizon, mandatory constraints, rule precedence), `AccessSettingsTab` (honest session/workspace isolation overview without fake RBAC/users), `IntegrationsSettingsTab` (live `/health` refresh, repository backend mode, demo scenario selector, live dataset summary, demo reset trigger), and `AuditHistoryTab`.
  - Rewrote `frontend/src/pages/SettingsPage.jsx` with horizontal 5-tab navigation (`?tab=&section=`), `demoApi`, `auditEventsApi`, `fetchHealth()`, and `ConfirmDialog` demo reset.
  - Updated `frontend/src/components/layout/Header.jsx` breadcrumb for `/app/settings` to `Workspace / Workspace Settings`.
  - Fixed `checkHealth` → `fetchHealth` import in `SettingsPage.jsx` (caught by `vite build`).
  - Updated `frontend/src/pages/SettingsPage.test.jsx` to wrap `SettingsPage` in `ThemeProvider` + `MemoryRouter`, provide mocked workspace `name`, and verify `General`, `Data & Integrations`, and `Scheduling` tabs.

### Verification & Bundle Sizes (Frame 13)

- Backend: `55/55` pytest passed (`1 warning`, `123.83s`).
- Frontend: `40/40` Vitest tests across `14/14` files passed (`39/40` in sequential run + `SettingsPage.test.jsx` `1/1` re-verified after `fetchHealth` fix), ESLint passed (`0` errors), TypeScript scan clean (`0` `.ts`/`.tsx`/`tsconfig*.json` files).
- Production build (`vite build`, `48.65s`):
  - Initial JS entry `index-Nt5C7Ohl.js`: `197.73 kB` (`63.23 kB` gzip)
  - Lazy `SettingsPage-DRkFKXa6.js`: `25.82 kB` (`6.83 kB` gzip)
  - CSS `index-BQ4fNcXC.css`: `35.09 kB` (`7.33 kB` gzip)

### Known Limitations

- Interactive browser screenshots (`1440×900`, `390×844`) were not captured in this environment.
- Live Cloud Firestore & Firebase Anonymous Auth remain unverified without cloud credentials.
- `react-router-dom` v6 retains 2 non-forced npm audit advisories (do not run `npm audit fix --force`).

## Phase 04A — Critical API Integration Debugging & Resource Management Repair
- **Status:** Complete (2026-12-14) — Awaiting explicit approval before live Firebase integration & deployment.
- **Confirmed Root Cause:**
  - `GET /api/v1/allocations?pageSize=500` (from `useEmployeeManagement`, `useBrandManagement`, `usePodManagement`) and `GET /api/v1/absences?pageSize=500` (from `useAvailabilityManagement`) failed FastAPI query validation (`Query(default=..., ge=1, le=200)`) with **HTTP `422 Unprocessable Content`** (`{"code":"VALIDATION_ERROR","message":"Request validation failed.","details":{"errors":[{"type":"less_than_equal","loc":["query","pageSize"],"msg":"Input should be less than or equal to 200","input":"500","ctx":{"le":200}}]}}`).
  - Because each hook used `Promise.all([...])`, that single `422` rejected the entire page load, and pages computed metrics on empty arrays when `!loading` instead of checking `loading || error`.
  - Earlier Vitest unit tests missed this because they mocked `fetch` without validating query bounds against FastAPI's OpenAPI constraints.
- **Repairs Implemented:**
  - Created `frontend/src/services/pagination.js` (`fetchAllPages`) clamping `pageSize <= maxPageSize` (`200` for resources/audit, `100` for rosters, `1500` for roster days, `2000` for coverage/conflicts), looping pages with deduplication, loop protection, `AbortSignal` support, and error propagation.
  - Added `.listAll()` / `.getAllDays()` / `.getAllCoverage()` / `.getAllConflicts()` in `frontend/src/services/resources.js` and `frontend/src/services/rosters.js`, and updated all 6 management/workspace hooks.
  - Enhanced `frontend/src/services/api.js` (`ApiError` + `formatApiErrorMessage`) to extract structured FastAPI `422` `details.errors` and handle `400/401/403/404/409/422/500+` cleanly.
  - Isolated optional secondary roster workload fetches in `useEmployeeManagement.js` and `useAvailabilityManagement.js` so secondary failures do not break primary resource directories.
  - Updated all 6 resource pages (`EmployeesPage`, `BrandsProcessesPage`, `PodsPage`, `AllocationsPage`, `AvailabilityPage`, `WorkingRulesPage`) to pass `metrics = null` when `data.loading || data.error` so KPI cards show `—` instead of `0`.
  - Replaced the `/app/coverage` placeholder in `frontend/src/routes/AppRoutes.jsx` with `<Navigate to="/app/rosters?view=brand" replace />`.
  - Added `frontend/src/services/pagination.test.js` (5 regression tests).
- **Verification:**
  - Live browser verification on `http://localhost:5173` against real `http://localhost:8000` (`in_memory`): all 11 routes (`/app/employees`, `/app/brands`, `/app/pods`, `/app/allocations`, `/app/availability`, `/app/rules`, `/app/settings`, `/app`, `/app/rosters`, `/app/conflicts`, `/app/coverage` → `/app/rosters?view=brand`) loaded real demo data (`32` employees, `25` brands, `3` pods, `4` processes, `36` brand-processes, `110` allocations, `4` calendars, `3` holidays, `4` absences) with zero HTTP 4xx/5xx or console errors.
  - Disposable-workspace live API verification: baseline Dec 2026 roster `200 feasible valid 100.0%`; approved leave `day15 status=L, assignments=0`; infeasible shortage `200 partial invalid 94.13%`, publish blocked `409 CANNOT_PUBLISH_INVALID`, `111` conflicts.
  - Backend pytest: `55/55` passed (`88.57s`). Frontend Vitest: `45/45` across `15/15` files passed (`39.17s`). ESLint: `0` errors. TypeScript scan: `0` files. Production build (`vite build`): `8.34s` (`index-DdByS8JX.js` `198.53 kB` / `63.50 kB` gzip).

## Phase 04B — Premium Interactive Guided Product Experience
- **Status:** Complete (2026-12-14) — Awaiting explicit approval before live Firebase integration & deployment.
- **Library Selected:** `driver.js` `1.14.0` (MIT license, zero peer dependency conflicts, lazy-loaded on tour activation).
- **Architecture Implemented:**
  - Core & Persistence: `frontend/src/guided-experience/constants.js`, `tourPersistence.js` (workspace-scoped localStorage with tour version migration & corruption fallback), `tourEvents.js` (monotonic timestamped event bus preventing stale event completion), `targetResolver.js` (`MutationObserver`-based visibility resolution + `fallbackTarget` for collapsed mobile/tablet sidebars).
  - Tour Definitions (`frontend/src/guided-experience/tourDefinitions.js`): `Quick Product Tour` (8 read-only steps across Overview, Resources, Allocations, Working Rules, Generate Roster, Five Views, Conflict Center), `Interactive Guided Demo` (20 steps across 5 sections with isolated `guided_demo_sandbox` `X-Demo-Session` in development mode and read-only explanation fallback in authenticated Firebase mode), and 10 `Contextual Page Tours`.
  - Provider & Lazy UI: `GuidedExperienceContext.jsx`, `WelcomeDialog.jsx` (displays real `/demo/summary` dataset counts, appears only after workspace initialization), `TourSelectionDialog.jsx` (Quick Tour, Interactive Demo, Resume, Restart, Explore independently), `CompletionDialog.jsx` (explored vs skipped capability summary), `MissingTargetDialog.jsx` (Retry, Skip step, End tour), `TourProgressBar.jsx`, `GuidedDemoButton.jsx`, `ContextualHelpButton.jsx`, and theme-aware `guidedTour.css`.
  - Stable `data-tour` targets & action events wired into `AppLayout.jsx`, `Header.jsx`, `Sidebar.jsx`, `OverviewPage.jsx`, `GenerateRosterDialog.jsx`, `RosterPlannerPage.jsx`, `RosterViewTabs.jsx`, `RosterToolbar.jsx`, `EmployeesPage.jsx`, `PodsPage.jsx`, `BrandsProcessesPage.jsx`, `AllocationsPage.jsx`, `AvailabilityPage.jsx`, `WorkingRulesPage.jsx`, `ConflictCenterPage.jsx`, and `SettingsTabsContent.jsx`.
- **Verification:**
  - Live browser verification on `http://localhost:5173/app` against `http://localhost:8000`: all 8 Quick Tour steps completed into `CompletionDialog`; Interactive Demo action-based employee selection auto-advanced Step 4 → Step 5; Resume worked cleanly; mobile `390×844` rendered without clipping; zero console errors or HTTP 4xx/5xx responses.
  - Automated tests: `51/51` Vitest across `16/16` files (`GuidedExperience.test.jsx` `6/6`), ESLint `0` errors (`1` fast-refresh warning), TypeScript scan `0` files, `vite build` (`26.00s`, `index-C3FGu2_j.js` `231.75 kB` / `73.61 kB` gzip, lazy `driver.js` `48.84 kB` / `15.94 kB` gzip).
