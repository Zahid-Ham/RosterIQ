import { useEffect, useState } from 'react';
import { Modal } from '../common/Modal.jsx';
import { FormField } from '../common/FormField.jsx';

const inputCls =
  'w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-content focus:border-brand focus:outline-none';

export function AbsenceFormDialog({
  open,
  mode = 'absence',
  defaultEmployeeId = '',
  defaultDate = '2026-12-20',
  employees = [],
  onClose,
  onSave,
}) {
  const [form, setForm] = useState({
    employeeId: '',
    absenceType: 'leave',
    startDate: defaultDate,
    endDate: defaultDate,
    status: 'approved',
    reason: '',
  });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm({
      employeeId: defaultEmployeeId || employees.find((e) => e.active !== false)?.id || '',
      absenceType: mode === 'unavailability' ? 'unavailable' : 'leave',
      startDate: defaultDate,
      endDate: defaultDate,
      status: 'approved',
      reason: '',
    });
  }, [open, mode, defaultEmployeeId, defaultDate, employees]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.employeeId || !form.startDate || !form.endDate) {
      setError('Employee, start date, and end date are required.');
      return;
    }
    if (form.endDate < form.startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        employeeId: form.employeeId,
        absenceType: form.absenceType,
        startDate: form.startDate,
        endDate: form.endDate,
        status: form.status,
        reason: form.reason.trim(),
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to save record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={mode === 'unavailability' ? 'Add unavailability' : 'Add absence'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && (
          <div role="alert" className="rounded-md border border-[#f6d0d0] bg-[#fdecec] px-3 py-2 text-[12px] text-[#9b2c2c]">
            {error}
          </div>
        )}
        <p className="rounded-md border border-[#cce4db] bg-[#eef7f3] px-3 py-2 text-[11.5px] text-brand">
          Only approved records act as mandatory scheduling exclusions. Existing rosters may become stale for revalidation.
        </p>
        <FormField id="av-emp" label="Employee" required>
          <select
            id="av-emp"
            className={inputCls}
            value={form.employeeId}
            onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
          >
            <option value="">Select employee</option>
            {employees
              .filter((e) => e.active !== false)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} ({e.employeeCode})
                </option>
              ))}
          </select>
        </FormField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField id="av-type" label="Type" required>
            <select
              id="av-type"
              className={inputCls}
              value={form.absenceType}
              onChange={(e) => setForm({ ...form, absenceType: e.target.value })}
            >
              {mode === 'unavailability' ? (
                <option value="unavailable">Unavailability</option>
              ) : (
                <>
                  <option value="leave">Approved leave</option>
                  <option value="comp_off">Approved comp-off</option>
                </>
              )}
            </select>
          </FormField>
          <FormField id="av-status" label="Status">
            <select
              id="av-status"
              className={inputCls}
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
            </select>
          </FormField>
          <FormField id="av-start" label="Start Date" required>
            <input
              id="av-start"
              type="date"
              className={inputCls}
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
          </FormField>
          <FormField id="av-end" label="End Date" required>
            <input
              id="av-end"
              type="date"
              className={inputCls}
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            />
          </FormField>
        </div>
        <FormField id="av-reason" label="Reason">
          <input
            id="av-reason"
            className={inputCls}
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="Planned leave, comp-off, or scheduling restriction"
          />
        </FormField>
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
            {saving ? 'Saving…' : 'Save record'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
