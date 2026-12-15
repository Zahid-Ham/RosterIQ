import { useEffect, useRef, useState } from 'react';
import { Check, Info, Loader2, MoreHorizontal, Search, Upload, X } from 'lucide-react';
import { formatMonthShort } from '../../../utils/rosterUtils.js';
import { formatCoveragePct } from '../../../utils/coverageUtils.js';

const CELL_STYLES = {
  covered: { bg: '#E5F5EC', text: '#17643D', border: '#CBEAD8' },
  understaffed: { bg: '#FFF3D5', text: '#875600', border: '#F5DFAA' },
  uncovered: { bg: '#FBE7E7', text: '#A33131', border: '#F2C9C9' },
  closed: { bg: '#EEF1F4', text: '#667085', border: '#E0E4E8' },
  unknown: { bg: '#FFFFFF', text: '#667085', border: '#CBD5E1' },
};

const POD_BADGE = {
  'Pod A': 'bg-brand-soft text-brand',
  'Pod B': 'bg-[#fef6e4] text-[#875600]',
  'Pod C': 'bg-[#e4edfc] text-[#244b91]',
};

function pctPillCls(pct) {
  if (pct == null) return 'bg-surface-muted text-content-muted';
  if (pct >= 100) return 'bg-[#e7f6ec] text-[#16803d]';
  if (pct >= 85) return 'bg-[#fef6e4] text-[#b7791f]';
  return 'bg-[#fdecec] text-[#c93636]';
}

