import { AlertTriangle } from 'lucide-react';
import { Modal } from '../../common/Modal.jsx';
import { formatDateLong } from '../../../utils/rosterUtils.js';
import { HEATMAP_META, formatCoveragePct } from '../../../utils/coverageUtils.js';

export function CoverageDetailDialog({
  open,
  row,
  cell,
  employeesById,
  podEmployeeIds,
  conflicts = [],
  onClose,
}) {
  if (!open || !row || !cell) return null;

  const meta = HEATMAP_META[cell.status] || HEATMAP_META.unknown;
  const relevantConflicts = conflicts.filter(
    (c) => c.date === cell.date && (c.brandProcessIds || []).includes(row.bpId)
  );

  return (
    <Modal
      open={open}
      title={`${row.brandCode} · ${row.processName} — ${formatDateLong(cell.date)}`}
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded border px-2.5 py-0.5 font-semibold"
            style={{
              backgroundColor: meta.bg,
              borderColor: meta.border,
              color: meta.text,
            }}
          >
            {meta.label}
          </span>
          <span className="text-content-secondary">{row.brandName}</span>
          {cell.hasExternalSupport && (
            <span className="rounded bg-[#e4edfc] px-2 py-0.5 text-[11px] font-medium text-[#244b91]">
              Includes cross-pod support
            </span>
          )}
        </div>

        <dl className="grid grid-cols-4 gap-2 rounded-md border border-border bg-surface-muted/50 p-3">
          <div>
            <dt className="text-content-muted">Required</dt>
            <dd className="mt-0.5 font-semibold text-content">{cell.required}</dd>
          </div>
          <div>
            <dt className="text-content-muted">Assigned</dt>
            <dd className="mt-0.5 font-semibold text-content">{cell.actual}</dd>
          </div>
          <div>
            <dt className="text-content-muted">Shortfall</dt>
            <dd
              className={`mt-0.5 font-semibold ${
                cell.shortfall > 0 ? 'text-status-danger' : 'text-content'
              }`}
            >
              {cell.shortfall}
            </dd>
          </div>
          <div>
            <dt className="text-content-muted">Coverage</dt>
            <dd className="mt-0.5 font-semibold text-content">
              {formatCoveragePct(cell.coveragePct)}
            </dd>
          </div>
        </dl>

        <div>
          <h3 className="mb-1.5 font-semibold text-content">
            Covering employees ({cell.assignedEmployeeIds.length})
          </h3>
          {cell.assignedEmployeeIds.length === 0 ? (
            <p className="rounded border border-dashed border-border px-3 py-2.5 text-content-secondary">
              {cell.operating
                ? 'No eligible employees are assigned on this operating day.'
                : 'Process is closed / zero demand on this date.'}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {cell.assignedEmployeeIds.map((eid) => {
                const emp = employeesById.get(eid);
                const isExternal = !podEmployeeIds.has(eid);
                return (
                  <li
                    key={eid}
                    className="flex items-center justify-between rounded border border-border bg-surface px-3 py-2"
                  >
                    <div>
                      <div className="font-medium text-content">
                        {emp ? emp.fullName : eid}
                      </div>
                      <div className="text-[11px] text-content-muted">
                        {emp?.employeeCode || eid}
                      </div>
                    </div>
                    {isExternal && (
                      <span className="rounded bg-[#e4edfc] px-2 py-0.5 text-[10.5px] font-medium text-[#244b91]">
                        Cross-pod backup
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {relevantConflicts.length > 0 && (
          <div>
            <h3 className="mb-1.5 flex items-center gap-1.5 font-semibold text-status-danger">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Related conflicts ({relevantConflicts.length})
            </h3>
            <ul className="space-y-1.5">
              {relevantConflicts.map((c) => (
                <li
                  key={c.id}
                  className="rounded border border-status-danger/30 bg-status-danger-bg px-3 py-2 text-status-danger"
                >
                  <div className="font-semibold">{c.title}</div>
                  <div className="mt-0.5 text-content-secondary">{c.description}</div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex justify-end border-t border-border pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-content hover:bg-surface-muted"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
