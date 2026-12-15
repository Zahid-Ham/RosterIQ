import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import {
  getConflictSubtitle,
  isBlockingConflict,
} from '../../utils/conflictUtils.js';

function ConflictGroup({
  title,
  count,
  tone,
  items,
  selectedId,
  onSelect,
  lookups,
  defaultOpen = true,
}) {
  const [open, setOpen] = useState(defaultOpen);
  if (count === 0) return null;

  const headerCls =
    tone === 'blocking'
      ? 'bg-[#fdecec] text-[#9b2c2c] border-[#f6d0d0]'
      : 'bg-[#fef6e7] text-[#92610f] border-[#f3deb3]';
  const Icon = AlertTriangle;

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`flex w-full items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-left text-[12px] font-semibold ${headerCls}`}
      >
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {title} ({count})
        </span>
      </button>

      {open && (
        <ul className="space-y-1" role="listbox" aria-label={title}>
          {items.map((c) => {
            const active = c.id === selectedId;
            return (
              <li key={c.id} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => onSelect(c.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-[#b9dfd0] bg-brand-soft text-brand'
                      : 'border-transparent bg-surface hover:border-border hover:bg-surface-muted/60'
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-2">
                    <AlertTriangle
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        tone === 'blocking' ? 'text-[#c93636]' : 'text-[#b7791f]'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[12.5px] font-semibold text-content">
                        {c.title}
                      </div>
                      <div className="truncate text-[11px] text-content-secondary">
                        {getConflictSubtitle(c, lookups)}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-content-muted" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ConflictNavigationPanel({
  filteredConflicts,
  totalConflicts,
  selectedId,
  onSelect,
  filters,
  onFilterChange,
  onClearFilters,
  conflictTypes,
  resources,
  lookups,
}) {
  const blocking = filteredConflicts.filter(isBlockingConflict);
  const warnings = filteredConflicts.filter((c) => !isBlockingConflict(c));
  const hasFilters =
    filters.search ||
    filters.severity !== 'all' ||
    filters.conflictType !== 'all' ||
    filters.brandId !== 'all' ||
    filters.processId !== 'all' ||
    filters.podId !== 'all' ||
    Boolean(filters.date);

  return (
    <section
      aria-label="Conflict navigation"
      className="flex flex-col rounded-lg border border-border bg-surface p-3 lg:max-h-[calc(100vh-220px)]"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold text-content">
          Conflicts ({filteredConflicts.length}
          {filteredConflicts.length !== totalConflicts ? ` / ${totalConflicts}` : ''})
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

      {/* Search */}
      <div className="relative mb-2">
        <Search
          className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-content-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={filters.search}
          onChange={(e) => onFilterChange({ search: e.target.value })}
          placeholder="Search conflicts..."
          aria-label="Search conflicts"
          className="h-8 w-full rounded-md border border-border bg-surface pl-8 pr-2.5 text-[12.5px] text-content placeholder:text-content-muted focus:border-brand focus:outline-none"
        />
      </div>

      {/* Filter dropdowns */}
      <div className="mb-3 grid grid-cols-2 gap-1.5">
        <select
          aria-label="Filter by severity"
          value={filters.severity}
          onChange={(e) => onFilterChange({ severity: e.target.value })}
          className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content focus:border-brand focus:outline-none"
        >
          <option value="all">All severities</option>
          <option value="blocking">Blocking conflicts</option>
          <option value="warning">Preference warnings</option>
        </select>

        <select
          aria-label="Filter by conflict type"
          value={filters.conflictType}
          onChange={(e) => onFilterChange({ conflictType: e.target.value })}
          className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content focus:border-brand focus:outline-none"
        >
          <option value="all">All conflict types</option>
          {conflictTypes.map((ct) => (
            <option key={ct.value} value={ct.value}>
              {ct.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by brand"
          value={filters.brandId}
          onChange={(e) => onFilterChange({ brandId: e.target.value })}
          className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content focus:border-brand focus:outline-none"
        >
          <option value="all">All brands</option>
          {(resources.brands || []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.brandCode} · {b.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by process"
          value={filters.processId}
          onChange={(e) => onFilterChange({ processId: e.target.value })}
          className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content focus:border-brand focus:outline-none"
        >
          <option value="all">All processes</option>
          {(resources.processes || []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.code})
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by pod"
          value={filters.podId}
          onChange={(e) => onFilterChange({ podId: e.target.value })}
          className="col-span-2 h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content focus:border-brand focus:outline-none"
        >
          <option value="all">All pods</option>
          {(resources.pods || []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Grouped list */}
      <div className="flex-1 space-y-3 overflow-y-auto pr-0.5">
        {filteredConflicts.length === 0 ? (
          <div className="rounded-md border border-dashed border-border px-3 py-6 text-center text-[12px] text-content-secondary">
            No conflicts match the active filters.
          </div>
        ) : (
          <>
            <ConflictGroup
              title="Blocking conflicts"
              count={blocking.length}
              tone="blocking"
              items={blocking}
              selectedId={selectedId}
              onSelect={onSelect}
              lookups={lookups}
            />
            <ConflictGroup
              title="Preference warnings"
              count={warnings.length}
              tone="warning"
              items={warnings}
              selectedId={selectedId}
              onSelect={onSelect}
              lookups={lookups}
            />
          </>
        )}
      </div>
    </section>
  );
}
