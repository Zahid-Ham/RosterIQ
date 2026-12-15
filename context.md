# RosterIQ — Master Project Context

> Smart Roster & Workforce Management System | Datastraw Tech Internship Assessment
> Tagline: Right people. Right coverage. Every day.

## 1. Instructions for the development agent

Read this entire file before modifying the repository. Treat it as the project specification. Inspect existing code before each phase; preserve working functionality. Implement one phase at a time, run tests and builds, and report changed files, commands, results and remaining issues. Do not claim a feature works without verification. Do not substitute mock interactions for working functionality. Never commit secrets. Update the README and this context when architectural decisions change. Prioritize correctness over visual polish and optional AI features.

## 2. Assessment and product objective

Datastraw manages customer experience and operations for multiple D2C brands. Employees belong to operational pods and may handle Customer Support (CS), Abandoned Cart Conversions (ACC), Non-Delivery Report management (NDR), retention or other processes. Approximately 80% of brands have one dedicated employee; others generally have two or three. Different processes have different operating calendars and minimum staffing requirements.

Build a publicly accessible browser application that lets an operations manager configure resources, generate monthly rosters, validate coverage, edit schedules, and respond to changes without rebuilding the roster manually. A calendar alone is not sufficient. The assessment gives four days for submission and estimates 1.5–2 days of focused work. AI-assisted development is permitted; an LLM is not required.

Source: supplied `AI_Internship Assessment.pdf`, sections 1–10. The architecture and assumptions below are proposed implementation decisions, not additional requirements from Datastraw.

## 3. Technology stack

| Layer | Choice |
|---|---|
| Frontend | React.js + Vite, JavaScript and JSX ONLY |
| Styling | Tailwind CSS and custom CSS |
| Routing / icons / charts | React Router DOM / Lucide React / Recharts |
| Backend | Python + FastAPI, Pydantic |
| Solver | Google OR-Tools CP-SAT |
| Persistence | Firebase Firestore, accessed through backend Firebase Admin SDK |
| Authentication | Firebase Authentication; backend verifies ID tokens |
| Optional AI | Groq API, server-side only, explanations only |
| Deployment | Vercel frontend, Render backend |
| Development | Antigravity, Git/GitHub |

No TypeScript, TSX, tsconfig or Next.js. Use JavaScript modules. Keep dependencies minimal. Authentication is a proposed feature, not an assessment requirement. Do not let it block evaluator access: use **Firebase Anonymous Authentication** for the production public demo so each anonymous visitor receives an isolated workspace bound to their Firebase UID without entering credentials or creating an account manually. Demo reset affects only the caller's workspace. During local development, support isolated development sessions without requiring Firebase credentials; development auth bypasses must never be enabled in production. Verify hosting quotas and current deployment constraints before release.

## 4. Scope and acceptance requirements

- Manage employees, brands, processes, pods, pod leads and many-to-many allocations through UI; no source changes for routine configuration.
- Support 30+ employees, realistic single-resource and multi-resource brands, shared processes and cross-brand assignments.
- Configure operating calendars using three predefined presets (**all 365 days including Sundays and public holidays**; **every day except public holidays**; **Sundays and public holidays off**), plus **custom weekdays**, **date-specific overrides**, and **process-level calendar overrides**. Allow different process rules within a brand and day-specific minimum staffing.
- Configure employee availability, weekly offs, preferred off days, approved planned leave, approved comp-offs and public holidays separately from client calendars.
- Generate a monthly roster for all employees; display working/off status and actual process coverage per required date.
- Detect zero coverage, insufficient staffing, incompatible assignments, leave/off conflicts, multi-brand impact and preference violations. Explain infeasibility explicitly.
- Provide company, pod, brand, process and employee views of the same persisted roster.
- Allow manual schedule and allocation changes with validation; demonstrate a post-generation availability change and possible resolution.
- Optional after core: backup recommendations, fair offs, localized repair, CSV export, AI explanations, approvals, notifications and alternative plans.

