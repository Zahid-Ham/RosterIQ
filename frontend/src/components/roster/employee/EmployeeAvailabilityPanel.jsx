import { AlertTriangle } from 'lucide-react';
import { STATUS_META } from '../../../utils/rosterUtils.js';
import { formatDuration } from '../../../utils/employeeRosterUtils.js';

const BREAKDOWN_ORDER = ['W', 'O', 'L', 'C', 'H', 'U'];

export function EmployeeAvailabilityPanel({ empData, onSelectDate }) {
  const {
    employee,
    breakdown,
    approvedAbsences,
    preferredOffLabels,
    blockingConflicts,
    warningConflicts,
  } = empData;

  const totalDays =
    BREAKDOWN_ORDER.reduce((acc, k) => acc + (breakdown[k] || 0), 0) + (breakdown.unknown || 0);

  return (
    <section
      aria-label="Availability and scheduling preferences"
      className="space-y-4 rounded-lg border border-border bg-surface p-4 shadow-xs"
    >
      <h2 className="text-[14.5px] font-semibold text-content">
        Availability &amp; scheduling preferences
      </h2>

      {/* Mandatory Constraints vs Soft Preferences */}
      <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
        <div className="rounded-md border border-border bg-surface-muted/40 p-3">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-content-secondary">
            Mandatory constraints (hard)
          </div>
          <ul className="space-y-1 text-content">
            <li>Daily capacity: <strong>{formatDuration(employee?.dailyCapacityMinutes ?? 480)}</strong></li>
            <li>Weekly rest: <strong>{employee?.weeklyOffCount ?? 1} off / complete week</strong></li>
            <li>Public holidays: <strong>{employee?.worksOnPublicHolidays ? 'Available to work' : 'Entitled holiday off'}</strong></li>
            <li>Approved absences: <strong>{approvedAbsences.length} record(s)</strong></li>
          </ul>
        </div>

        <div className="rounded-md border border-border bg-surface-muted/40 p-3">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-content-secondary">
            Scheduling preferences (soft)
          </div>
          <ul className="space-y-1 text-content">
            <li>
              Preferred weekly off:{' '}
              <strong>{preferredOffLabels.length > 0 ? preferredOffLabels.join(', ') : 'None set'}</strong>
            </li>
            <li>
              Skills:{' '}
              <strong>{(employee?.skills || []).length > 0 ? employee.skills.join(', ') : 'None'}</strong>
            </li>
          </ul>
        </div>
      </div>

      {/* Monthly Schedule Breakdown */}
      <div>
        <div className="mb-1.5 text-xs font-semibold text-content">
          Monthly schedule breakdown ({totalDays} days)
        </div>
        <div className="mb-2 flex h-3 w-full overflow-hidden rounded bg-surface-muted">
          {BREAKDOWN_ORDER.map((code) => {
            const count = breakdown[code] || 0;
            if (count === 0 || totalDays === 0) return null;
            const meta = STATUS_META[code];
            return (
              <div
                key={code}
                title={`${meta.label}: ${count} day(s)`}
                style={{ width: `${(count / totalDays) * 100}%`, backgroundColor: meta.text }}
              />
            );
          })}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-content-secondary">
          {BREAKDOWN_ORDER.map((code) => {
            const meta = STATUS_META[code];
            return (
              <span key={code} className="inline-flex items-center gap-1">
                <span
                  className="inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-bold"
                  style={{ backgroundColor: meta.bg, color: meta.text }}
                >
                  {code}
                </span>
                <span>{breakdown[code] || 0}</span>
              </span>
            );
          })}
          {breakdown.unknown > 0 && (
            <span className="text-content-muted">Missing: {breakdown.unknown}</span>
          )}
        </div>
      </div>

      {/* Employee Conflicts & Warnings */}
      {(blockingConflicts.length > 0 || warningConflicts.length > 0) && (
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-content">
            <AlertTriangle className="h-3.5 w-3.5 text-[#b7791f]" aria-hidden="true" />
            <span>
              Conflicts: {blockingConflicts.length} blocking · {warningConflicts.length} warning(s)
            </span>
          </div>
          <ul className="max-h-28 space-y-1 overflow-y-auto text-[11.5px]">
            {[...blockingConflicts, ...warningConflicts].slice(0, 6).map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => c.date && onSelectDate && onSelectDate(c.date)}
                  className={`flex w-full items-start justify-between gap-2 rounded border px-2.5 py-1.5 text-left ${
                    c.blocking
                      ? 'border-status-danger/30 bg-status-danger-bg text-status-danger'
                      : 'border-status-warning/30 bg-status-warning-bg text-status-warning'
                  }`}
                >
                  <span className="truncate font-medium">{c.title}</span>
                  <span className="shrink-0 text-[10.5px] opacity-80">{c.date}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
