import { useState } from 'react';
import { Calendar, Eye, MoreHorizontal } from 'lucide-react';
import {
  LifecycleStatusBadge,
  SolverStatusBadge,
  ValidationStatusBadge,
} from './RosterStatus.jsx';
import { Modal } from '../common/Modal.jsx';
import { ConfirmDialog } from '../common/ConfirmDialog.jsx';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthYear(month, year) {
  return `${MONTH_NAMES[(month || 1) - 1] || month} ${year}`;
}

function formatTimestamp(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-IN', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return iso;
  }
}

function coverageClass(pct) {
  if (pct == null) return 'text-content-muted';
  if (pct >= 100) return 'text-[#16803d]';
  if (pct >= 85) return 'text-[#b7791f]';
  return 'text-[#c93636]';
}

export function RecentRosterTable({
  rosters = [],
  onSelectRoster,
  onValidate,
  onPublish,
  onArchive,
}) {
  const [menuId, setMenuId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState(false);

  const canPublish = (r) =>
    r.lifecycleStatus !== 'published' &&
    r.lifecycleStatus !== 'archived' &&
    !r.isStale &&
    (r.solverStatus === 'optimal' || r.solverStatus === 'feasible') &&
    r.validationStatus === 'valid' &&
    (r.blockingConflictCount ?? 0) === 0;

  const executeConfirm = async () => {
    if (!confirmAction) return;
    setBusy(true);
    try {
      if (confirmAction.type === 'publish') {
        await onPublish(confirmAction.roster);
      } else if (confirmAction.type === 'archive') {
        await onArchive(confirmAction.roster);
      }
      setConfirmAction(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Recent roster activity"
      className="rounded-lg border border-border bg-surface p-5 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[16px] font-semibold text-content">Recent roster activity</h2>
      </div>

      {rosters.length === 0 ? (
        <div className="rounded border border-dashed border-border bg-surface-muted/40 px-4 py-8 text-center text-sm text-content-secondary">
          No rosters have been generated yet. Click <strong>Generate roster</strong> above to create your first monthly schedule.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-border bg-surface-muted/60 text-xs font-medium text-content-secondary">
                <th className="rounded-l px-3 py-2.5">Roster</th>
                <th className="px-3 py-2.5">Month</th>
                <th className="px-3 py-2.5">Solver status</th>
                <th className="px-3 py-2.5">Coverage</th>
                <th className="px-3 py-2.5">Validation</th>
                <th className="px-3 py-2.5">Lifecycle status</th>
                <th className="px-3 py-2.5">Updated</th>
                <th className="rounded-r px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {rosters.map((r) => {
                const pct = r.metrics?.coveragePercentage;
                const pctLabel =
                  pct == null ? 'N/A' : `${Number(pct).toFixed(Number(pct) % 1 === 0 ? 0 : 2)}%`;
                return (
                  <tr
                    key={r.id}
                    className="transition-colors hover:bg-surface-muted/50"
                  >
                    <td className="px-3 py-3 font-medium text-content">
                      <button
                        type="button"
                        onClick={() => onSelectRoster && onSelectRoster(r)}
                        className="inline-flex items-center gap-2 text-left hover:text-brand"
                      >
                        <Calendar className="h-4 w-4 shrink-0 text-content-muted" aria-hidden="true" />
                        <span>{r.name}</span>
                      </button>
                    </td>
                    <td className="px-3 py-3 text-content-secondary">
                      {formatMonthYear(r.month, r.year)}
                    </td>
                    <td className="px-3 py-3">
                      <SolverStatusBadge status={r.solverStatus} />
                    </td>
                    <td className={`px-3 py-3 font-semibold ${coverageClass(pct)}`}>
                      {pctLabel}
                    </td>
                    <td className="px-3 py-3">
                      <ValidationStatusBadge status={r.isStale ? 'stale' : r.validationStatus} />
                    </td>
                    <td className="px-3 py-3">
                      <LifecycleStatusBadge status={r.lifecycleStatus} />
                    </td>
                    <td className="px-3 py-3 text-content-secondary">
                      {formatTimestamp(r.updatedAt || r.generatedAt)}
                    </td>
                    <td className="relative px-3 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetail(r)}
                          aria-label={`View details for ${r.name}`}
                          className="rounded border border-border bg-surface p-1.5 text-content-secondary hover:bg-surface-muted hover:text-content"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setMenuId((prev) => (prev === r.id ? null : r.id))}
                          aria-label={`More actions for ${r.name}`}
                          aria-expanded={menuId === r.id}
                          className="rounded border border-border bg-surface p-1.5 text-content-secondary hover:bg-surface-muted hover:text-content"
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      {menuId === r.id && (
                        <div
                          role="menu"
                          className="absolute right-3 z-20 mt-1 w-40 rounded-md border border-border bg-surface py-1 text-left shadow-sm"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuId(null);
                              onValidate && onValidate(r);
                            }}
                            className="block w-full px-3 py-1.5 text-xs text-content-secondary hover:bg-surface-muted hover:text-content"
                          >
                            Validate
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            disabled={!canPublish(r)}
                            onClick={() => {
                              setMenuId(null);
                              setConfirmAction({ type: 'publish', roster: r });
                            }}
                            className="block w-full px-3 py-1.5 text-xs text-content-secondary hover:bg-surface-muted hover:text-content disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Publish
                          </button>
                          {r.lifecycleStatus !== 'archived' && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMenuId(null);
                                setConfirmAction({ type: 'archive', roster: r });
                              }}
                              className="block w-full px-3 py-1.5 text-xs text-status-danger hover:bg-status-danger-bg"
                            >
                              Archive
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Interim Detail Modal (full Roster Planner arrives in Frame 02) */}
      <Modal
        open={Boolean(detail)}
        title={detail ? `${detail.name} (rev ${detail.revision})` : ''}
        onClose={() => setDetail(null)}
        maxWidthClass="max-w-lg"
      >
        {detail && (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <SolverStatusBadge status={detail.solverStatus} />
              <ValidationStatusBadge status={detail.isStale ? 'stale' : detail.validationStatus} />
              <LifecycleStatusBadge status={detail.lifecycleStatus} />
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded border border-border bg-surface-muted/50 p-3">
              <div>
                <dt className="text-content-muted">Coverage</dt>
                <dd className="font-semibold text-content">
                  {detail.metrics?.coveragePercentage != null
                    ? `${detail.metrics.coveragePercentage}%`
                    : 'N/A'}
                </dd>
              </div>
              <div>
                <dt className="text-content-muted">Staffing shortfall</dt>
                <dd className="font-semibold text-content">{detail.metrics?.totalStaffingShortfall ?? 0}</dd>
              </div>
              <div>
                <dt className="text-content-muted">Blocking conflicts</dt>
                <dd className="font-semibold text-content">{detail.blockingConflictCount ?? 0}</dd>
              </div>
              <div>
                <dt className="text-content-muted">Preference warnings</dt>
                <dd className="font-semibold text-content">{detail.warningConflictCount ?? 0}</dd>
              </div>
              <div>
                <dt className="text-content-muted">Solve time</dt>
                <dd className="font-medium text-content">{detail.solverMetadata?.solveMs ?? 0} ms</dd>
              </div>
              <div>
                <dt className="text-content-muted">Primary / Backup assignments</dt>
                <dd className="font-medium text-content">
                  {detail.metrics?.primaryAssignments ?? 0} / {detail.metrics?.backupAssignments ?? 0}
                </dd>
              </div>
            </dl>
            {detail.solverMetadata?.note && (
              <p className="rounded border border-border bg-surface px-3 py-2 text-content-secondary">
                {detail.solverMetadata.note}
              </p>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'publish' ? 'Publish roster' : 'Archive roster'}
        message={
          confirmAction?.type === 'publish'
            ? `Publish "${confirmAction.roster.name}" (rev ${confirmAction.roster.revision})?`
            : confirmAction
            ? `Archive "${confirmAction.roster.name}"? Historical records will be preserved.`
            : ''
        }
        confirmLabel={confirmAction?.type === 'publish' ? 'Publish' : 'Archive'}
        variant={confirmAction?.type === 'publish' ? 'primary' : 'danger'}
        loading={busy}
        onConfirm={executeConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </section>
  );
}
