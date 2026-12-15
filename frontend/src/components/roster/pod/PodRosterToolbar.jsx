import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, MoreHorizontal, Search, Upload, X } from 'lucide-react';
import { STATUS_META } from '../../../utils/rosterUtils.js';

export function PodRosterToolbar({
  filters,
  onFilterChange,
  onClearFilters,
  brands,
  processes,
  dayColumns,
  availabilityDate,
  onAvailabilityDateChange,
  canValidate,
  canPublish,
  publishDisabledReason,
  validating,
  publishing,
  onValidate,
  onPublish,
  onOpenGenerate,
  onOpenRevisions,
  onOpenArchive,
  isArchived,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const hasActiveFilters = Boolean(
    filters.search || filters.brandId || filters.processId || filters.status
  );

  useEffect(() => {
    const onDoc = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const selectCls =
    'h-9 rounded-md border border-border-strong bg-surface px-2.5 text-[13px] text-content focus:border-brand focus:outline-none';

  return (
    <div className="flex flex-col gap-2.5 rounded-t-lg border border-b-0 border-border bg-surface px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1 sm:flex-none sm:w-52">
          <label htmlFor="pod-emp-search" className="sr-only">
            Search pod employees
          </label>
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted"
            aria-hidden="true"
          />
          <input
            id="pod-emp-search"
            type="search"
            value={filters.search}
            onChange={(e) => onFilterChange({ search: e.target.value })}
            placeholder="Search employees..."
            className="h-9 w-full rounded-md border border-border-strong bg-surface pl-8 pr-3 text-[13px] text-content placeholder:text-content-muted focus:border-brand focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by brand"
          value={filters.brandId}
          onChange={(e) => onFilterChange({ brandId: e.target.value })}
          className={selectCls}
        >
          <option value="">All brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by process"
          value={filters.processId}
          onChange={(e) => onFilterChange({ processId: e.target.value })}
          className={selectCls}
        >
          <option value="">All processes</option>
          {processes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          aria-label={`Filter by status on ${availabilityDate}`}
          title={`Filters employees by schedule status on ${availabilityDate}`}
          value={filters.status}
          onChange={(e) => onFilterChange({ status: e.target.value })}
          className={selectCls}
        >
          <option value="">All status</option>
          {Object.values(STATUS_META).map((m) => (
            <option key={m.code} value={m.code}>
              {m.code} — {m.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Availability date"
          value={availabilityDate}
          onChange={(e) => onAvailabilityDateChange(e.target.value)}
          className={selectCls}
          title="Date used for daily availability metric and status filter"
        >
          {dayColumns.map((c) => (
            <option key={c.iso} value={c.iso}>
              {c.weekday} {c.day}
            </option>
          ))}
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex h-9 items-center gap-1 rounded-md px-2 text-xs font-medium text-content-secondary hover:bg-surface-muted hover:text-content"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onValidate}
          disabled={!canValidate || validating}
          title="Validates the complete selected roster across all pods"
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-brand bg-surface px-3.5 text-[13px] font-medium text-brand transition-colors hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-45"
        >
          {validating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{validating ? 'Validating…' : 'Validate roster'}</span>
        </button>

        <button
          type="button"
          onClick={onPublish}
          disabled={!canPublish || publishing}
          title={!canPublish ? publishDisabledReason : 'Publishes the complete roster for all pods'}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-45"
        >
          {publishing ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{publishing ? 'Publishing…' : 'Publish roster'}</span>
        </button>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="More roster actions"
            aria-expanded={menuOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border-strong bg-surface text-content-secondary hover:bg-surface-muted hover:text-content"
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 z-30 mt-1.5 w-48 rounded-md border border-border bg-surface py-1 shadow-sm"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenGenerate();
                }}
                className="block w-full px-3 py-1.5 text-left text-xs text-content-secondary hover:bg-surface-muted hover:text-content"
              >
                Generate new roster
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenRevisions();
                }}
                className="block w-full px-3 py-1.5 text-left text-xs text-content-secondary hover:bg-surface-muted hover:text-content"
              >
                View revision history
              </button>
              {!isArchived && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenArchive();
                  }}
                  className="block w-full px-3 py-1.5 text-left text-xs text-status-danger hover:bg-status-danger-bg"
                >
                  Archive roster
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
