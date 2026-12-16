# RosterIQ — Smart Roster & Workforce Management System

> Right people. Right coverage. Every day.

Built for the Datastraw Tech Internship Assessment. RosterIQ converts workforce availability, brand requirements and operating rules into monthly rosters using constraint optimization, with independent validation and human-controlled publication.

## Submission links

- **Live application:** [RosterIQ on Vercel](https://roster-iq-ruby.vercel.app/)
- **GitHub repository:** [Zahid-Ham/RosterIQ](https://github.com/Zahid-Ham/RosterIQ)
- **Demo video:** [YouTube walkthrough](https://youtu.be/p3pqvuYVgRA)
- **LinkedIn:** [Zahid Hamdule](https://www.linkedin.com/in/zahidhamdule/)
- **Approach note:** [Solution approach and key decisions](#approach-note)

The recorded walkthrough uses the local in-memory backend with synthetic data. The hosted application is configured separately; its availability depends on the hosting services and Firestore quota.

## Features

- Overview dashboard with coverage and roster metrics.
- Employee, pod, brand, process and allocation management.
- Availability, leave, holidays, operating calendars and working rules.
- Monthly roster generation with employee, pod, brand and process views.
- Conflict center, manual edits, validation, revision tracking and publication safeguards.
- Replayable guided product tour, light/dark themes and synthetic demo scenarios.

## Approach note

RosterIQ models scheduling as a constraint optimization problem rather than a sequence of manual assignments. Employees, pods, brand-process requirements, allocations, calendars and absences form the input to a monthly scheduling engine.

**Solution workflow:** Configure resources → expand monthly demand and employee eligibility → solve with CP-SAT → independently validate assignments and coverage → inspect conflicts and preview edits → publish an approved revision.

**Key design decisions:**

- Use Google OR-Tools CP-SAT for explicit, reproducible scheduling constraints instead of relying on generative AI to produce valid assignments.
- Model staffing per brand-process and day to support different operating calendars, single-resource brands and multi-resource requirements.
- Separate mandatory employee constraints from preferences; expose staffing shortfalls when full coverage cannot be achieved rather than overriding approved absences.
- Independently validate solver output and block publication when required conditions are not met.
- Preserve revision history and input snapshots so managers can inspect changes and retain control over publication.
- Separate persistence from scheduling logic through a repository interface, enabling local in-memory demonstrations and Firebase-backed deployment.
- Reduce redundant database reads through workspace-scoped TTL caching, filtered repository queries and reuse of input fingerprints. These optimizations require production verification; no measured quota savings are claimed.

## Architecture

React 18 + Vite + JavaScript + Tailwind CSS + Recharts + Driver.js → REST API (FastAPI / Pydantic) → scheduling services (OR-Tools CP-SAT and independent validator) → repository abstraction (in-memory or Firestore).

```text
frontend/src/       UI, routes, services, guided experience
backend/app/api/    REST endpoints
backend/app/scheduling/  Input preparation, eligibility, model, solver, validator
backend/app/services/    Resource, roster, conflict and demo services
backend/app/repositories/  In-memory and Firestore persistence
backend/tests/      Backend automated tests
docs/               Architecture, schema, constraints and benchmarks
```

## Local setup (Windows PowerShell)

Use a supported Python version with OR-Tools wheels (Python 3.12 recommended for deployment) and Node.js 22 or compatible newer LTS.

From the repository root, open two terminals.

**Backend:**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
$env:APP_ENV="development"
$env:REPOSITORY_BACKEND="in_memory"
$env:CORS_ORIGINS="http://localhost:5173"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Frontend:**

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
$env:VITE_API_BASE_URL="http://localhost:8000/api/v1"
npm run dev
```

Open http://localhost:5173. The API health endpoint is http://127.0.0.1:8000/api/v1/health and local API documentation is at http://127.0.0.1:8000/docs. The overview initializes the baseline dataset when the workspace is empty. Settings allows switching demo scenarios. In-memory changes are lost on backend restart.

## Environment variables

| Location | Variable | Local example / purpose |
|---|---|---|
| Frontend | `VITE_API_BASE_URL` | `http://localhost:8000/api/v1` |
| Backend | `APP_NAME` | `RosterIQ` |
| Backend | `APP_ENV` | `development` |
| Backend | `APP_VERSION` | `0.1.0` |
| Backend | `API_PREFIX` | `/api/v1` |
| Backend | `HOST` / `PORT` | `127.0.0.1` / `8000` |
| Backend | `REPOSITORY_BACKEND` | `in_memory` or `firestore` |
| Backend | `CORS_ORIGINS` | `http://localhost:5173` (comma-separated origins) |
| Backend | `FIREBASE_PROJECT_ID` | Firebase project identifier |
| Backend | `GOOGLE_APPLICATION_CREDENTIALS` | Private service account file path |
| Backend | `SOLVER_TIMEOUT_SECONDS` | `10` |
| Backend | `LOG_LEVEL` | `INFO` |
| Backend | `GROQ_API_KEY` | Optional reserved configuration; not needed by solver |

Never commit credentials. Production backend mode requires Firestore, explicit CORS origins and verified Firebase ID tokens. The deployed frontend uses Firebase Authentication with anonymous sign-in and the backend verifies Firebase ID tokens. End-to-end authentication and workspace isolation should be verified in the hosted environment. The local demo-session header is not a security boundary and must not be used for real employee data.

## Sample dataset and demonstration

All records are synthetic. The deterministic baseline includes 32 employees, 3 pods, 25 brands, 4 processes, 36 brand-process configurations, 56 allocations, 4 calendars, 3 holidays and 4 absences. Twenty of 25 brands have one distinct primary employee (80%).

1. Open the overview and initialize the baseline if needed.
2. Open Roster Planner and generate December 2026.
3. Inspect coverage and employee/pod/brand/process views.
4. In Settings, switch to the `infeasible_shortage` scenario (reset replaces demo workspace data).
5. Generate December 2026 again and inspect blocking conflicts and proposed resolution options.
6. Review manual edits and validation before publication.

Historical local benchmark recorded in `docs/scheduling-benchmarks.md`: baseline 100% coverage, zero blocking conflicts, feasible (not proven optimal); shortage 94.13% coverage, 66 blocking conflicts, partial and invalid for publication. These are measured local scenario results, not guarantees for other datasets or hosting environments.

## Mandatory assessment questions

### 1. How did you model employees, brands, processes, pods and their relationships?

Employees belong to pods and carry skills, daily capacity, working windows and weekly-off preferences. Pods have leads. Brands and reusable processes are linked by brand-process configurations containing staffing demand, effort, operating calendar and shift constraints. Allocations connect employees to brand-processes with primary/backup roles and effective dates. Absences and holidays affect availability. Roster days and assignments represent generated schedules, with coverage, conflicts, snapshots and revisions stored separately. The repository abstraction supports workspace-scoped storage.

### 2. How does the system generate a roster and determine whether constraints are satisfied?

Input preparation expands the selected month, computes daily demand, captures a snapshot and builds eligible employee/date/brand-process tuples. CP-SAT uses binary assignment, work and weekly-off variables. Hard constraints enforce availability, skills, allocation validity, daily capacity, shift compatibility, weekly rest, locked decisions and coverage. Soft objectives penalize overstaffing, backup use and nonpreferred weekly offs. An independent validator recomputes constraints from roster records rather than trusting solver status. Publication requires a feasible or optimal result, no blocking conflicts and current configuration/revision.

### 3. How are single-resource and multi-resource brands handled?

Staffing is modeled per brand-process rather than assuming a fixed headcount per brand. A single primary employee can cover several compatible processes within daily capacity. Multi-resource requirements count distinct eligible employees per process/day. Backup allocations allow substitution when available; the model does not assume a backup exists or count the same person twice toward one process requirement.

### 4. What happens when the employee managing all processes for a brand is unavailable on a required working day?

Approved absence excludes that employee from assignments. The solver considers eligible active backups with the necessary skills, capacity and compatible shifts. If coverage cannot be met, diagnostic solving exposes the uncovered process-days and shortfall. The system does not override approved leave or silently invent staffing. A manager can review allocations or other valid resolution options and regenerate or validate edits.

### 5. How are conflicting requirements or insufficient staffing handled?

Strict solving is attempted first. If infeasible or unresolved within the limit, diagnostic solving allows explicit staffing shortfalls while preserving employee hard constraints. Conflicts identify missing coverage, invalid allocations, overlapping shifts, capacity violations and other issues. Blocking conflicts prevent publication; preference violations are warnings. Contradictory locked decisions and stale configurations are rejected explicitly. A partial roster is not represented as fully valid.

### 6. What was automated and what remains under human control? Why?

Calendar expansion, demand calculation, eligibility filtering, roster optimization, coverage metrics and validation are automated. Managers retain control of resource configuration, approved availability, manual edits, conflict-resolution decisions and publication. Optimization cannot determine business exceptions or authorize changes to employee commitments; human review provides accountability.

### 7. What would change if team and brand counts doubled?

Measure solver runtime and memory first, then use sparse eligible tuples, indexed/batched repository reads, bounded background job execution and cached immutable input snapshots. Consider decomposition by independent pods or allocation-connected groups while retaining cross-pod backup constraints. Add pagination, load tests, concurrency controls and monitoring. Validate quality and runtime on larger datasets before changing the optimization strategy.

### 8. What would you improve with one additional week?

First strengthen and verify Firebase authentication, persistent workspace isolation and database quota efficiency in the deployed application. Then strengthen end-to-end tests for generation, manual edits and publication, improve conflict-resolution explanations and benchmark larger datasets. Add operational monitoring and deployment hardening before using real workforce data.

## Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

In the frontend directory:

```powershell
npm run lint
npm test
npm run build
```

The repository contains backend and frontend automated tests. The latest reported local backend run passed 54 of 55 tests; the remaining failure concerned a Firebase project ID loaded into a development settings test. Firestore-specific integration and the final deployment require separate verification. Historical benchmark results are not a fresh test run.

## Deployment approach

Frontend: Vercel, root `frontend`, build `npm run build`, output `dist`, SPA rewrite to `/index.html`. Backend: Render, root `backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Configure the frontend API URL with `/api/v1` and backend CORS with the exact frontend origin. Configure Firebase authentication and Firestore credentials for production; see `docs/firebase-setup.md`. The hosted backend is https://rosteriq-backend-auoy.onrender.com (API prefix `/api/v1`). Free-tier cold starts and database quota limits may affect availability. A synthetic in-memory local demo is not a production-secure deployment.

## Further documentation

- [Architecture](docs/architecture.md)
- [Database schema](docs/database-schema.md)
- [Constraint model](docs/constraint-model.md)
- [Scheduling engine](docs/scheduling-engine.md)
- [Conflict detection](docs/conflict-detection.md)
- [Sample dataset](docs/sample-dataset.md)
- [Benchmarks](docs/scheduling-benchmarks.md)
- [API reference](docs/api-reference.md)
