import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { getInitials } from '../../utils/employeeManagementUtils.js';
import { getDistinctDaysInMonthByType } from '../../utils/availabilityManagementUtils.js';

export function AvailabilityEmployeeDirectory({
  filteredEmployees,
  pageItems,
  page,
  pageSize,
  totalPages,
  onPageChange,
  filters,
  onFilterChange,
  onClearFilters,
  pods,
  podsById,
  roles,
  absences,
  year,
  month,
  shortMonth,
  onLeaveEmployeeIds,
  selectedId,
  onSelect,
}) {
  const hasFilters =
    Boolean(filters.search) ||
    Boolean(filters.podId) ||
    filters.status !== 'active' ||
    Boolean(filters.role);

  const startIdx = filteredEmployees.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(page * pageSize, filteredEmployees.length);

  return (
    <section
      aria-label="Employee availability directory"
      className="flex flex-col rounded-lg border border-border bg-surface p-3.5"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2 className="text-[14.5px] font-semibold text-content">
          Employees ({filteredEmployees.length})
        </h2>
        {hasFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-brand hover:bg-brand-soft"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      <div className="mb-2.5 space-y-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-content-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => onFilterChange({ search: e.target.value })}
            placeholder="Search by name or code..."
            aria-label="Search employees"
            className="h-8 w-full rounded-md border border-border bg-surface pl-8 pr-2 text-[12px] text-content focus:border-brand focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <select
            aria-label="Filter by pod"
            value={filters.podId}
            onChange={(e) => onFilterChange({ podId: e.target.value })}
            className="h-8 rounded-md border border-border bg-surface px-1.5 text-[11.5px] text-content"
          >
            <option value="">All pods</option>
            {pods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => onFilterChange({ status: e.target.value })}
            className="h-8 rounded-md border border-border bg-surface px-1.5 text-[11.5px] text-content"
          >
            <option value="all">All status</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
          <select
            aria-label="Filter by role"
            value={filters.role}
            onChange={(e) => onFilterChange({ role: e.target.value })}
            className="h-8 rounded-md border border-border bg-surface px-1.5 text-[11.5px] text-content"
          >
            <option value="">All roles</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="border-b border-border text-[11px] text-content-secondary">
              <th className="py-2 pr-2 font-medium">Employee</th>
              <th className="py-2 pr-2 font-medium">Code</th>
              <th className="py-2 pr-2 font-medium">Pod</th>
              <th className="py-2 pr-1 text-center font-medium">Leave ({shortMonth})</th>
              <th className="py-2 pr-1 text-center font-medium">Comp-off</th>
              <th className="py-2 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[12px] text-content-secondary">
                  No employees match the current filters.
                </td>
              </tr>
            ) : (
              pageItems.map((emp) => {
                const selected = emp.id === selectedId;
                const leaveDays = getDistinctDaysInMonthByType(absences, emp.id, 'leave', year, month).size;
                const compDays = getDistinctDaysInMonthByType(absences, emp.id, 'comp_off', year, month).size;
                const hasLeave = onLeaveEmployeeIds?.has(emp.id);
                return (
                  <tr
                    key={emp.id}
                    onClick={() => onSelect(emp.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelect(emp.id);
                      }
                    }}
                    tabIndex={0}
                    aria-selected={selected}
                    className={`cursor-pointer border-b border-border/60 transition-colors last:border-b-0 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-brand ${
                      selected ? 'bg-brand-soft' : 'hover:bg-surface-muted/60'
                    }`}
                  >
                    <td className="py-2 pr-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
                            selected ? 'bg-brand text-white' : 'bg-surface-muted text-content-secondary'
                          }`}
                          aria-hidden="true"
                        >
                          {getInitials(emp.fullName)}
                        </span>
                        <span className="truncate font-medium text-content">{emp.fullName}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-2 pr-2 font-mono text-[11px] text-content-secondary">
                      {emp.employeeCode}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-2">
                      <span className="rounded bg-[#eef6f2] px-1.5 py-0.5 text-[10.5px] font-medium text-brand">
                        {podsById[emp.podId]?.name || emp.podId || '—'}
                      </span>
                    </td>
                    <td className="py-2 pr-1 text-center font-medium tabular-nums text-content">
                      {leaveDays}
                    </td>
                    <td className="py-2 pr-1 text-center font-medium tabular-nums text-content">
                      {compDays}
                    </td>
                    <td className="whitespace-nowrap py-2 text-right">
                      <div className="inline-flex flex-col items-end gap-0.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                            emp.active !== false
                              ? 'bg-[#e8f5ee] text-[#16803d]'
                              : 'bg-surface-muted text-content-secondary'
                          }`}
                        >
                          {emp.active !== false ? 'Active' : 'Archived'}
                        </span>
                        {emp.active !== false && hasLeave && (
                          <span className="text-[9.5px] font-medium text-[#b7791f]">Leave</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[11.5px] text-content-secondary">
        <span>
          Showing {startIdx}–{endIdx} of {filteredEmployees.length} employees
        </span>
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
            className="flex h-7 w-7 items-center justify-center rounded border border-border hover:bg-surface-muted disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="px-1.5 text-[11.5px] font-medium tabular-nums">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label="Next page"
            className="flex h-7 w-7 items-center justify-center rounded border border-border hover:bg-surface-muted disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