export function ProcessBrandCoverageGrid({
  year,
  month,
  processName,
  rows = [],
  totalRowCount,
  pods = [],
  dayColumns = [],
  holidayDates,
  filters,
  onFilterChange,
  onClearFilters,
  selectedDate,
  onSelectDate,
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
  onSelectCoverageCell,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const hasFilters = Boolean(filters.search || filters.podId || filters.coverageState);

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
    <section
      aria-label="Daily staffing coverage by brand"
      className="rounded-lg border border-border bg-surface shadow-xs"
    >
      {/* Toolbar */}
      <div className="flex flex-col gap-2.5 border-b border-border px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-1 flex items-center gap-1.5">
            <h2 className="text-[15.5px] font-semibold text-content">
              Daily staffing coverage by brand
            </h2>
            <span
              title="Fulfilled = min(assigned, required) per brand-process-day before aggregation. Overstaffing on one brand never compensates for understaffing on another."
              className="inline-flex cursor-help text-content-muted"
              aria-label="Coverage calculation info"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>

          <div className="relative min-w-[170px] flex-1 sm:flex-none sm:w-44">
            <label htmlFor="proc-brand-search" className="sr-only">
              Search brands
            </label>
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-content-muted"
              aria-hidden="true"
            />
            <input
              id="proc-brand-search"
              type="search"
              value={filters.search}
              onChange={(e) => onFilterChange({ search: e.target.value })}
              placeholder="Search brands..."
              className="h-9 w-full rounded-md border border-border-strong bg-surface pl-8 pr-2.5 text-[13px] text-content placeholder:text-content-muted focus:border-brand focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by pod"
            value={filters.podId}
            onChange={(e) => onFilterChange({ podId: e.target.value })}
            className={selectCls}
          >
            <option value="">All pods</option>
            {pods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by coverage state"
            value={filters.coverageState}
            onChange={(e) => onFilterChange({ coverageState: e.target.value })}
            className={selectCls}
          >
            <option value="">All coverage states</option>
            <option value="covered">Fully covered</option>
            <option value="shortage">Has staffing shortages</option>
            <option value="uncovered">Has uncovered days</option>
            <option value="no_demand">No staffing demand</option>
            <option value="unknown">Unknown / incomplete</option>
          </select>

          {hasFilters && (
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
            title="Validates the complete roster across all brands, pods, and processes"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-brand bg-surface px-3 text-[13px] font-medium text-brand hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-45"
          >
            {validating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{validating ? 'Validating…' : 'Validate roster'}</span>
          </button>

          <button
            type="button"
            onClick={onPublish}
            disabled={!canPublish || publishing}
            title={!canPublish ? publishDisabledReason : 'Publishes the complete roster for all processes'}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand px-3 text-[13px] font-medium text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-45"
          >
            {publishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{publishing ? 'Publishing…' : 'Publish roster'}</span>
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((p) => !p)}
              aria-label="More roster actions"
              aria-expanded={menuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border-strong bg-surface text-content-secondary hover:bg-surface-muted"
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

      {/* Cross-Brand Matrix */}
      <div className="max-h-[420px] overflow-auto">
        <table
          role="grid"
          aria-label={`${processName} cross-brand coverage for ${formatMonthShort(year, month)}`}
          className="w-max min-w-full border-collapse text-left text-[12px]"
        >
          <thead className="sticky top-0 z-20">
            <tr className="border-b border-border bg-surface-muted text-[11px] text-content-secondary">
              <th
                rowSpan={2}
                className="sticky left-0 z-30 w-[196px] min-w-[196px] border-r border-border/60 bg-surface-muted px-3 py-2 text-xs font-semibold text-content"
              >
                Brand ({rows.length}{totalRowCount !== rows.length ? ` of ${totalRowCount}` : ''})
              </th>
              <th
                rowSpan={2}
                className="sticky left-[196px] z-30 w-[72px] min-w-[72px] border-r border-border/60 bg-surface-muted px-2 py-2 text-xs font-semibold text-content"
              >
                Pod
              </th>
              <th
                rowSpan={2}
                className="sticky left-[268px] z-30 w-[68px] min-w-[68px] border-r border-border/60 bg-surface-muted px-2 py-2 text-right text-xs font-semibold text-content"
              >
                Required
              </th>
              <th
                rowSpan={2}
                className="sticky left-[336px] z-30 w-[68px] min-w-[68px] border-r border-border/60 bg-surface-muted px-2 py-2 text-right text-xs font-semibold text-content"
              >
                Assigned
              </th>
              <th
                rowSpan={2}
                className="sticky left-[404px] z-30 w-[78px] min-w-[78px] border-r border-border bg-surface-muted px-2 py-2 text-center text-xs font-semibold text-content"
              >
                Coverage
              </th>
              <th
                colSpan={dayColumns.length}
                className="border-b border-border/60 bg-surface-muted px-3 py-1.5 text-left text-xs font-semibold text-content"
              >
                {formatMonthShort(year, month)}
              </th>
            </tr>
            <tr className="border-b border-border bg-surface-muted text-[10.5px]">
              {dayColumns.map((col) => {
                const isHol = holidayDates.has(col.iso);
                const isSel = col.iso === selectedDate;
                return (
                  <th
                    key={col.iso}
                    className={`w-[36px] min-w-[36px] px-0.5 py-1 text-center font-medium leading-tight ${
                      isSel
                        ? 'bg-brand-soft text-brand'
                        : isHol
                        ? 'text-[#a33131]'
                        : col.isSunday
                        ? 'text-[#c93636]'
                        : 'text-content-secondary'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectDate(isSel ? '' : col.iso)}
                      title={`Filter shortages to ${col.iso}`}
                      className="w-full rounded py-0.5 hover:bg-surface-muted"
                    >
                      <div>{col.weekday}</div>
                      <div className="font-semibold">{col.day}</div>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-border/70">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={5 + dayColumns.length}
                  className="px-4 py-10 text-center text-sm text-content-secondary"
                >
                  No brands match the current filters for this process.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.bpId} className="group hover:bg-surface-muted/40">
                  <td className="sticky left-0 z-10 w-[196px] min-w-[196px] border-r border-border/60 bg-surface px-3 py-2 font-semibold text-content group-hover:bg-surface-muted">
                    <div className="truncate">
                      {row.brandCode} – {row.brandName}
                    </div>
                  </td>
                  <td className="sticky left-[196px] z-10 w-[72px] min-w-[72px] border-r border-border/60 bg-surface px-2 py-2 group-hover:bg-surface-muted">
                    <span
                      className={`inline-flex rounded px-1.5 py-0.5 text-[10.5px] font-medium ${
                        POD_BADGE[row.podName] || 'bg-surface-muted text-content-secondary'
                      }`}
                    >
                      {row.podName}
                    </span>
                  </td>
                  <td className="sticky left-[268px] z-10 w-[68px] min-w-[68px] border-r border-border/60 bg-surface px-2 py-2 text-right font-medium text-content group-hover:bg-surface-muted">
                    {row.requiredTotal.toLocaleString()}
                  </td>
                  <td className="sticky left-[336px] z-10 w-[68px] min-w-[68px] border-r border-border/60 bg-surface px-2 py-2 text-right font-semibold text-content group-hover:bg-surface-muted">
                    {row.assignedTotal.toLocaleString()}
                  </td>
                  <td className="sticky left-[404px] z-10 w-[78px] min-w-[78px] border-r border-border bg-surface px-2 py-2 text-center group-hover:bg-surface-muted">
                    <span
                      className={`inline-flex rounded px-2 py-0.5 text-[11px] font-semibold ${pctPillCls(
                        row.coveragePct
                      )}`}
                    >
                      {formatCoveragePct(row.coveragePct)}
                    </span>
                  </td>

                  {row.cells.map((cell) => {
                    const style = CELL_STYLES[cell.status] || CELL_STYLES.unknown;
                    const text =
                      cell.status === 'closed'
                        ? '—'
                        : cell.status === 'unknown'
                        ? '?'
                        : `${cell.actual}/${cell.required}`;
                    const ariaLabel = `${row.brandName}, ${row.processName}, ${cell.date}, ${
                      cell.status === 'closed'
                        ? 'closed'
                        : cell.status === 'unknown'
                        ? 'unknown data'
                        : `${cell.required} required, ${cell.actual} assigned${
                            cell.shortfall > 0 ? `, ${cell.shortfall} shortfall` : ''
                          }, ${cell.coveragePct}% coverage`
                    }`;

                    return (
                      <td
                        key={cell.date}
                        className={`w-[36px] min-w-[36px] p-0.5 text-center align-middle ${
                          cell.date === selectedDate ? 'bg-brand-soft/35' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectCoverageCell(row, cell)}
                          title={ariaLabel}
                          aria-label={ariaLabel}
                          className="mx-auto flex h-[27px] w-[30px] items-center justify-center rounded-[5px] border text-[10.5px] font-semibold transition-transform hover:scale-105 focus-visible:z-10"
                          style={{
                            backgroundColor: style.bg,
                            color: style.text,
                            borderColor: style.border,
                          }}
                        >
                          {text}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border px-4 py-2.5 text-xs text-content-secondary">
        <span className="font-semibold text-content">Legend:</span>
        {[
          { key: 'covered', text: '1/1', label: 'Full coverage (Required met)' },
          { key: 'understaffed', text: '1/2', label: 'Partial coverage' },
          { key: 'uncovered', text: '0/1', label: 'Uncovered (Shortfall)' },
          { key: 'closed', text: '—', label: 'Closed (Not operating)' },
          { key: 'unknown', text: '?', label: 'Unknown / missing' },
        ].map((item) => {
          const st = CELL_STYLES[item.key];
          return (
            <span key={item.key} className="inline-flex items-center gap-1.5">
              <span
                className="inline-flex h-5 min-w-[26px] items-center justify-center rounded border px-1 text-[10.5px] font-semibold"
                style={{ backgroundColor: st.bg, color: st.text, borderColor: st.border }}
              >
                {item.text}
              </span>
              <span>{item.label}</span>
            </span>
          );
        })}
      </div>
    </section>
  );
}
