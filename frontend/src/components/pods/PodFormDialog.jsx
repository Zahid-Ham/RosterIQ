import { useEffect, useState } from 'react';
import { Modal } from '../common/Modal.jsx';
import { FormField } from '../common/FormField.jsx';

const inputCls =
  'w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-content focus:border-brand focus:outline-none';

export function PodFormDialog({ open, editing, employees, onClose, onSave }) {
  const [form, setForm] = useState({ name: '', description: '', leadEmployeeId: '' });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        name: editing.name || '',
        description: editing.description || '',
        leadEmployeeId: editing.leadEmployeeId || '',
      });
    } else {
      setForm({ name: '', description: '', leadEmployeeId: '' });
    }
  }, [open, editing]);

  const eligibleLeads = editing
    ? employees.filter((e) => e.podId === editing.id && e.active !== false)
    : [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.name.trim()) {
      setError('Pod name is required.');
      return;
    }
    setSaving(true);
    try {
      await onSave(
        editing
          ? {
              name: form.name.trim(),
              description: form.description.trim(),
              leadEmployeeId: form.leadEmployeeId || null,
            }
          : {
              name: form.name.trim(),
              description: form.description.trim(),
            },
        editing
      );
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to save pod.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title={editing ? `Edit ${editing.name}` : 'Add pod'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && (
          <div role="alert" className="rounded-md border border-[#f6d0d0] bg-[#fdecec] px-3 py-2 text-[12px] text-[#9b2c2c]">
            {error}
          </div>
        )}
        <FormField id="pod-name" label="Pod Name" required>
          <input
            id="pod-name"
            className={inputCls}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </FormField>
        <FormField id="pod-desc" label="Description">
          <input
            id="pod-desc"
            className={inputCls}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </FormField>
        {editing && (
          <FormField id="pod-lead" label="Pod Lead" hint="Pod lead must belong to this pod.">
            <select
              id="pod-lead"
              className={inputCls}
              value={form.leadEmployeeId}
              onChange={(e) => setForm({ ...form, leadEmployeeId: e.target.value })}
            >
              <option value="">Unassigned</option>
              {eligibleLeads.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} ({e.employeeCode})
                </option>
              ))}
            </select>
          </FormField>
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
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Create pod'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
