import { Search, X } from 'lucide-react';

export function PodDirectoryPanel({
  filteredPods,
  filters,
  onFilterChange,
  onClearFilters,
  employees,
  brands,
  employeesById,
  selectedId,
  onSelect,
}) {
  const hasFilters = Boolean(filters.search) || filters.status !== 'all';

  return (
    <section
      aria-label="Pod directory"
      className="flex flex-col rounded-lg border border-border bg-surface p-3.5"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2 className="text-[14.5px] font-semibold text-content">Pods ({filteredPods.length})</h2>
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
            placeholder="Search pod by name or lead..."
            aria-label="Search pods"
            className="h-8 w-full rounded-md border border-border bg-surface pl-8 pr-2.5 text-[12px] text-content placeholder:text-content-muted focus:border-brand focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by pod status"
          value={filters.status}
          onChange={(e) => onFilterChange({ status: e.target.value })}
          className="h-8 w-full rounded-md border border-border bg-surface px-2 text-[12px] text-content focus:border-brand focus:outline-none"
        >
          <option value="all">All status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="border-b border-border text-[11px] text-content-secondary">
              <th className="py-2 pr-2 font-medium">Pod</th>
              <th className="py-2 pr-2 font-medium">Pod lead</th>
              <th className="py-2 pr-2 text-center font-medium">Employees</th>
              <th className="py-2 pr-2 text-center font-medium">Brands</th>
              <th className="py-2 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredPods.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[12px] text-content-secondary">
                  No pods match the current filters.
                </td>
              </tr>
            ) : (
              filteredPods.map((pod) => {
                const selected = pod.id === selectedId;
                const lead = pod.leadEmployeeId ? employeesById[pod.leadEmployeeId] : null;
                const empCount = employees.filter((e) => e.podId === pod.id && e.active !== false).length;
                const brdCount = brands.filter((b) => b.podId === pod.id && b.active !== false).length;
                return (
                  <tr
                    key={pod.id}
                    onClick={() => onSelect(pod.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelect(pod.id);
                      }
                    }}
                    tabIndex={0}
                    aria-selected={selected}
                    className={`cursor-pointer border-b border-border/60 transition-colors last:border-b-0 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-brand ${
                      selected ? 'bg-brand-soft' : 'hover:bg-surface-muted/60'
                    }`}
                  >
                    <td className="py-2.5 pr-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-3 w-3 shrink-0 rounded-full border-2 ${
                            selected ? 'border-brand bg-brand' : 'border-border-strong bg-surface'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-content">{pod.name}</div>
                          <div className="font-mono text-[10px] text-content-muted">{pod.id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-2 text-content-secondary">
                      {lead ? (
                        <div>
                          <div className="truncate font-medium text-content">{lead.fullName}</div>
                          <div className="text-[10.5px] text-content-muted">({lead.employeeCode})</div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-content-muted">No lead assigned</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-2 text-center font-medium tabular-nums text-content">
                      {empCount}
                    </td>
                    <td className="py-2.5 pr-2 text-center font-medium tabular-nums text-content">
                      {brdCount}
                    </td>
                    <td className="whitespace-nowrap py-2.5 text-right">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                          pod.active !== false
                            ? 'bg-[#e8f5ee] text-[#16803d]'
                            : 'bg-surface-muted text-content-secondary'
                        }`}
                      >
                        {pod.active !== false ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-3 border-t border-border pt-2.5 text-[11.5px] text-content-secondary">
        Showing {filteredPods.length} of {filteredPods.length} pods
      </div>
    </section>
  );
}
