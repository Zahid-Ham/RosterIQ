import { Modal } from '../common/Modal.jsx';
import {
  LifecycleStatusBadge,
  SolverStatusBadge,
  ValidationStatusBadge,
} from '../dashboard/RosterStatus.jsx';

export function RevisionHistoryDialog({ open, rosterName, revisions = [], onClose }) {
  return (
    <Modal
      open={open}
      title={`Revision history — ${rosterName || 'Roster'}`}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      {revisions.length === 0 ? (
        <p className="text-xs text-content-secondary">No revision history available.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-border bg-surface-muted text-content-secondary">
              <tr>
                <th className="px-3 py-2">Rev</th>
                <th className="px-3 py-2">Solver</th>
                <th className="px-3 py-2">Validation</th>
                <th className="px-3 py-2">Lifecycle</th>
                <th className="px-3 py-2">Coverage</th>
                <th className="px-3 py-2">Conflicts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {revisions.map((r) => (
                <tr key={r.revision}>
                  <td className="px-3 py-2 font-mono font-semibold">r{r.revision}</td>
                  <td className="px-3 py-2"><SolverStatusBadge status={r.solverStatus} /></td>
                  <td className="px-3 py-2"><ValidationStatusBadge status={r.validationStatus} /></td>
                  <td className="px-3 py-2"><LifecycleStatusBadge status={r.lifecycleStatus} /></td>
                  <td className="px-3 py-2 font-semibold">
                    {r.metrics?.coveragePercentage != null ? `${r.metrics.coveragePercentage}%` : 'N/A'}
                  </td>
                  <td className="px-3 py-2">{r.blockingConflictCount} blocking</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