## 5. Domain model and Firestore schema

All documents use stable IDs, workspaceId (or workspace-scoped paths), createdAt, updatedAt where applicable. Use ISO local dates YYYY-MM-DD, IANA timezone Asia/Kolkata by default, integer minutes for time and capacity. Use references by ID rather than duplicating mutable names. Archive referenced records instead of destructive deletion. Validate references and unique logical keys in the backend.

| Collection | Key fields |
|---|---|
| workspaces | name, timezone, demo flag |
| users | authUid, role, workspace membership |
| pods | name, leadEmployeeId, active |
| employees | name, email, podId, active, skills/processIds, dailyCapacityMinutes, weeklyOffCount, preferredOffWeekdays, availabilityWindows, holidayCalendarId, worksOnPublicHolidays |
| brands | name, podId, active, defaultCalendarId |
| processes | name, code, active |
| brandProcesses | brandId, processId, calendarId, defaultMinStaff, weekdayMinStaff, dateOverrides, shiftStart, shiftEnd, effortMinutes, exclusive, assignmentMode (fixed/flexible) |
| allocations | employeeId, brandProcessId, kind (primary/backup), effectiveFrom, effectiveTo, active |
| calendars | name, operatingWeekdays, operatesOnPublicHolidays, dateOverrides |
| holidays | date, name, calendarScope |
| absences | employeeId, startDate, endDate, type (leave/comp_off/unavailable), status, reason |
| rosters | month, status, revision, solverStatus, inputSnapshot, generatedAt, metrics |
| rosterDays | rosterId, employeeId, date, status, assignments, locked, revision |
| conflicts | rosterId, date, brandProcessId, employeeIds, code, severity, required, actual, explanation, resolutionStatus |
| auditEvents | rosterId, actorId, action, before, after, timestamp |

Store roster days in separate documents or subcollections, not one unbounded document. Use batch writes within Firestore limits; use revision checks and atomic publication of a completed version to prevent partially written rosters from becoming active. Snapshot input rules for reproducibility; mark affected rosters stale after relevant configuration changes and revalidate against current inputs before publishing. Derive coverage from actual scheduled assignments, not merely eligibility or working status.

### Relationships

Pod 1:N employees; pod 1:N brands; brand N:M process types through brandProcesses; employee N:M brandProcesses through allocations. Pod lead is an employee reference. Backup eligibility is explicit and does not imply an actual assignment. A brand process is the unit of coverage.

## 6. Sample dataset

Seed fictional, reproducible data: 32 employees, 25 brands, 3 pods (11/11/10 employees), 3 leads selected from those employees, 4 process types (CS, ACC, NDR, retention). Exactly 20 brands have one primary employee, three have two, two have three: 20/25 = 80% single-resource brands. Use 32 distinct primary employees across these brands (20+6+6). Include secondary cross-brand allocations and eligible backups without changing the primary staffing distribution. Some multi-resource brands have separate processes, others share a process with minimum staffing 2. Include different off preferences, approved leave, comp-off, public holidays and all three predefined calendar presets (plus custom overrides). Provide **two selectable sample scenarios**: (1) a **feasible baseline** with sufficient eligible backup capacity, and (2) an **infeasible scenario** demonstrating unavoidable staffing shortages (no eligible backup). Clearly label synthetic holidays and data. Seed idempotently; do not overwrite user data unexpectedly.

## 7. Scheduling assumptions (document and expose configuration)

