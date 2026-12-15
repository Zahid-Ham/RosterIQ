import { ArrowUpDown, ChevronLeft, ChevronRight, Search, Store, X } from 'lucide-react';

export function BrandDirectoryPanel({
  filteredBrands,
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
  activeProcCountByBrand,
  selectedId,
  onSelect,
}) {
  const hasFilters = Boolean(filters.search) || Boolean(filters.podId) || filters.status !== 'active';
  const startIdx = filteredBrands.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(page * pageSize, filteredBrands.length);

  const thSort = (col) =>
    sortKey === col ? (sortDir === 'desc' ? 'descending' : 'ascending') : 'none';

  const SortBtn = ({ col, children }) => (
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
      aria-label="Brand directory"
      className="flex flex-col rounded-lg border border-border bg-surface p-3.5"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2 className="text-[14.5px] font-semibold text-content">
          Brands ({filteredBrands.length})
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

      {/* Toolbar */}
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
            placeholder="Search brand by name or code..."
            aria-label="Search brands"
            className="h-8 w-full rounded-md border border-border bg-surface pl-8 pr-2.5 text-[12px] text-content placeholder:text-content-muted focus:border-brand focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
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
            <option value="all">All brands</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="border-b border-border text-[11px]">
              <th className="py-2 pr-2" aria-sort={thSort('name')}>
                <SortBtn col="name">Brand</SortBtn>
              </th>
              <th className="py-2 pr-2" aria-sort={thSort('brandCode')}>
                <SortBtn col="brandCode">Code</SortBtn>
              </th>
              <th className="py-2 pr-2" aria-sort={thSort('pod')}>
                <SortBtn col="pod">Pod</SortBtn>
              </th>
              <th className="py-2 pr-2 text-center" aria-sort={thSort('procCount')}>
                <SortBtn col="procCount">Processes</SortBtn>
              </th>
              <th className="py-2 text-right font-medium text-content-secondary">Status</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[12px] text-content-secondary">
                  No brands match the current filters.
                </td>
              </tr>
            ) : (
              pageItems.map((brand) => {
                const selected = brand.id === selectedId;
                const pod = podsById[brand.podId];
                const procCount = activeProcCountByBrand[brand.id] || 0;
                return (
                  <tr
                    key={brand.id}
                    onClick={() => onSelect(brand.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelect(brand.id);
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
                          className={`h-3 w-3 shrink-0 rounded-full border-2 ${
                            selected ? 'border-brand bg-brand' : 'border-border-strong bg-surface'
                          }`}
                          aria-hidden="true"
                        />
                        <Store className="h-3.5 w-3.5 shrink-0 text-content-muted" aria-hidden="true" />
                        <span className="truncate font-medium text-content">{brand.name}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap py-2 pr-2 font-mono text-[11px] text-content-secondary">
                      {brand.brandCode}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-2">
                      <span className="rounded bg-[#eef6f2] px-1.5 py-0.5 text-[10.5px] font-medium text-brand">
                        {pod?.name || brand.podId || '—'}
                      </span>
                    </td>
                    <td className="py-2 pr-2 text-center font-medium tabular-nums text-content">
                      {procCount}
                    </td>
                    <td className="whitespace-nowrap py-2 text-right">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                          brand.active !== false
                            ? 'bg-[#e8f5ee] text-[#16803d]'
                            : 'bg-surface-muted text-content-secondary'
                        }`}
                      >
                        {brand.active !== false ? 'Active' : 'Archived'}
                      </span>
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
          Showing {startIdx}–{endIdx} of {filteredBrands.length} brands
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
