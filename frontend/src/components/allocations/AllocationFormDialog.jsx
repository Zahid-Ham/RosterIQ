import { useEffect, useState } from 'react';
import { Modal } from '../common/Modal.jsx';
import { FormField } from '../common/FormField.jsx';

const inputCls =
  'w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-content focus:border-brand focus:outline-none';

export function AllocationFormDialog({
  open,
  employees,
  brandProcesses,
  brandsById,
  processesById,
  podsById,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState({
    employeeId: '',
    brandProcessId: '',
    allocationType: 'backup',
    effectiveFrom: '2026-12-01',
    effectiveTo: '',
  });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm({
      employeeId: employees.find((e) => e.active !== false)?.id || '',
      brandProcessId: brandProcesses.find((bp) => bp.active !== false)?.id || '',
      allocationType: 'backup',
      effectiveFrom: '2026-12-01',
      effectiveTo: '',
    });
  }, [open, employees, brandProcesses]);

  const selectedEmp = employees.find((e) => e.id === form.employeeId);
  const selectedBp = brandProcesses.find((bp) => bp.id === form.brandProcessId);
  const selectedBrand = selectedBp ? brandsById[selectedBp.brandId] : null;
  const isCrossPod = Boolean(
    selectedEmp?.podId && selectedBrand?.podId && selectedEmp.podId !== selectedBrand.podId
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.employeeId || !form.brandProcessId || !form.effectiveFrom) {
      setError('Employee, brand-process, and effective start date are required.');
      return;
    }
    if (form.effectiveTo && form.effectiveTo < form.effectiveFrom) {
      setError('Effective end date cannot be earlier than start date.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        employeeId: form.employeeId,
        brandProcessId: form.brandProcessId,
        allocationType: form.allocationType,
        effectiveFrom: form.effectiveFrom,
        effectiveTo: form.effectiveTo || null,
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to create allocation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title="Create allocation" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && (
          <div role="alert" className="rounded-md border border-[#f6d0d0] bg-[#fdecec] px-3 py-2 text-[12px] text-[#9b2c2c]">
            {error}
          </div>
        )}
        <FormField id="alc-emp" label="Employee" required>
          <select
            id="alc-emp"
            className={inputCls}
            value={form.employeeId}
            onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
          >
            <option value="">Select employee</option>
            {employees
              .filter((e) => e.active !== false)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} ({e.employeeCode}) — {podsById[e.podId]?.name || e.podId}
                </option>
              ))}
          </select>
        </FormField>

        <FormField id="alc-bp" label="Brand — Process" required>
          <select
            id="alc-bp"
            className={inputCls}
            value={form.brandProcessId}
            onChange={(e) => setForm({ ...form, brandProcessId: e.target.value })}
          >
            <option value="">Select brand process</option>
            {brandProcesses
              .filter((bp) => bp.active !== false)
              .map((bp) => {
                const b = brandsById[bp.brandId];
                const p = processesById[bp.processId];
                return (
                  <option key={bp.id} value={bp.id}>
                    {b?.name || bp.brandId} — {p?.name || bp.processId} ({bp.effortMinutes}m)
                  </option>
                );
              })}
          </select>
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField id="alc-role" label="Allocation Role" required>
            <select
              id="alc-role"
              className={inputCls}
              value={form.allocationType}
              onChange={(e) => setForm({ ...form, allocationType: e.target.value })}
            >
              <option value="primary">Primary</option>
              <option value="backup">Backup</option>
            </select>
          </FormField>
          <FormField id="alc-from" label="Effective From" required>
            <input
              id="alc-from"
              type="date"
              className={inputCls}
              value={form.effectiveFrom}
              onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })}
            />
          </FormField>
          <FormField id="alc-to" label="Effective To">
            <input
              id="alc-to"
              type="date"
              className={inputCls}
              value={form.effectiveTo}
              onChange={(e) => setForm({ ...form, effectiveTo: e.target.value })}
            />
          </FormField>
        </div>

        {selectedEmp && selectedBrand && (
          <div className="rounded-md border border-[#cce4db] bg-[#eef7f3] px-3 py-2 text-[11.5px] text-brand">
            <span className="font-semibold">Scope:</span>{' '}
            {isCrossPod
              ? `Cross-pod support (${podsById[selectedEmp.podId]?.name || selectedEmp.podId} → ${podsById[selectedBrand.podId]?.name || selectedBrand.podId})`
              : `Internal (${podsById[selectedEmp.podId]?.name || selectedEmp.podId})`}
            {' · '}Shared global capacity: {selectedEmp.dailyCapacityMinutes} min/day
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border-strong bg-surface px-3.5 py-1.5 text-[12.5px] font-medium text-content hover:bg-surface-muted"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-brand px-3.5 py-1.5 text-[12.5px] font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Create allocation'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