- Day-level roster with optional same-day shift windows; no overnight shifts in MVP. Reject unsupported overnight inputs clearly.
- Default employee capacity 480 minutes/day; configurable. Add explicit assignment modes on `brandProcesses`: **`fixed`** (defined start/end time windows that must not overlap when incompatible/exclusive) and **`flexible`** (consumes configured `effortMinutes` within permitted working windows). Validate total capacity, overlapping fixed assignments, incompatible shifts, and ambiguous mixed-window combinations rather than assuming an employee can cover unlimited processes simultaneously. Document this capacity model.
- Default one weekly off per complete Monday–Sunday week; configurable. Required weekly rest is hard, preferred weekday is soft. If an employee is unavailable for the **entire week** due to approved leave or other mandatory unavailability, exempt that week from the weekly-off requirement. Do not silently convert approved leave into weekly off. Handle partially unavailable weeks and contradictory rest requirements explicitly during validation. Define boundary handling: use adjacent-month roster data where available; otherwise enforce full weeks and explicitly warn that partial boundary weeks require review. Avoid double-counting leave and comp-off.
- Approved leave/comp-off and unavailability are hard exclusions. Pending requests do not automatically alter roster. Employee holiday entitlement (`holidayCalendarId`, `worksOnPublicHolidays`) is independent of brand and process operating calendars; holiday work is allowed only when employee availability permits it. Comp-off entitlement accrual/payroll is out of scope; approved comp-offs are inputs.
- Calendar precedence: explicit date override > holiday rule > weekday rule. Minimum staffing precedence: date override > weekday override > default. Closed process has zero demand; no assignment required. Brand default calendar is inherited unless overridden by process.
- Primary and backup allocations have effective dates. Only active, eligible, available employees can be assigned. Cross-pod backups require explicit eligibility; no automatic unqualified substitution.
- Manager may lock assignments; invalid locks are reported, not silently ignored. No approved absence is canceled automatically.

## 8. Scheduling engine design

### Variables and constraints

For employee e, date d, brand process p: binary x[e,d,p] indicates actual assignment; w[e,d] indicates working; o[e,d] indicates weekly off. Model only eligible combinations to keep solver small. If time blocks are needed, represent explicit fixed blocks or compatible flexible capacity as described above.

Hard constraints: x implies w; unavailable or approved absence implies no work/assignment; off implies no work; required weekly rest; eligibility and effective dates; daily capacity sum of effort <= employee capacity; incompatible/exclusive shift pairs cannot both be assigned; closed process has no assignment; locked valid decisions preserved. Coverage counts distinct employees per process/date and requires sum(x) >= minStaff. An employee can cover multiple compatible processes but cannot count twice for one process.

### Generation and infeasibility

1. Load and validate configuration; expand month dates and operating calendars into daily demands.
2. Build availability, absences, eligible allocations and capacity constraints.
3. Attempt strict CP-SAT model with coverage as a hard constraint. Optimize preferences, fairness and unnecessary backup usage only after hard constraints are satisfied.
4. If strict model is infeasible, run a diagnostic model with nonnegative coverage-shortfall variables; retain all employee safety/availability/eligibility/rest constraints. Minimize total shortfall first, then preference and fairness penalties. Use sequential objectives or provably dominating weights. Label result PARTIAL/INVALID, never valid or publishable.
5. If even diagnostic model is infeasible (e.g. contradictory locks), report configuration conflict and require human action. Distinguish INFEASIBLE from UNKNOWN/time limit; a timeout is not proof of infeasibility. A feasible incumbent may be shown as such after independent validation.
6. Independently validate the generated assignments; persist draft, conflicts, metrics and solver status. Never publish invalid or stale roster.

Use configurable time limit (e.g. 10 seconds per solve initially), deterministic seed and reproducible test settings. Do not claim optimality unless solver reports OPTIMAL. Run blocking solver work outside async event loop. No LLM in the scheduling or validation path.

### Independent validator

Recompute from persisted roster and rules: daily operating demand, distinct assigned available employees, assignment eligibility, shift/capacity conflicts, weekly rest, absence violations and preferences. Return structured conflicts with date, impacted process, employee IDs, required/actual, severity and actionable explanation. Mandatory violations block publication; preference warnings do not. Report coverage as sum(min(actual, required))/sum(required), plus fully covered process-days and uncovered process-days; handle zero demand explicitly (N/A). Do not confuse working headcount with assigned coverage.

