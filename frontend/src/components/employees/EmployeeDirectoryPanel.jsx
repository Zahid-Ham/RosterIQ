import { ArrowUpDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { getInitials } from '../../utils/employeeManagementUtils.js';

export function EmployeeDirectoryPanel({
  filteredEmployees,
  pageItems,
  page,
  pageSize,
  totalPages,
  onPageChange,
  filters,
  onFilterChange,
  onClearFilters,
  sortKey,
  sortDir,
  onSort,
  pods,
  podsById,
  roles,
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

  const thSort = (col) =>
    sortKey === col ? (sortDir === 'desc' ? 'descending' : 'ascending') : 'none';

  const SortButton = ({ col, children }) => (
    <button
      type="button"
      onClick={() => onSort(col)}
      className="inline-flex items-center gap-1 font-medium text-content-secondary hover:text-content"
    >
      <span>{children}</span>
      <ArrowUpDown
        className={`h-3 w-3 ${sortKey === col ? 'text-brand' : 'text-content-muted/70'}`}
        aria-hidden="true"
      />
    </button>
  );

  return (
    <section
      aria-label="Employee directory"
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
            Clear filters
          </button>
        )}
      </div>

      {/* Directory toolbar */}
      <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <div className="relative sm:col-span-2 xl:col-span-1">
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
            className="h-8 w-full rounded-md border border-border bg-surface pl-8 pr-2 text-[12px] text-content placeholder:text-content-muted focus:border-brand focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by pod"
          value={filters.podId}
          onChange={(e) => onFilterChange({ podId: e.target.value })}
          className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content focus:border-brand focus:outline-none"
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
          className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content focus:border-brand focus:outline-none"
        >
          <option value="all">All status</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
        <select
          aria-label="Filter by role"
          value={filters.role}
          onChange={(e) => onFilterChange({ role: e.target.value })}
          className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content focus:border-brand focus:outline-none"
        >
          <option value="">All roles</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {/* Compact table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="border-b border-border text-[11.5px]">
              <th className="py-2 pr-2" aria-sort={thSort('fullName')}>
                <SortButton col="fullName">Employee</SortButton>
              </th>
              <th className="py-2 pr-2" aria-sort={thSort('employeeCode')}>
                <SortButton col="employeeCode">Code</SortButton>
              </th>
              <th className="py-2 pr-2" aria-sort={thSort('pod')}>
                <SortButton col="pod">Pod</SortButton>
              </th>
              <th className="hidden py-2 pr-2 sm:table-cell">Role</th>
              <th className="hidden py-2 pr-2 md:table-cell" aria-sort={thSort('dailyCapacityMinutes')}>
                <SortButton col="dailyCapacityMinutes">Capacity</SortButton>
              </th>
              <th className="py-2 text-right font-medium text-content-secondary">Status</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[12.5px] text-content-secondary">
                  No employees match the current filters.
                </td>
              </tr>
            ) : (
              pageItems.map((emp) => {
                const selected = emp.id === selectedId;
                const pod = podsById[emp.podId];
                const isPodLead = pod?.leadEmployeeId === emp.id;
                const hasApprovedLeave = onLeaveEmployeeIds?.has(emp.id);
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
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                            selected
                              ? 'bg-brand text-white'
                              : 'bg-surface-muted text-content-secondary'
                          }`}
                          aria-hidden="true"
                        >
                          {getInitials(emp.fullName)}
                        </span>
                        <span className="truncate font-medium text-content">{emp.fullName}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-2 pr-2 font-mono text-[11.5px] text-content-secondary">
                      {emp.employeeCode}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-2">
                      <span className="rounded bg-[#eef6f2] px-1.5 py-0.5 text-[11px] font-medium text-brand">
                        {pod?.name || emp.podId || '—'}
                      </span>
                    </td>
                    <td className="hidden whitespace-nowrap py-2 pr-2 text-content-secondary sm:table-cell">
                      <span>{emp.designation || '—'}</span>
                      {isPodLead && (
                        <span className="ml-1 rounded bg-surface-muted px-1 py-0.5 text-[10px] font-semibold text-content">
                          Lead
                        </span>
                      )}
                    </td>
                    <td className="hidden whitespace-nowrap py-2 pr-2 tabular-nums text-content-secondary md:table-cell">
                      {emp.dailyCapacityMinutes} min/day
                    </td>
                    <td className="whitespace-nowrap py-2 text-right">
                      <div className="inline-flex flex-col items-end gap-0.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            emp.active !== false
                              ? 'bg-[#e8f5ee] text-[#16803d]'
                              : 'bg-surface-muted text-content-secondary'
                          }`}
                        >
                          {emp.active !== false ? 'Active' : 'Archived'}
                        </span>
                        {emp.active !== false && hasApprovedLeave && (
                          <span className="text-[10px] font-medium text-[#b7791f]">
                            Leave this month
                          </span>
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

      {/* Pagination */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[11.5px] text-content-secondary">
        <span aria-live="polite">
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
          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .slice(Math.max(0, page - 3), Math.max(5, page + 2))
            .map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                aria-current={p === page ? 'page' : undefined}
                className={`flex h-7 min-w-[28px] items-center justify-center rounded border px-1.5 text-[11.5px] font-medium tabular-nums ${
                  p === page
                    ? 'border-brand bg-brand text-white'
                    : 'border-border bg-surface text-content-secondary hover:bg-surface-muted'
                }`}
              >
                {p}
              </button>
            ))}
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
