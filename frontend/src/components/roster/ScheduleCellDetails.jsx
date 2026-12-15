import { AlertTriangle, Lock, Pencil } from 'lucide-react';
import { Modal } from '../common/Modal.jsx';
import { STATUS_META, formatDateLong } from '../../utils/rosterUtils.js';

export function ScheduleCellDetails({
  open,
  employee,
  podName,
  dayRecord,
  isoDate,
  conflicts = [],
  brandsById,
  processesById,
  readOnly = false,
  onClose,
  onEdit,
}) {
  if (!open || !employee || !isoDate) return null;

  const statusMeta = STATUS_META[dayRecord?.status] || STATUS_META.U;
  const assignments = dayRecord?.assignments || [];
  const isMandatoryLocked = ['L', 'C', 'H', 'U'].includes(dayRecord?.status);

  return (
    <Modal
      open={open}
      title={`${employee.fullName} — ${formatDateLong(isoDate)}`}
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex h-6 w-6 items-center justify-center rounded font-bold"
              style={{ backgroundColor: statusMeta.bg, color: statusMeta.text }}
            >
              {statusMeta.code}
            </span>
            <span className="text-sm font-semibold text-content">{statusMeta.label}</span>
            {dayRecord?.locked && (
              <span className="inline-flex items-center gap-1 rounded border border-border-strong bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-content-secondary">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Locked
              </span>
            )}
          </div>
          <span className="text-content-muted">
            {employee.employeeCode} · {podName}
          </span>
        </div>

        <dl className="grid grid-cols-3 gap-2 rounded-md border border-border bg-surface-muted/50 p-3">
          <div>
            <dt className="text-content-muted">Assigned</dt>
            <dd className="mt-0.5 font-semibold text-content">
              {dayRecord?.totalAssignedMinutes ?? 0}m
            </dd>
          </div>
          <div>
            <dt className="text-content-muted">Capacity</dt>
            <dd className="mt-0.5 font-semibold text-content">
              {dayRecord?.dailyCapacityMinutes ?? 480}m
            </dd>
          </div>
          <div>
            <dt className="text-content-muted">Remaining</dt>
            <dd className="mt-0.5 font-semibold text-content">
              {dayRecord?.remainingCapacityMinutes ?? 480}m
            </dd>
          </div>
        </dl>

        <div>
          <h3 className="mb-1.5 text-xs font-semibold text-content">
            Assignments ({assignments.length})
          </h3>
          {assignments.length === 0 ? (
            <p className="rounded border border-dashed border-border px-3 py-3 text-content-secondary">
              {dayRecord?.status === 'W'
                ? 'Working day with no scheduled assignments (available backup capacity; not counted toward process coverage).'
                : `No work assignments on ${statusMeta.label.toLowerCase()} day.`}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {assignments.map((a) => {
                const brand = brandsById.get(a.brandId)?.name || a.brandId;
                const proc = processesById.get(a.processId)?.name || a.processId;
                return (
                  <li
                    key={a.brandProcessId}
                    className="flex items-center justify-between rounded border border-border bg-surface px-3 py-2"
                  >
                    <div>
                      <div className="font-medium text-content">
                        {brand} — {proc}
                      </div>
                      <div className="text-[11px] text-content-muted">
                        {a.allocationType === 'primary' ? 'Primary' : 'Backup'} ·{' '}
                        {a.assignmentMode === 'fixed'
                          ? `Fixed (${a.shiftStart}–${a.shiftEnd})`
                          : 'Flexible'}
                      </div>
                    </div>
                    <span className="font-semibold text-content">{a.effortMinutes}m</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {conflicts.length > 0 && (
          <div>
            <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-status-danger">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Related conflicts & warnings ({conflicts.length})
            </h3>
            <ul className="space-y-1.5">
              {conflicts.map((c) => (
                <li
                  key={c.id}
                  className={`rounded border px-3 py-2 ${
                    c.blocking
                      ? 'border-status-danger/30 bg-status-danger-bg text-status-danger'
                      : 'border-status-warning/30 bg-status-warning-bg text-status-warning'
                  }`}
                >
                  <div className="font-semibold">{c.title}</div>
                  <div className="mt-0.5 text-content-secondary">{c.description}</div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-border pt-3">
          {isMandatoryLocked ? (
            <span className="text-[11px] text-content-muted">
              Mandatory absence/holiday — edit in Availability or Working Rules.
            </span>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-content hover:bg-surface-muted"
            >
              Close
            </button>
            {!readOnly && !isMandatoryLocked && (
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center gap-1.5 rounded-md bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-hover"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit schedule
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
