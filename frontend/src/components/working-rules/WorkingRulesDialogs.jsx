import { useEffect, useState } from 'react';
import { Modal } from '../common/Modal.jsx';
import { FormField } from '../common/FormField.jsx';
import { CALENDAR_TYPE_LABELS, WEEKDAY_LABELS } from '../../utils/formatters.js';

const inputCls =
  'w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-content focus:border-brand focus:outline-none';

const PRESET_DEFAULTS = {
  all_days: { weekdays: [0, 1, 2, 3, 4, 5, 6], operatesOnPublicHolidays: true },
  except_public_holidays: { weekdays: [0, 1, 2, 3, 4, 5, 6], operatesOnPublicHolidays: false },
  sundays_and_holidays_off: { weekdays: [0, 1, 2, 3, 4, 5], operatesOnPublicHolidays: false },
  custom: { weekdays: [0, 1, 2, 3, 4], operatesOnPublicHolidays: false },
};

export function CalendarFormDialog({ open, editing, usageCount = 0, onClose, onSave }) {
  const [form, setForm] = useState({
    name: '',
    calendarType: 'except_public_holidays',
    workingWeekdays: [0, 1, 2, 3, 4, 5, 6],
    operatesOnPublicHolidays: false,
  });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setForm({
        name: editing.name || '',
        calendarType: editing.calendarType || 'custom',
        workingWeekdays: [...(editing.workingWeekdays || [0, 1, 2, 3, 4, 5, 6])],
        operatesOnPublicHolidays: Boolean(editing.operatesOnPublicHolidays),
      });
    } else {
      setForm({
        name: '',
        calendarType: 'except_public_holidays',
        workingWeekdays: [0, 1, 2, 3, 4, 5, 6],
        operatesOnPublicHolidays: false,
      });
    }
  }, [open, editing]);

  const applyPreset = (preset) => {
    const def = PRESET_DEFAULTS[preset] || PRESET_DEFAULTS.custom;
    setForm((prev) => ({
      ...prev,
      calendarType: preset,
      workingWeekdays: [...def.weekdays],
      operatesOnPublicHolidays: def.operatesOnPublicHolidays,
    }));
  };

  const toggleDay = (idx) => {
    setForm((prev) => {
      const exists = prev.workingWeekdays.includes(idx);
      const next = exists
        ? prev.workingWeekdays.filter((d) => d !== idx)
        : [...prev.workingWeekdays, idx].sort((a, b) => a - b);
      return { ...prev, workingWeekdays: next, calendarType: 'custom' };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.name.trim()) {
      setError('Calendar name is required.');
      return;
    }
    if (form.workingWeekdays.length === 0) {
      setError('Select at least one operating weekday.');
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          name: form.name.trim(),
          calendarType: form.calendarType,
          workingWeekdays: form.workingWeekdays,
          operatesOnPublicHolidays: Boolean(form.operatesOnPublicHolidays),
        },
        editing
      );
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to save calendar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title={editing ? `Edit ${editing.name}` : 'Add operating calendar'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && (
          <div role="alert" className="rounded-md border border-[#f6d0d0] bg-[#fdecec] px-3 py-2 text-[12px] text-[#9b2c2c]">
            {error}
          </div>
        )}
        {editing && usageCount > 0 && (
          <p className="rounded-md border border-[#cce4db] bg-[#eef7f3] px-3 py-2 text-[11.5px] text-brand">
            Used by {usageCount} active brand-process configuration(s). Changes may mark existing rosters stale for revalidation.
          </p>
        )}
        <FormField id="cal-name" label="Calendar Name" required>
          <input
            id="cal-name"
            className={inputCls}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Standard Operations"
          />
        </FormField>
        <FormField id="cal-preset" label="Preset">
          <select
            id="cal-preset"
            className={inputCls}
            value={form.calendarType}
            onChange={(e) => applyPreset(e.target.value)}
          >
            {Object.entries(CALENDAR_TYPE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="cal-days" label="Operating Weekdays">
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAY_LABELS.map((label, idx) => {
              const active = form.workingWeekdays.includes(idx);
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => toggleDay(idx)}
                  aria-pressed={active}
                  className={`rounded-md border px-2.5 py-1 text-[12px] font-medium ${
                    active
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
        <label className="flex items-center gap-2 text-[12.5px] text-content">
          <input
            type="checkbox"
            checked={form.operatesOnPublicHolidays}
            onChange={(e) => setForm({ ...form, operatesOnPublicHolidays: e.target.checked })}
          />
          Operates on configured public holidays
        </label>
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
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Create calendar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function HolidayFormDialog({ open, onClose, onSave }) {
  const [form, setForm] = useState({ name: '', date: '2026-12-25', description: '' });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setForm({ name: '', date: '2026-12-25', description: '' });
  }, [open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.name.trim() || !form.date) {
      setError('Holiday name and date are required.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        name: form.name.trim(),
        date: form.date,
        description: form.description.trim(),
      });
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to add holiday.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title="Add public holiday" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        {error && (
          <div role="alert" className="rounded-md border border-[#f6d0d0] bg-[#fdecec] px-3 py-2 text-[12px] text-[#9b2c2c]">
            {error}
          </div>
        )}
        <p className="rounded-md border border-[#cce4db] bg-[#eef7f3] px-3 py-2 text-[11.5px] text-brand">
          Affects calendars configured to close on public holidays. Calendars set to operate on holidays remain open.
        </p>
        <FormField id="hol-name" label="Holiday Name" required>
          <input
            id="hol-name"
            className={inputCls}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Christmas Day"
          />
        </FormField>
        <FormField id="hol-date" label="Date" required>
          <input
            id="hol-date"
            type="date"
            className={inputCls}
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
        </FormField>
        <FormField id="hol-desc" label="Description">
          <input
            id="hol-desc"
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
            {saving ? 'Adding…' : 'Add holiday'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
