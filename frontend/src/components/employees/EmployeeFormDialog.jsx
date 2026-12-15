import { useEffect, useState } from 'react';
import { Modal } from '../common/Modal.jsx';
import { FormField } from '../common/FormField.jsx';
import { WEEKDAY_LABELS } from '../../utils/formatters.js';

const inputCls =
  'w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-content focus:border-brand focus:outline-none';

const EMPTY_FORM = {
  employeeCode: '',
  fullName: '',
  email: '',
  designation: 'Agent',
  podId: '',
  skills: 'CS',
  dailyCapacityMinutes: 480,
  weeklyOffCount: 1,
  preferredWeeklyOffDays: [6],
  holidayCalendarId: '',
  worksOnPublicHolidays: false,
};

export function EmployeeFormDialog({
  open,
  editing,
  pods,
  calendars,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editing) {
      setForm({
        employeeCode: editing.employeeCode || '',
        fullName: editing.fullName || '',
        email: editing.email || '',
        designation: editing.designation || '',
        podId: editing.podId || '',
        skills: (editing.skills || []).join(', '),
        dailyCapacityMinutes: editing.dailyCapacityMinutes ?? 480,
        weeklyOffCount: editing.weeklyOffCount ?? 1,
        preferredWeeklyOffDays: editing.preferredWeeklyOffDays || [],
        holidayCalendarId: editing.holidayCalendarId || '',
        worksOnPublicHolidays: Boolean(editing.worksOnPublicHolidays),
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        podId: pods[0]?.id || '',
        holidayCalendarId: calendars[0]?.id || '',
      });
    }
  }, [open, editing, pods, calendars]);

  const toggleOffDay = (day) => {
    setForm((prev) => {
      const exists = prev.preferredWeeklyOffDays.includes(day);
      return {
        ...prev,
        preferredWeeklyOffDays: exists
          ? prev.preferredWeeklyOffDays.filter((d) => d !== day)
          : [...prev.preferredWeeklyOffDays, day].sort((a, b) => a - b),
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!form.employeeCode.trim() || !form.fullName.trim() || !form.email.trim() || !form.podId) {
      setFormError('Employee code, full name, email, and pod are required.');
      return;
    }
    const payload = {
      employeeCode: form.employeeCode.trim(),
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      designation: form.designation.trim(),
      podId: form.podId,
      skills: form.skills
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
      dailyCapacityMinutes: Number(form.dailyCapacityMinutes),
      weeklyOffCount: Number(form.weeklyOffCount),
      preferredWeeklyOffDays: form.preferredWeeklyOffDays,
      holidayCalendarId: form.holidayCalendarId || null,
      worksOnPublicHolidays: Boolean(form.worksOnPublicHolidays),
    };
    setSaving(true);
    try {
      await onSave(payload, editing);
      onClose();
    } catch (err) {
      setFormError(err?.message || 'Unable to save employee.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={editing ? `Edit ${editing.fullName}` : 'Add employee'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        {formError && (
          <div
            role="alert"
            className="rounded-md border border-[#f6d0d0] bg-[#fdecec] px-3 py-2 text-[12px] text-[#9b2c2c]"
          >
            {formError}
          </div>
        )}
        {editing && (
          <p className="rounded-md border border-[#cce4db] bg-[#eef7f3] px-3 py-2 text-[11.5px] text-brand">
            Changes to capacity, pod, skills, or rest rules may mark existing rosters as stale for revalidation.
          </p>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField id="emp-code" label="Employee Code" required>
            <input
              id="emp-code"
              className={inputCls}
              value={form.employeeCode}
              onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
              placeholder="EMP033"
            />
          </FormField>
          <FormField id="emp-name" label="Full Name" required>
            <input
              id="emp-name"
              className={inputCls}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </FormField>
          <FormField id="emp-email" label="Email" required>
            <input
              id="emp-email"
              type="email"
              className={inputCls}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </FormField>
          <FormField id="emp-role" label="Designation">
            <input
              id="emp-role"
              className={inputCls}
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
            />
          </FormField>
          <FormField id="emp-pod" label="Pod" required>
            <select
              id="emp-pod"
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
          <FormField id="emp-skills" label="Skills (comma-separated)">
            <input
              id="emp-skills"
              className={inputCls}
              value={form.skills}
              onChange={(e) => setForm({ ...form, skills: e.target.value })}
              placeholder="CS, ACC, NDR, RET"
            />
          </FormField>
          <FormField id="emp-cap" label="Daily Capacity (minutes)">
            <input
              id="emp-cap"
              type="number"
              min="60"
              max="960"
              className={inputCls}
              value={form.dailyCapacityMinutes}
              onChange={(e) => setForm({ ...form, dailyCapacityMinutes: e.target.value })}
            />
          </FormField>
          <FormField id="emp-off-cnt" label="Weekly Off Count">
            <input
              id="emp-off-cnt"
              type="number"
              min="0"
              max="3"
              className={inputCls}
              value={form.weeklyOffCount}
              onChange={(e) => setForm({ ...form, weeklyOffCount: e.target.value })}
            />
          </FormField>
          <FormField id="emp-hol-cal" label="Holiday Calendar (Entitlement)">
            <select
              id="emp-hol-cal"
              className={inputCls}
              value={form.holidayCalendarId}
              onChange={(e) => setForm({ ...form, holidayCalendarId: e.target.value })}
            >
              <option value="">Global default</option>
              {calendars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </FormField>
          <div className="flex items-end pb-1.5">
            <label className="flex items-center gap-2 text-[12px] text-content">
              <input
                type="checkbox"
                checked={form.worksOnPublicHolidays}
                onChange={(e) => setForm({ ...form, worksOnPublicHolidays: e.target.checked })}
              />
              Available on public holidays
            </label>
          </div>
        </div>

        <FormField id="emp-off-days" label="Preferred Weekly Off Days">
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAY_LABELS.map((label, idx) => {
              const selected = form.preferredWeeklyOffDays.includes(idx);
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => toggleOffDay(idx)}
                  className={`rounded-md border px-2.5 py-1 text-[12px] font-medium ${
                    selected
                      ? 'border-brand bg-brand-soft text-brand'
                      : 'border-border-strong bg-surface text-content-secondary hover:bg-surface-muted'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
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
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Create employee'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
