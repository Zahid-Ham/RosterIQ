import { useEffect, useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import { emitTourEvent } from '../../guided-experience/tourEvents.js';
import { TOUR_EVENTS } from '../../guided-experience/constants.js';
import { Modal } from '../common/Modal.jsx';
import { FormField } from '../common/FormField.jsx';
import {
  SolverStatusBadge,
  ValidationStatusBadge,
} from './RosterStatus.jsx';

const inputCls =
  'w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-[13px] text-content focus:border-brand focus:outline-none';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function GenerateRosterDialog({ open, defaultYear, defaultMonth, onClose, onGenerate }) {
  const [month, setMonth] = useState(defaultMonth);
  const [year, setYear] = useState(defaultYear);
  const [name, setName] = useState('');
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (open) {
      setMonth(defaultMonth);
      setYear(defaultYear);
      setName(`${MONTH_NAMES[defaultMonth - 1]} ${defaultYear} roster`);
      setError(null);
      setResult(null);
      setElapsed(0);
    }
  }, [open, defaultYear, defaultMonth]);

  useEffect(() => {
    if (!running) return undefined;
    const id = window.setInterval(() => setElapsed((prev) => prev + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (running) return;
    setRunning(true);
    setError(null);
    setElapsed(0);
    try {
      const res = await onGenerate({
        year: Number(year),
        month: Number(month),
        name: name.trim() || undefined,
      });
      setResult(res);
    } catch (err) {
      setError(err?.message || 'Roster generation failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleClose = () => {
    if (running) return;
    if (result) {
      emitTourEvent(TOUR_EVENTS.ROSTER_GENERATED, { roster: result?.roster });
      emitTourEvent(TOUR_EVENTS.ROSTER_REGENERATED, { roster: result?.roster });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      title="Generate monthly roster"
      onClose={handleClose}
      maxWidthClass="max-w-md"
    >
      {result ? (
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <SolverStatusBadge status={result.roster.solverStatus} />
            <ValidationStatusBadge status={result.roster.validationStatus} />
          </div>
          <p className="text-xs text-content-secondary">
            {result.publishable
              ? 'Roster generated and passed independent validation with zero blocking conflicts.'
              : `Staffing requirements could not be fully satisfied (${result.conflictSummary?.blocking ?? 0} blocking conflicts). Diagnostic partial roster saved for review and cannot be published.`}
          </p>
          <dl className="grid grid-cols-2 gap-3 rounded border border-border bg-surface-muted/50 p-3 text-xs">
            <div>
              <dt className="text-content-muted">Coverage</dt>
              <dd className="font-semibold text-content">
                {result.roster.metrics?.coveragePercentage != null
                  ? `${result.roster.metrics.coveragePercentage}%`
                  : 'N/A'}
              </dd>
            </div>
            <div>
              <dt className="text-content-muted">Shortfall</dt>
              <dd className="font-semibold text-content">
                {result.roster.metrics?.totalStaffingShortfall ?? 0}
              </dd>
            </div>
          </dl>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-md bg-brand px-4 py-2 text-xs font-medium text-white hover:bg-brand-hover"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <p className="text-xs text-content-secondary">
            Runs the OR-Tools CP-SAT scheduler and independent validator against current workspace rules. Typical runtime is ~10–15 seconds.
          </p>

          {error && (
            <div role="alert" className="rounded border border-status-danger/30 bg-status-danger-bg px-3 py-2 text-xs text-status-danger">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <FormField id="gen-month" label="Month" required>
              <select
                id="gen-month"
                className={inputCls}
                value={month}
                disabled={running}
                onChange={(e) => setMonth(Number(e.target.value))}
              >
                {MONTH_NAMES.map((label, idx) => (
                  <option key={label} value={idx + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="gen-year" label="Year" required>
              <input
                id="gen-year"
                type="number"
                min="2020"
                max="2035"
                className={inputCls}
                value={year}
                disabled={running}
                onChange={(e) => setYear(Number(e.target.value))}
              />
            </FormField>
          </div>

          <FormField id="gen-name" label="Roster Name (optional)">
            <input
              id="gen-name"
              className={inputCls}
              value={name}
              disabled={running}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>

          {running && (
            <div role="status" className="flex items-center gap-2 rounded border border-border bg-surface-muted px-3 py-2 text-xs text-content-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
              <span>Solving constraints & validating… ({elapsed}s elapsed)</span>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={running}
              className="rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-content hover:bg-surface-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={running}
              className="inline-flex items-center gap-1.5 rounded-md bg-brand px-4 py-1.5 text-xs font-medium text-white hover:bg-brand-hover disabled:opacity-60"
            >
              {running ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{running ? 'Generating…' : 'Generate'}</span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