### Changes and repair

On approved leave or manual edit, identify affected employee/date and all related process assignments, including cross-brand work. Remove invalid assignments from proposed draft or flag them for correction; preserve published history. Revalidate affected dates and related weekly rest, and run full validation before publication. Recommend eligible backups ranked by availability, remaining capacity, compatible shifts, skills, pod proximity and minimal disruption. Show reasons and rejected candidates. Apply only on manager confirmation. Optional local repair locks unaffected decisions; if infeasible, offer broader regeneration explicitly. Never silently replace an entire roster or override approved leave.

## 9. Backend API contract

Prefix `/api/v1`; JSON; Pydantic request/response schemas; consistent error shape `{code,message,details}`. Use 400/422 for invalid input, 401/403 for auth, 404 for missing records, 409 for revision conflicts. All reads/writes scoped to authorized workspace.

| Method/path | Purpose |
|---|---|
| GET /health | Health check |
| GET/POST /employees, /pods, /brands, /processes, /brand-processes, /allocations, /calendars, /holidays, /absences | List/create configuration |
| GET/PATCH/DELETE /{resource}/{id} | Detail/update/archive or remove safely |
| POST /rosters/generate | Generate draft for month YYYY-MM |
| GET /rosters | List versions/months |
| GET /rosters/{id} | Metadata, metrics and status |
| GET /rosters/{id}/days | Filter by date, employee, pod, brand, process |
| GET /rosters/{id}/coverage | Daily brand-process demand and actual staffing |
| GET /rosters/{id}/conflicts | Structured conflicts |
| PATCH /rosters/{id}/days | Single-cell or batch manual edits with expected revision (optimistic concurrency); validate and return impact |
| POST /rosters/{id}/validate | Recompute validation |
| POST /rosters/{id}/repair | Separate preview and apply operations for localized repair; applying revalidates the latest revision and requires manager confirmation |
| GET /rosters/{id}/backup-candidates | Eligible alternatives for conflict |
| POST /rosters/{id}/publish | Publish only validated current revision |
| GET /rosters/{id}/export | Optional CSV export |
| POST /demo/reset | Reset only caller's isolated demo workspace |

If generation exceeds hosting request timeout, introduce job status polling; otherwise keep synchronous API simple. Avoid unnecessary microservices.

## 10. Frontend and UI direction

Build a professional operations workspace, not a generic AI SaaS landing page. React JavaScript only. Default light theme; optional dark mode with consistent tokens. Use restrained neutral palette, deep green/teal accent, semantic amber/red/green statuses with text/icons, compact tables, readable typography, consistent spacing, accessible contrast and focus states. No neon, excessive gradients, glassmorphism, floating blobs, oversized cards, decorative clutter or gratuitous animation. Prioritize desktop roster usability and responsive mobile summaries. Do not rely on color alone. Use accessible dialogs, keyboard navigation and meaningful empty/loading/error states.

### Routes and functionality

| Route | Screen |
|---|---|
| / | Redirect to workspace or minimal product intro (optional) |
| /login | Optional authenticated manager access and demo entry |
| /app | Overview: actual coverage, employees, brands, conflicts, recent changes, generate CTA |
| /app/employees | Search/filter, CRUD, skills, availability and weekly-off settings |
| /app/brands | Brand list and process-level calendar/minimum staffing editor |
| /app/pods | Pod leads, members and allocation management |
| /app/allocations | Primary/backup assignments, effective dates and capacity |
| /app/availability | Leaves, comp-offs, holiday calendar and approvals |
| /app/rules | Operating calendar and staffing rule management |
| /app/rosters | Month picker, generation, version status, five views, editing and validation |
| /app/conflicts | Severity/date/pod filters, conflict detail, impact and backup actions |
| /app/settings | Workspace settings and demo reset |

