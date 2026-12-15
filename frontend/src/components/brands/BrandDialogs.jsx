import { useEffect, useState } from 'react';
import { Modal } from '../common/Modal.jsx';
import { FormField } from '../common/FormField.jsx';

const inputCls =
  'w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-content focus:border-brand focus:outline-none';

export function BrandFormDialog({ open, editing, pods, calendars, onClose, onSave }) {
  const [form, setForm] = useState({ name: '', brandCode: '', industry: '', podId: '', defaultCalendarId: '' });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        name: editing.name || '',
        brandCode: editing.brandCode || '',
        industry: editing.industry || '',
        podId: editing.podId || '',
        defaultCalendarId: editing.defaultCalendarId || '',
      });
    } else {
      setForm({
        name: '',
        brandCode: '',
        industry: 'D2C Retail',
        podId: pods[0]?.id || '',
        defaultCalendarId: calendars[0]?.id || '',
      });
    }
  }, [open, editing, pods, calendars]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.name.trim() || !form.brandCode.trim() || !form.podId) {
      setError('Brand name, code, and owning pod are required.');
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          name: form.name.trim(),
          brandCode: form.brandCode.trim().toUpperCase(),
          industry: form.industry.trim(),
          podId: form.podId,
          defaultCalendarId: form.defaultCalendarId || null,
        },
        editing
      );
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to save brand.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title={editing ? `Edit ${editing.name}` : 'Add brand'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && (
          <div role="alert" className="rounded-md border border-[#f6d0d0] bg-[#fdecec] px-3 py-2 text-[12px] text-[#9b2c2c]">
            {error}
          </div>
        )}
        {editing && (
          <p className="rounded-md border border-[#cce4db] bg-[#eef7f3] px-3 py-2 text-[11.5px] text-brand">
            Changing brand ownership or default calendar may affect reporting and mark existing rosters stale.
          </p>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField id="brd-code" label="Brand Code" required>
            <input
              id="brd-code"
              className={inputCls}
              value={form.brandCode}
              onChange={(e) => setForm({ ...form, brandCode: e.target.value })}
              placeholder="BRD-26"
            />
          </FormField>
          <FormField id="brd-name" label="Brand Name" required>
            <input
              id="brd-name"
              className={inputCls}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </FormField>
          <FormField id="brd-ind" label="Industry">
            <input
              id="brd-ind"
              className={inputCls}
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
            />
          </FormField>
          <FormField id="brd-pod" label="Owning Pod" required>
            <select
              id="brd-pod"
              className={inputCls}
              value={form.podId}
              onChange={(e) => setForm({ ...form, podId: e.target.value })}
            >
              <option value="">Select pod</option>
              {pods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="brd-cal" label="Default Operating Calendar">
            <select
              id="brd-cal"
              className={inputCls}
              value={form.defaultCalendarId}
              onChange={(e) => setForm({ ...form, defaultCalendarId: e.target.value })}
            >
              <option value="">None</option>
              {calendars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </FormField>
        </div>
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
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Create brand'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function ProcessFormDialog({ open, onClose, onSave }) {
  const [form, setForm] = useState({ name: '', code: '', description: '' });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm({ name: '', code: '', description: '' });
  }, [open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.name.trim() || !form.code.trim()) {
      setError('Process name and unique code are required.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to create process.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title="Add global process" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && (
          <div role="alert" className="rounded-md border border-[#f6d0d0] bg-[#fdecec] px-3 py-2 text-[12px] text-[#9b2c2c]">
            {error}
          </div>
        )}
        <p className="text-[12px] text-content-secondary">
          Creates a reusable process in the global catalog. It is not automatically assigned to existing brands.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField id="prc-code" label="Process Code" required>
            <input
              id="prc-code"
              className={inputCls}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="VIP"
            />
          </FormField>
          <FormField id="prc-name" label="Process Name" required>
            <input
              id="prc-name"
              className={inputCls}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="VIP Concierge"
            />
          </FormField>
        </div>
        <FormField id="prc-desc" label="Description">
          <textarea
            id="prc-desc"
            rows={2}
            className={inputCls}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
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
            {saving ? 'Creating…' : 'Create process'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function BrandProcessFormDialog({
  open,
  brand,
  editing,
  processes,
  calendars,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState({
    processId: '',
    calendarOverrideId: '',
    minimumStaff: 1,
    effortMinutes: 180,
    assignmentMode: 'flexible',
    shiftStart: '',
    shiftEnd: '',
  });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        processId: editing.processId || '',
        calendarOverrideId: editing.calendarOverrideId || '',
        minimumStaff: editing.minimumStaff ?? 1,
        effortMinutes: editing.effortMinutes ?? 180,
        assignmentMode: editing.assignmentMode || 'flexible',
        shiftStart: editing.shiftStart || '',
        shiftEnd: editing.shiftEnd || '',
      });
    } else {
      setForm({
        processId: processes[0]?.id || '',
        calendarOverrideId: '',
        minimumStaff: 1,
        effortMinutes: 180,
        assignmentMode: 'flexible',
        shiftStart: '',
        shiftEnd: '',
      });
    }
  }, [open, editing, processes]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!editing && !form.processId) {
      setError('Select a global process to associate with this brand.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        calendarOverrideId: form.calendarOverrideId || null,
        minimumStaff: Number(form.minimumStaff),
        effortMinutes: Number(form.effortMinutes),
        assignmentMode: form.assignmentMode,
        shiftStart: form.assignmentMode === 'fixed' ? form.shiftStart || null : null,
        shiftEnd: form.assignmentMode === 'fixed' ? form.shiftEnd || null : null,
      };
      await onSave(
        editing ? payload : { ...payload, brandId: brand?.id, processId: form.processId },
        editing
      );
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to save process configuration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={editing ? 'Edit brand-process rule' : `Add process to ${brand?.name || 'brand'}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && (
          <div role="alert" className="rounded-md border border-[#f6d0d0] bg-[#fdecec] px-3 py-2 text-[12px] text-[#9b2c2c]">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {!editing && (
            <FormField id="bp-prc" label="Process" required>
              <select
                id="bp-prc"
                className={inputCls}
                value={form.processId}
                onChange={(e) => setForm({ ...form, processId: e.target.value })}
              >
                <option value="">Select process</option>
                {processes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </FormField>
          )}
          <FormField id="bp-cal" label="Operating Calendar Override">
            <select
              id="bp-cal"
              className={inputCls}
              value={form.calendarOverrideId}
              onChange={(e) => setForm({ ...form, calendarOverrideId: e.target.value })}
            >
              <option value="">Inherit brand default</option>
              {calendars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="bp-staff" label="Default Minimum Staffing">
            <input
              id="bp-staff"
              type="number"
              min="0"
              className={inputCls}
              value={form.minimumStaff}
              onChange={(e) => setForm({ ...form, minimumStaff: e.target.value })}
            />
          </FormField>
          <FormField id="bp-effort" label="Effort per Unit (minutes)">
            <input
              id="bp-effort"
              type="number"
              min="15"
              max="960"
              className={inputCls}
              value={form.effortMinutes}
              onChange={(e) => setForm({ ...form, effortMinutes: e.target.value })}
            />
          </FormField>
          <FormField id="bp-mode" label="Assignment Mode">
            <select
              id="bp-mode"
              className={inputCls}
              value={form.assignmentMode}
              onChange={(e) => setForm({ ...form, assignmentMode: e.target.value })}
            >
              <option value="flexible">Flexible</option>
              <option value="fixed">Fixed</option>
            </select>
          </FormField>
          {form.assignmentMode === 'fixed' && (
            <>
              <FormField id="bp-start" label="Shift Start (HH:MM)">
                <input
                  id="bp-start"
                  type="time"
                  className={inputCls}
                  value={form.shiftStart}
                  onChange={(e) => setForm({ ...form, shiftStart: e.target.value })}
                />
              </FormField>
              <FormField id="bp-end" label="Shift End (HH:MM)">
                <input
                  id="bp-end"
                  type="time"
                  className={inputCls}
                  value={form.shiftEnd}
                  onChange={(e) => setForm({ ...form, shiftEnd: e.target.value })}
                />
              </FormField>
            </>
          )}
        </div>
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
            {saving ? 'Saving…' : editing ? 'Save rule' : 'Add process'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
