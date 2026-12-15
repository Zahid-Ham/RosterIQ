import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { Modal } from '../common/Modal.jsx';
import { FormField } from '../common/FormField.jsx';
import { formatDateLong } from '../../utils/rosterUtils.js';

const inputCls =
  'w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-content focus:border-brand focus:outline-none';

export function ScheduleEditDialog({
  open,
  roster,
  employee,
  isoDate,
  dayRecord,
  allocations = [],
  brandProcessesById,
  brandsById,
  processesById,
  onClose,
  onPreview,
  onApply,
}) {
  const [status, setStatus] = useState('W');
  const [selectedBpIds, setSelectedBpIds] = useState([]);
  const [locked, setLocked] = useState(false);
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open && dayRecord) {
      setStatus(dayRecord.status === 'O' ? 'O' : 'W');
      setSelectedBpIds((dayRecord.assignments || []).map((a) => a.brandProcessId));
      setLocked(Boolean(dayRecord.locked));
      setReason('');
      setPreview(null);
      setError(null);
    }
  }, [open, dayRecord]);

  const eligibleBps = useMemo(() => {
    if (!employee || !isoDate) return [];
    const seen = new Set();
    const list = [];
    for (const alc of allocations) {
      if (alc.employeeId !== employee.id || !alc.active) continue;
      if (isoDate < alc.effectiveFrom) continue;
      if (alc.effectiveTo && isoDate > alc.effectiveTo) continue;
      if (seen.has(alc.brandProcessId)) continue;
      const bp = brandProcessesById.get(alc.brandProcessId);
      if (!bp) continue;
      seen.add(alc.brandProcessId);
      list.push({
        bpId: bp.id,
        allocationType: alc.allocationType,
        effortMinutes: bp.effortMinutes,
        label: `${brandsById.get(bp.brandId)?.name || bp.brandId} — ${
          processesById.get(bp.processId)?.code || bp.processId
        }`,
      });
    }
    return list;
  }, [allocations, employee, isoDate, brandProcessesById, brandsById, processesById]);

  if (!open || !employee || !isoDate || !roster) return null;

  const buildPayload = () => ({
    expectedRevision: roster.revision,
    reason: reason.trim(),
    edits: [
      {
        employeeId: employee.id,
        date: isoDate,
        status,
        assignments:
          status === 'W'
            ? selectedBpIds.map((bpId) => ({ brandProcessId: bpId }))
            : [],
        locked,
      },
    ],
  });

  const handlePreview = async () => {
    setPreviewing(true);
    setError(null);
    try {
      const res = await onPreview(buildPayload());
      setPreview(res);
    } catch (err) {
      setError(err?.message || 'Unable to compute edit impact preview.');
      setPreview(null);
    } finally {
      setPreviewing(false);
    }
  };

  const handleApply = async (e) => {
    e.preventDefault();
    setApplying(true);
    setError(null);
    try {
      await onApply(buildPayload());
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to apply schedule change.');
    } finally {
      setApplying(false);
    }
  };

  const toggleBp = (bpId) => {
    setPreview(null);
    setSelectedBpIds((prev) =>
      prev.includes(bpId) ? prev.filter((id) => id !== bpId) : [...prev, bpId]
    );
  };

  return (
    <Modal
      open={open}
      title={`Edit schedule: ${employee.fullName} (${formatDateLong(isoDate)})`}
      onClose={() => {
        if (!applying) onClose();
      }}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleApply} className="space-y-4 text-xs">
        {error && (
          <div
            role="alert"
            className="rounded border border-status-danger/30 bg-status-danger-bg px-3 py-2 text-status-danger"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField id="edit-status" label="Employee-day status">
            <select
              id="edit-status"
              className={inputCls}
              value={status}
              onChange={(e) => {
                setPreview(null);
                setStatus(e.target.value);
              }}
            >
              <option value="W">W — Working</option>
              <option value="O">O — Weekly off</option>
            </select>
          </FormField>

          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-xs text-content">
              <input
                type="checkbox"
                checked={locked}
                onChange={(e) => {
                  setPreview(null);
                  setLocked(e.target.checked);
                }}
              />
              Lock decision against regeneration
            </label>
          </div>
        </div>

        {status === 'W' && (
          <div>
            <div className="mb-1.5 text-xs font-medium text-content-secondary">
              Eligible assignments ({selectedBpIds.length} selected)
            </div>
            {eligibleBps.length === 0 ? (
              <p className="rounded border border-dashed border-border px-3 py-2 text-content-muted">
                No effective allocations for this employee on {isoDate}.
              </p>
            ) : (
              <div className="max-h-40 space-y-1 overflow-y-auto rounded border border-border p-2">
                {eligibleBps.map((item) => (
                  <label
                    key={item.bpId}
                    className="flex cursor-pointer items-center justify-between rounded px-2 py-1.5 hover:bg-surface-muted"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedBpIds.includes(item.bpId)}
                        onChange={() => toggleBp(item.bpId)}
                      />
                      <span className="font-medium text-content">{item.label}</span>
                      <span className="text-[11px] text-content-muted">
                        ({item.allocationType})
                      </span>
                    </span>
                    <span className="text-content-secondary">{item.effortMinutes}m</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}

        <FormField id="edit-reason" label="Reason / audit note (optional)">
          <input
            id="edit-reason"
            className={inputCls}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Manual coverage adjustment"
          />
        </FormField>

        {/* Backend Impact Preview */}
        {preview && (
          <div
            role="region"
            aria-label="Edit impact preview"
            className={`rounded-md border p-3 ${
              preview.isValid
                ? 'border-status-success/30 bg-status-success-bg/50'
                : 'border-status-warning/40 bg-status-warning-bg/60'
            }`}
          >
            <div className="mb-2 flex items-center gap-2 font-semibold text-content">
              {preview.isValid ? (
                <CheckCircle2 className="h-4 w-4 text-status-success" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-status-warning" aria-hidden="true" />
              )}
              <span>
                {preview.isValid
                  ? 'Valid change — roster remains publishable'
                  : 'Warning — introduces blocking conflict(s); draft will be invalid'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div>
                <span className="text-content-muted">Coverage: </span>
                <span className="font-semibold text-content">
                  {preview.beforeCoveragePercentage ?? 'N/A'}% →{' '}
                  {preview.afterCoveragePercentage ?? 'N/A'}%
                </span>
              </div>
              <div>
                <span className="text-content-muted">Shortfall: </span>
                <span className="font-semibold text-content">
                  {preview.beforeShortfall} → {preview.afterShortfall}
                </span>
              </div>
              <div>
                <span className="text-content-muted">Blocking: </span>
                <span className="font-semibold text-content">
                  {preview.beforeBlockingConflicts} → {preview.afterBlockingConflicts}
                </span>
              </div>
            </div>
            {preview.newConflicts.length > 0 && (
              <ul className="mt-2 space-y-1 text-[11px] text-status-danger">
                {preview.newConflicts.slice(0, 4).map((c) => (
                  <li key={c.id}>• {c.title}: {c.description}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <button
            type="button"
            onClick={handlePreview}
            disabled={previewing || applying}
            className="inline-flex items-center gap-1.5 rounded-md border border-brand bg-surface px-3 py-1.5 text-xs font-medium text-brand hover:bg-brand-soft disabled:opacity-50"
          >
            {previewing && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            Preview impact
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={applying}
              className="rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-content hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={applying}
              className="inline-flex items-center gap-1.5 rounded-md bg-brand px-4 py-1.5 text-xs font-medium text-white hover:bg-brand-hover disabled:opacity-50"
            >
              {applying && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Apply changes
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