Roster grid: sticky employee column and date header, horizontal scroll, weekends/holidays indicated, compact W/O/L/C/H/U statuses with legend and accessible labels. H means employee holiday off, not merely a client closure; U means unavailable. Brand/process views show required vs actual per date. Clicking a cell opens details and editable assignments; show validation impact before committing consequential changes. Draft/published status and stale warnings must be visible. Provide search and filters without creating separate inconsistent roster copies. Use real API data, no fabricated dashboard metrics.

## 11. Suggested repository structure

```text
rosteriq/
  context.md
  README.md
  .gitignore
  frontend/
    .env.example
    package.json
    src/
      main.jsx
      App.jsx
      routes/
      layouts/
      components/
      features/{employees,brands,pods,allocations,availability,rosters,conflicts}/
      pages/
      context/
      services/api.js
      styles/
      utils/
  backend/
    .env.example
    requirements.txt
    app/
      main.py
      config.py
      auth.py
      schemas/
      routers/
      repositories/
      services/
      scheduling/{calendar.py,model.py,solver.py,validator.py,repair.py}
    scripts/seed.py
    tests/
  docs/approach.md
```

Use environment-configurable repository implementations (`REPOSITORY_BACKEND=in_memory` for local development and automated tests, clearly marked non-persistent across server restarts; `REPOSITORY_BACKEND=firestore` for production persistence). Firebase credentials are not required when running with `in_memory`. Keep solver pure and independent of HTTP/database. Frontend service layer handles API errors and token injection. Use environment variables `VITE_API_BASE_URL`, Firebase public client config, backend Firebase project/credentials via secure hosting secrets, `CORS_ORIGINS`, optional `GROQ_API_KEY`. Never put service account or Groq keys in VITE variables. Commit only example placeholders. Restrict Firestore direct client access if backend is sole data gateway; enforce auth, workspace isolation, CORS and input validation. Public demo must not expose real employee data or allow cross-user destructive writes.

## 12. Test plan and definition of done

Use pytest for pure solver/validator and API tests; frontend build and interaction smoke tests (Vitest/React Testing Library or Playwright if time permits). Test at minimum:

| Scenario | Expected result |
|---|---|
| 365-day process on Sunday/holiday | Demand remains active |
| Holiday-off / Sunday-off process | Correct zero demand |
| Same brand, different process calendars | Independent coverage |
| Single employee approved leave, no backup | Explicit gap, invalid draft |
| Eligible backup with capacity | Valid coverage after assignment |
| Backup unavailable or unqualified | Rejected candidate |
| Shared process requires two, one available | Shortfall 1 |
| Employee works multiple compatible processes | Allowed within capacity |
| Overlapping exclusive shifts or excess effort | Conflict |
| Weekly rest vs preferred Sunday | Rest preserved; preference warning if moved |
| Comp-off or unavailable employee | No work assigned |
| Leave affects multiple brands | All impacted process-days flagged |
| Manual edit creates gap | Revalidation; publication blocked |
| Local repair | Unaffected decisions preserved |
| February/leap year/month boundaries | Correct dates and documented rest behavior |
| Contradictory locks / solver timeout | Explicit status, no false validity |
| Concurrent edits / stale configuration | Revision conflict or revalidation required |
| Unauthorized workspace access | Denied |

Definition of done: seeded public demo, all mandatory modules functional, five views, persisted rosters, independent validator, at least one demonstrated change, successful production build, tests with recorded results, no secrets, README and submission artifacts. Test deployment from a fresh browser, including evaluator access.

## 13. Phase-wise implementation plan

### Phase 0 — Foundation
Initialize Git, React Vite JavaScript, FastAPI, env examples, lint/build, health endpoint, API client, Firestore repository and test fixtures. Create design tokens and minimal app shell. Gate: frontend build and backend health/test pass.

