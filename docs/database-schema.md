# RosterIQ — Database Schema

## Workspace-Scoped Layout

Both `InMemoryRepository` (dev/test, non-persistent) and `FirestoreRepository` (production) isolate data per workspace:

```text
workspaces/{workspaceId}
  pods/{podId}
  employees/{employeeId}
  brands/{brandId}
  processes/{processId}
  brandProcesses/{brandProcessId}
  allocations/{allocationId}
  calendars/{calendarId}
  holidays/{holidayId}
  absences/{absenceId}
  auditEvents/{eventId}
```

## Entities & Relationships

- **Pod** (`1:N` employees, `1:N` brands): `id, workspaceId, name, description, leadEmployeeId, active, createdAt, updatedAt`. Lead must belong to the same pod.
- **Employee**: `id, workspaceId, employeeCode, fullName, email, designation, podId, employmentStatus, skills[], dailyCapacityMinutes (default 480), preferredWeeklyOffDays[], weeklyOffCount, availabilityWindows[], holidayCalendarId, worksOnPublicHolidays, active, createdAt, updatedAt`.
- **Brand**: `id, workspaceId, name, brandCode, industry, podId, defaultCalendarId, description, active, createdAt, updatedAt`.
- **Process**: `id, workspaceId, name, code, description, active, createdAt, updatedAt`. Core codes: `CS`, `ACC`, `NDR`, `RET`.
- **BrandProcess** (unit of daily coverage): `id, workspaceId, brandId, processId, calendarOverrideId, minimumStaff, weekdayStaffOverrides, dateStaffOverrides, effortMinutes, assignmentMode (fixed|flexible), shiftStart, shiftEnd, exclusiveAssignment, requiredSkills[], priority, active, createdAt, updatedAt`.
- **Allocation** (employee `N:M` brandProcess): `id, workspaceId, employeeId, brandProcessId, allocationType (primary|backup), effectiveFrom, effectiveTo, active, createdAt, updatedAt`.
- **OperatingCalendar**: `id, workspaceId, name, calendarType (all_days|except_public_holidays|sundays_and_holidays_off|custom), workingWeekdays[], operatesOnPublicHolidays, dateOverrides{}, active, createdAt, updatedAt`.
- **PublicHoliday**: `id, workspaceId, calendarId (null=global), name, date, description, createdAt, updatedAt`.
- **Absence**: `id, workspaceId, employeeId, absenceType (leave|comp_off|unavailable), startDate, endDate, status (pending|approved|rejected|cancelled), reason, approvedBy, createdAt, updatedAt`.
- **AuditEvent**: `id, workspaceId, actorId, entityType, entityId, action, changedFields{}, timestamp`.

## Conventions

- All dates use ISO `YYYY-MM-DD`; timestamps are timezone-aware UTC ISO-8601.
- Weekdays use integers `0` (Monday) through `6` (Sunday).
- Durations and capacities are integer minutes.
- Referenced records are soft-archived (`active: false`) rather than hard-deleted.
