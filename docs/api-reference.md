# RosterIQ — API Reference (v1)

Base prefix: `/api/v1`  
Error envelope: `{ "code": "ERROR_CODE", "message": "Human readable text", "details": {} }`  
Pagination envelope: `{ "items": [], "total": 0, "page": 1, "pageSize": 50 }`

## Authentication Headers

- **Production**: `Authorization: Bearer <Firebase ID Token>` (supports Anonymous Auth). Workspace ID is derived strictly from the verified UID (`ws_{uid}`).
- **Development/Test**: Optional `X-Demo-Session: <session-id>` (alphanumeric/`_`/`-`, 1–64 chars). Never enabled in production.

## Endpoints

| Group | Method & Path | Description |
|---|---|---|
| Health | `GET /health` | Non-sensitive health & active repository status |
| Workspace / Demo | `GET /workspace` | Current caller's workspace metadata |
| | `GET /demo/scenarios` | Available seed scenarios |
| | `POST /demo/initialize` | Idempotently seed caller's workspace |
| | `POST /demo/reset` | Clear & reseed ONLY caller's demo workspace |
| | `GET /demo/summary` | Dynamically computed dataset summary |
| Pods | `GET/POST /pods`, `GET/PATCH/DELETE /pods/{id}` | Manage pods (DELETE archives if unreferenced) |
| Employees | `GET/POST /employees`, `GET/PATCH/DELETE /employees/{id}` | Search/filter by pod/skill/active; archive on DELETE |
| Brands | `GET/POST /brands`, `GET/PATCH/DELETE /brands/{id}` | Manage D2C brands and default calendars |
| Processes | `GET/POST /processes`, `GET/PATCH/DELETE /processes/{id}` | Manage process types |
| Brand Processes | `GET/POST /brand-processes`, `GET/PATCH/DELETE /brand-processes/{id}` | Coverage unit rules, effort, mode & overrides |
| Allocations | `GET/POST /allocations`, `GET/PATCH/DELETE /allocations/{id}` | Primary/backup assignments with overlap checks |
| Calendars | `GET/POST /calendars`, `GET/PATCH/DELETE /calendars/{id}` | Operating calendar presets & date overrides |
| Holidays | `GET/POST /holidays`, `PATCH/DELETE /holidays/{id}` | Public holidays (global or calendar-scoped) |
| Absences | `GET/POST /absences`, `GET/PATCH/DELETE /absences/{id}` | Leave, comp-off, unavailability (DELETE cancels) |
| Audit Events | `GET /audit-events` | Workspace-scoped mutation history |
| Overview | `GET /overview?year=&month=&rosterId=` | Aggregated dashboard metrics, daily trend, pod coverage, recent rosters |
| Rosters | `POST /rosters/generate` | Generate & validate monthly roster (strict + diagnostic fallback) |
| | `GET /rosters`, `GET /rosters/{id}` | List/filter rosters and fetch metadata + staleness |
| | `GET /rosters/{id}/days` | Complete un-truncated employee-day records with filters |
| | `GET /rosters/{id}/coverage` | Complete un-truncated daily brand-process coverage with filters |
| | `GET /rosters/{id}/conflicts` | Filtered deterministic conflicts |
| | `POST /rosters/{id}/validate` | Recompute independent validation (`current` or `snapshot` basis) |
| | `POST /rosters/{id}/edits/preview` | Dry-run single-cell/batch edit impact preview (no persistence) |
| | `PATCH /rosters/{id}/days` | Commit single-cell/batch edits as a new draft revision with audit event |
| | `POST /rosters/{id}/publish` | Publish validated, non-stale revision (`expectedRevision` guard) |
| | `GET /rosters/{id}/revisions` | Historical revision summaries |
| | `POST /rosters/{id}/archive` | Archive roster preserving history |
