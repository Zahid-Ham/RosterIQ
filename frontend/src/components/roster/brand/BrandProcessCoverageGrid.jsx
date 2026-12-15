import { useEffect, useRef, useState } from 'react';
import { Calendar, Check, Info, Loader2, MoreHorizontal, Upload } from 'lucide-react';
import { formatMonthShort } from '../../../utils/rosterUtils.js';
import { formatCoveragePct } from '../../../utils/coverageUtils.js';

const CELL_STYLES = {
  covered: { bg: '#E5F5EC', text: '#17643D', border: '#CBEAD8' },
  understaffed: { bg: '#FFF3D5', text: '#875600', border: '#F5DFAA' },
  uncovered: { bg: '#FBE7E7', text: '#A33131', border: '#F2C9C9' },
  closed: { bg: '#EEF1F4', text: '#667085', border: '#E0E4E8' },
  unknown: { bg: '#FFFFFF', text: '#667085', border: '#CBD5E1' },
};

function pctPillCls(pct) {
  if (pct == null) return 'bg-surface-muted text-content-muted';
  if (pct >= 100) return 'bg-[#e7f6ec] text-[#16803d]';
  if (pct >= 85) return 'bg-[#fef6e4] text-[#b7791f]';
  return 'bg-[#fdecec] text-[#c93636]';
}

export function BrandProcessCoverageGrid({
  year,
  month,
  brandName,
  bpRows = [],
  dayColumns = [],
  holidayDates,
  processFilter,
  onProcessFilterChange,
  availableProcesses = [],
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

  const visibleRows = processFilter
    ? bpRows.filter((r) => r.processId === processFilter)
    : bpRows;

  return (
    <section
      aria-label="Daily staffing coverage by process"
      className="rounded-lg border border-border bg-surface shadow-xs"
    >
      {/* Header Toolbar */}
      <div className="flex flex-col gap-2.5 border-b border-border px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-1.5">
          <h2 className="text-[15.5px] font-semibold text-content">
            Daily staffing coverage by process
          </h2>
          <span
            title="Coverage % = fulfilled required staffing units / total required staffing units × 100 (capped at required per process-day). Closed days are excluded."
            className="inline-flex cursor-help text-content-muted"
            aria-label="Coverage calculation info"
          >
            <Info className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter processes"
            value={processFilter}
            onChange={(e) => onProcessFilterChange(e.target.value)}
            className="h-9 rounded-md border border-border-strong bg-surface px-2.5 text-[13px] text-content focus:border-brand focus:outline-none"
          >
            <option value="">All processes</option>
            {availableProcesses.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.code})
              </option>
            ))}
          </select>

          <div className="relative inline-flex items-center">
            <Calendar
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-content-secondary"
              aria-hidden="true"
            />
            <label htmlFor="brand-selected-date" className="sr-only">
              Selected date
            </label>
            <select
              id="brand-selected-date"
              value={selectedDate}
              onChange={(e) => onSelectDate(e.target.value)}
              className="h-9 rounded-md border border-border-strong bg-surface pl-8 pr-3 text-[13px] font-medium text-content focus:border-brand focus:outline-none"
            >
              {dayColumns.map((c) => (
                <option key={c.iso} value={c.iso}>
                  {c.iso} ({c.weekday})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onValidate}
            disabled={!canValidate || validating}
            title="Validates the complete roster across all brands and pods"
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
            title={!canPublish ? publishDisabledReason : 'Publishes the complete roster for all brands and pods'}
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

      {/* Ratio Coverage Grid */}
      <div className="overflow-x-auto">
        <table
          role="grid"
          aria-label={`${brandName} process staffing coverage for ${formatMonthShort(year, month)}`}
          className="w-max min-w-full border-collapse text-left text-[12.5px]"
        >
          <thead>
            <tr className="border-b border-border bg-surface-muted text-[11px] text-content-secondary">
              <th
                rowSpan={2}
                className="sticky left-0 z-20 w-[195px] min-w-[195px] border-r border-border/60 bg-surface-muted px-3 py-2 text-xs font-semibold text-content"
              >
                Process
              </th>
              <th
                rowSpan={2}
                className="sticky left-[195px] z-20 w-[64px] min-w-[64px] border-r border-border/60 bg-surface-muted px-2 py-2 text-right text-xs font-semibold text-content"
              >
                Req.
              </th>
              <th
                rowSpan={2}
                className="sticky left-[259px] z-20 w-[72px] min-w-[72px] border-r border-border/60 bg-surface-muted px-2 py-2 text-right text-xs font-semibold text-content"
              >
                Assigned
              </th>
              <th
                rowSpan={2}
                className="sticky left-[331px] z-20 w-[80px] min-w-[80px] border-r border-border bg-surface-muted px-2 py-2 text-center text-xs font-semibold text-content"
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
                      onClick={() => onSelectDate(col.iso)}
                      title={`Select ${col.iso} for resources & operating rules`}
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
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={4 + dayColumns.length}
                  className="px-4 py-8 text-center text-sm text-content-secondary"
                >
                  No active brand-process configurations match the current filter.
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => (
                <tr key={row.bpId} className="group hover:bg-surface-muted/40">
                  <td className="sticky left-0 z-10 w-[195px] min-w-[195px] border-r border-border/60 bg-surface px-3 py-2.5 font-semibold text-content group-hover:bg-surface-muted">
                    {row.processName} <span className="font-normal text-content-muted">({row.processCode})</span>
                  </td>
                  <td className="sticky left-[195px] z-10 w-[64px] min-w-[64px] border-r border-border/60 bg-surface px-2 py-2.5 text-right font-medium text-content group-hover:bg-surface-muted">
                    {row.requiredTotal.toLocaleString()}
                  </td>
                  <td className="sticky left-[259px] z-10 w-[72px] min-w-[72px] border-r border-border/60 bg-surface px-2 py-2.5 text-right font-semibold text-content group-hover:bg-surface-muted">
                    {row.assignedTotal.toLocaleString()}
                  </td>
                  <td className="sticky left-[331px] z-10 w-[80px] min-w-[80px] border-r border-border bg-surface px-2 py-2.5 text-center group-hover:bg-surface-muted">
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
                        : `${cell.required} required, ${cell.actual} assigned, ${cell.coveragePct}% coverage${
                            cell.shortfall > 0 ? `, shortfall ${cell.shortfall}` : ''
                          }${cell.overstaffed ? ', overstaffed' : ''}`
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
                          className="mx-auto flex h-[28px] w-[30px] items-center justify-center rounded-[5px] border text-[10.5px] font-semibold transition-transform hover:scale-105 focus-visible:z-10"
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

      {/* Coverage Legend */}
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
