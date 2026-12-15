import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Loader2, Lock, MoreHorizontal, Upload } from 'lucide-react';
import { STATUS_META, formatDateLong, formatMonthShort } from '../../../utils/rosterUtils.js';
import { buildMonthlyCalendarWeeks, formatDuration } from '../../../utils/employeeRosterUtils.js';

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function EmployeeMonthlyCalendar({
  year,
  month,
  employee,
  dayMap,
  conflictMap,
  brandsById,
  processesById,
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
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const weeks = buildMonthlyCalendarWeeks(year, month);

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

  return (
    <section
      aria-label="Monthly employee schedule"
      className="rounded-lg border border-border bg-surface shadow-xs"
    >
      {/* Toolbar */}
      <div className="flex flex-col gap-2.5 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[15.5px] font-semibold text-content">
            Monthly employee schedule — {formatMonthShort(year, month)}
          </h2>
          <p className="text-[11.5px] text-content-secondary">
            Click any date to inspect assignments, workload, and edit schedule details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onValidate}
            disabled={!canValidate || validating}
            title="Validates the complete roster across all employees"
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
            title={!canPublish ? publishDisabledReason : 'Publishes the complete roster for all employees'}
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

      {/* 7-Column Monday–Sunday Calendar */}
      <div className="overflow-x-auto p-3">
        <div className="min-w-[680px]">
          <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center text-[11.5px] font-semibold text-content-secondary">
            {WEEKDAY_HEADERS.map((wd, idx) => (
              <div key={wd} className={idx === 6 ? 'text-[#c93636]' : ''}>
                {wd}
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-cols-7 gap-1.5">
                {week.map((cell) => {
                  if (!cell.inCurrentMonth) {
                    return (
                      <div
                        key={cell.iso}
                        aria-hidden="true"
                        className="min-h-[82px] rounded-md border border-dashed border-border/60 bg-surface-muted/35 p-2 text-[11px] text-content-muted/60"
                      >
                        {cell.dayNumber}
                      </div>
                    );
                  }

                  const key = `${employee?.id}::${cell.iso}`;
                  const rec = dayMap?.get(key) || null;
                  const cellConflicts = conflictMap?.get(key) || [];
                  const hasBlocking = cellConflicts.some((c) => c.blocking);
                  const meta = rec ? STATUS_META[rec.status] || STATUS_META.U : null;
                  const isSelected = cell.iso === selectedDate;
                  const assignments = rec?.assignments || [];
                  const assignedMin = Number(rec?.totalAssignedMinutes || 0);
                  const capMin = Number(rec?.dailyCapacityMinutes ?? employee?.dailyCapacityMinutes ?? 480);
                  const isOverloaded = rec?.status === 'W' && assignedMin > capMin;

                  const ariaLabel = `${formatDateLong(cell.iso)}, ${
                    meta ? meta.label : 'Missing data'
                  }, ${assignments.length} assignment(s), ${formatDuration(assignedMin)} assigned, ${formatDuration(
                    rec?.status === 'W' ? capMin : 0
                  )} available capacity${hasBlocking ? ', blocking conflict' : ''}`;

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => onSelectDate(cell.iso)}
                      aria-label={ariaLabel}
                      aria-pressed={isSelected}
                      className={`flex min-h-[82px] flex-col rounded-md border p-2 text-left transition-colors ${
                        isSelected
                          ? 'border-brand ring-2 ring-brand/20'
                          : hasBlocking
                          ? 'border-[#c93636]'
                          : 'border-border hover:border-border-strong'
                      } bg-surface`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-1">
                        <span className="text-[12px] font-bold text-content">
                          {cell.dayNumber}
                        </span>
                        <div className="flex items-center gap-1">
                          {rec?.locked && (
                            <Lock className="h-3 w-3 text-content-muted" aria-hidden="true" />
                          )}
                          {hasBlocking && (
                            <AlertTriangle className="h-3 w-3 text-[#c93636]" aria-hidden="true" />
                          )}
                          {meta ? (
                            <span
                              className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                              style={{ backgroundColor: meta.bg, color: meta.text }}
                            >
                              {meta.code}
                            </span>
                          ) : (
                            <span className="rounded border border-dashed border-border-strong px-1.5 py-0.5 text-[10px] font-medium text-content-muted">
                              ?
                            </span>
                          )}
                        </div>
                      </div>

                      {!rec ? (
                        <span className="mt-1 text-[10.5px] text-content-muted">No record</span>
                      ) : rec.status !== 'W' ? (
                        <span className="mt-1 text-[10.5px] text-content-secondary">
                          {meta.label}
                        </span>
                      ) : assignments.length === 0 ? (
                        <span className="mt-1 text-[10.5px] text-content-muted">
                          Available (0m)
                        </span>
                      ) : (
                        <div className="flex flex-1 flex-col justify-between gap-1">
                          <div className="space-y-0.5">
                            {assignments.slice(0, 2).map((a) => (
                              <div
                                key={a.brandProcessId}
                                className="truncate text-[10px] font-medium text-content"
                              >
                                {brandsById?.get(a.brandId)?.brandCode || a.brandId} ·{' '}
                                {processesById?.get(a.processId)?.code || a.processId}
                              </div>
                            ))}
                            {assignments.length > 2 && (
                              <div className="text-[9.5px] text-content-muted">
                                +{assignments.length - 2} more
                              </div>
                            )}
                          </div>
                          <div
                            className={`text-[10px] font-semibold ${
                              isOverloaded ? 'text-[#c93636]' : 'text-[#17643D]'
                            }`}
                          >
                            {formatDuration(assignedMin)} / {formatDuration(capMin)}
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