### Phase 1 — Domain and configuration
Implement schemas, relationships, seed dataset, CRUD APIs and essential management screens. Add calendar and absence rules. Gate: editable persisted data, correct 80% primary staffing distribution and reference validation.

### Phase 2 — Core scheduling (highest priority)
Implement calendar expansion, strict solver, diagnostic fallback, independent validator, roster persistence and automated tests. Gate: feasible and infeasible scenarios verified, no invalid roster marked valid.

### Phase 3 — Roster workspace
Implement month generation, five views, coverage indicators, editing, conflict center and publication validation. Gate: end-to-end generation and edit workflow works using actual API data.

### Phase 4 — Change handling and polish
Implement approved absence impact, backup recommendations and localized repair if time allows. Improve responsive/accessibility states. Optional CSV and fairness. Gate: demo scenario works and unchanged decisions are preserved where promised.

### Phase 5 — Deployment and submission
Deploy frontend/backend, configure Firebase and isolated demo access, verify production URLs, run tests, finish README and approach note, record video. Optional Groq explanations only if all core gates pass; fallback to deterministic explanations if API unavailable.

Suggested four-day allocation: Day 1 phases 0–1 and start solver; Day 2 finish solver and validation; Day 3 roster UI/change handling; Day 4 deployment, regression testing and submission. If time is short, cut landing page, dark mode, charts, AI, notifications and alternative plans before cutting mandatory requirements.

## 14. Optional AI integration guardrails

Groq may turn structured conflict facts into concise manager-friendly explanations. Send minimal fictional/non-sensitive data; no secrets or unnecessary employee details. Use bounded requests and caching if useful. AI cannot change assignments, determine validity or invent backup eligibility. Render deterministic explanation when unavailable. Do not claim AI integration unless implemented and tested.

## 15. README and submission

README must contain product summary, screenshots if available, architecture, setup commands verified against actual repo, env configuration, seed/demo instructions, tests, deployment links, assumptions, limitations and these eight assessment questions with answers reflecting actual implementation:

1. How did you model employees, brands, processes, pods and relationships?
2. How does generation work and how do you determine constraint satisfaction?
3. How do you handle single-resource versus multi-resource brands?
4. What happens when the only employee managing a brand is unavailable on a required day?
5. How do you handle conflicting requirements or insufficient staffing?
6. What did you automate and leave under human control, and why?
7. What would change if team and brand counts doubled?
8. What would you improve with one additional week?

Approach note: explain domain model, deterministic solver, independent validation, change handling and trade-offs. Do not claim unimplemented features.

Demo video (3–5 minutes): 0:00–0:30 problem and overview; 0:30–1:15 dataset and different operating rules; 1:15–2:15 generate roster and show five views; 2:15–3:30 approve leave, show coverage gap, recommend/apply backup and revalidate; 3:30–4:30 demonstrate unresolved gap/publication guard and summarize architecture. Adjust to actual implementation.

Submit public working application URL, GitHub repository with README/setup/.env.example, demo video link, short approach note and accessible LinkedIn profile link. Email primary recipients `ozair.shaikh@datastraw.in` and `aryan.jaiswal@datastraw.in`. PDF lists CC as `talent@datastraw` (appears incomplete; verify before sending). Subject: `Smart Roster Management System Assignment - [Your Full Name]`. Include app, repo, LinkedIn, video and 2–3 sentence approach note. Confirm exact deadline with original invitation; PDF specifies four days but no absolute date.

## 16. Initial development command for Antigravity

Read `context.md` fully and inspect the repository. Implement Phase 0 only. Use React Vite JavaScript/JSX (no TypeScript) and Python FastAPI. Establish the modular structure, environment examples, API health endpoint, test foundation and minimal accessible application shell. Do not implement later phases or generate a decorative landing page. Run available lint, tests and production build; report exact commands, results, changed files, assumptions and blockers. Stop after Phase 0 for review.
