import { AlertTriangle, Lock, Pencil } from 'lucide-react';
import { STATUS_META, formatDateLong } from '../../../utils/rosterUtils.js';
import { formatDuration } from '../../../utils/employeeRosterUtils.js';

export function EmployeeDayDetails({
  employee,
  selectedDate,
  dayRecord,
  conflicts = [],
  brandsById,
  processesById,
  readOnly = false,
  onEdit,
  onNavigateBrand,
  onNavigateProcess,
}) {
  const statusMeta = dayRecord ? STATUS_META[dayRecord.status] || STATUS_META.U : null;
  const isMandatoryLocked = dayRecord && ['L', 'C', 'H', 'U'].includes(dayRecord.status);
  const assignments = dayRecord?.assignments || [];

  const assignedMin = Number(dayRecord?.totalAssignedMinutes || 0);
  const availableCap =
    dayRecord?.status === 'W'
      ? Number(dayRecord?.dailyCapacityMinutes ?? employee?.dailyCapacityMinutes ?? 480)
      : 0;
  const remainingMin = availableCap - assignedMin;
  const isOverloaded = dayRecord?.status === 'W' && assignedMin > availableCap;

  return (
    <section
      aria-label={`Schedule details for ${selectedDate}`}
      className="flex flex-col rounded-lg border border-border bg-surface p-4 shadow-xs"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[14.5px] font-semibold text-content">
            Schedule details — {selectedDate ? formatDateLong(selectedDate) : '—'}
          </h2>
          {statusMeta && (
            <div className="mt-1 flex items-center gap-2 text-xs">
              <span
                className="inline-flex h-5 items-center rounded px-2 text-[11px] font-semibold"
                style={{ backgroundColor: statusMeta.bg, color: statusMeta.text }}
              >
                {statusMeta.code} — {statusMeta.label}
              </span>
              {dayRecord?.locked && (
                <span className="inline-flex items-center gap-1 rounded border border-border px-1.5 py-0.5 text-[10.5px] text-content-secondary">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Locked
                </span>
              )}
            </div>
          )}
        </div>

        {!readOnly && dayRecord && !isMandatoryLocked && (
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand px-3 text-xs font-medium text-white hover:bg-brand-hover"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit schedule
          </button>
        )}
      </div>

      {/* Workload & Capacity Summary */}
      <dl className="mb-3 grid grid-cols-3 gap-2 rounded-md border border-border bg-surface-muted/50 p-2.5 text-xs">
        <div>
          <dt className="text-content-muted">Assigned</dt>
          <dd className={`mt-0.5 font-semibold ${isOverloaded ? 'text-[#c93636]' : 'text-content'}`}>
            {formatDuration(assignedMin)}
          </dd>
        </div>
        <div>
          <dt className="text-content-muted">Available cap.</dt>
          <dd className="mt-0.5 font-semibold text-content">{formatDuration(availableCap)}</dd>
        </div>
        <div>
          <dt className="text-content-muted">{isOverloaded ? 'Overload' : 'Remaining'}</dt>
          <dd className={`mt-0.5 font-semibold ${isOverloaded ? 'text-[#c93636]' : 'text-[#16803d]'}`}>
            {isOverloaded
              ? `+${formatDuration(assignedMin - availableCap)}`
              : formatDuration(remainingMin)}
          </dd>
        </div>
      </dl>

      {/* Assignments Table */}
      <div className="mb-3">
        <h3 className="mb-1.5 text-xs font-semibold text-content">
          Scheduled assignments ({assignments.length})
        </h3>
        {!dayRecord ? (
          <p className="rounded border border-dashed border-border px-3 py-2.5 text-xs text-content-muted">
            No roster-day record found for this date.
          </p>
        ) : assignments.length === 0 ? (
          <p className="rounded border border-dashed border-border px-3 py-2.5 text-xs text-content-secondary">
            {dayRecord.status === 'W'
              ? 'Working day with no scheduled assignments (available backup capacity).'
              : `No assignments on ${statusMeta?.label?.toLowerCase() || 'non-working'} day.`}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead className="border-b border-border text-[11px] font-medium text-content-secondary">
                <tr>
                  <th className="pb-1.5 pr-2">Brand</th>
                  <th className="pb-1.5 pr-2">Process</th>
                  <th className="pb-1.5 pr-2">Role</th>
                  <th className="pb-1.5 pr-2 text-right">Effort</th>
                  <th className="pb-1.5">Window</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {assignments.map((a) => {
                  const brand = brandsById?.get(a.brandId);
                  const proc = processesById?.get(a.processId);
                  return (
                    <tr key={a.brandProcessId}>
                      <td className="py-1.5 pr-2">
                        <button
                          type="button"
                          onClick={() => onNavigateBrand && onNavigateBrand(a.brandId)}
                          className="font-medium text-brand hover:underline"
                        >
                          {brand ? `${brand.brandCode} – ${brand.name}` : a.brandId}
                        </button>
                      </td>
                      <td className="py-1.5 pr-2">
                        <button
                          type="button"
                          onClick={() => onNavigateProcess && onNavigateProcess(a.processId)}
                          className="text-brand hover:underline"
                        >
                          {proc?.code || a.processId}
                        </button>
                      </td>
                      <td className="py-1.5 pr-2 capitalize text-content-secondary">
                        {a.allocationType}
                      </td>
                      <td className="py-1.5 pr-2 text-right font-medium text-content">
                        {formatDuration(a.effortMinutes)}
                      </td>
                      <td className="py-1.5 text-[11px] text-content-secondary">
                        {a.assignmentMode === 'fixed' ? `${a.shiftStart}–${a.shiftEnd}` : 'Flexible'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {conflicts.length > 0 && (
        <div className="space-y-1.5">
          {conflicts.map((c) => (
            <div
              key={c.id}
              className={`flex items-start gap-2 rounded border px-2.5 py-2 text-xs ${
                c.blocking
                  ? 'border-status-danger/30 bg-status-danger-bg text-status-danger'
                  : 'border-status-warning/30 bg-status-warning-bg text-status-warning'
              }`}
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <div>
                <div className="font-semibold">{c.title}</div>
                <div className="text-[11px] text-content-secondary">{c.description}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
