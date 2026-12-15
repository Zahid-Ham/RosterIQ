import { ChevronDown } from 'lucide-react';
import { formatDuration } from '../../../utils/employeeRosterUtils.js';

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function EmployeeIdentityPanel({
  employees = [],
  pods = [],
  selectedEmployee,
  pod,
  podLead,
  onSelectEmployee,
}) {
  const byPod = pods.map((p) => ({
    pod: p,
    members: employees.filter((e) => e.podId === p.id),
  }));
  const knownPodIds = new Set(pods.map((p) => p.id));
  const unassigned = employees.filter((e) => !knownPodIds.has(e.podId));

  return (
    <div className="flex flex-col justify-center gap-3 rounded-lg border border-border bg-surface px-4 py-3.5 shadow-xs sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-[195px]">
        <label htmlFor="employee-view-selector" className="mb-1 block text-[11.5px] font-medium text-content-secondary">
          Employee
        </label>
        <div className="relative">
          <select
            id="employee-view-selector"
            value={selectedEmployee?.id || ''}
            onChange={(e) => onSelectEmployee(e.target.value)}
            disabled={employees.length === 0}
            className="h-9 w-full cursor-pointer appearance-none rounded-md border border-border-strong bg-surface pl-3 pr-8 text-[13px] font-medium text-content focus:border-brand focus:outline-none disabled:opacity-50"
          >
            {employees.length === 0 ? (
              <option value="">No employees</option>
            ) : (
              <>
                {byPod.map(({ pod: p, members }) =>
                  members.length > 0 ? (
                    <optgroup key={p.id} label={p.name}>
                      {members.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.employeeCode} — {e.fullName}
                        </option>
                      ))}
                    </optgroup>
                  ) : null
                )}
                {unassigned.length > 0 && (
                  <optgroup label="Other">
                    {unassigned.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.employeeCode} — {e.fullName}
                      </option>
                    ))}
                  </optgroup>
                )}
              </>
            )}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-secondary"
            aria-hidden="true"
          />
        </div>
      </div>

      {selectedEmployee && (
        <div className="flex min-w-0 items-center gap-3 border-t border-border pt-2.5 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand"
            aria-hidden="true"
          >
            {initials(selectedEmployee.fullName)}
          </span>
          <div className="min-w-0 text-xs">
            <div className="truncate text-[14.5px] font-bold text-content">
              {selectedEmployee.fullName}
            </div>
            <div className="truncate text-[11.5px] text-content-secondary">
              {selectedEmployee.employeeCode} · {selectedEmployee.designation || 'Specialist'}
            </div>
            <div className="truncate text-[11px] text-content-muted">
              {pod?.name || selectedEmployee.podId}
              {podLead ? ` · Lead: ${podLead.fullName}` : ''} ·{' '}
              {formatDuration(selectedEmployee.dailyCapacityMinutes ?? 480)}/day
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
