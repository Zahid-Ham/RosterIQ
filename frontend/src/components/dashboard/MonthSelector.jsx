import { Calendar, ChevronDown } from 'lucide-react';

const MONTH_OPTIONS = [
  { year: 2026, month: 10, label: 'Oct 2026' },
  { year: 2026, month: 11, label: 'Nov 2026' },
  { year: 2026, month: 12, label: 'Dec 2026' },
  { year: 2027, month: 1, label: 'Jan 2027' },
  { year: 2027, month: 2, label: 'Feb 2027' },
  { year: 2027, month: 3, label: 'Mar 2027' },
];

export function MonthSelector({ year, month, onChange }) {
  const currentKey = `${year}-${month}`;

  return (
    <div className="relative inline-flex items-center">
      <Calendar
        className="pointer-events-none absolute left-3 h-4 w-4 text-content-secondary"
        aria-hidden="true"
      />
      <label htmlFor="overview-month-select" className="sr-only">
        Select roster month
      </label>
      <select
        id="overview-month-select"
        value={currentKey}
        onChange={(e) => {
          const [y, m] = e.target.value.split('-').map(Number);
          onChange({ year: y, month: m });
        }}
        className="h-9 cursor-pointer appearance-none rounded-md border border-border-strong bg-surface pl-9 pr-8 text-[13.5px] font-medium text-content shadow-xs transition-colors hover:border-content-muted focus:border-brand focus:outline-none"
      >
        {MONTH_OPTIONS.map((opt) => (
          <option key={`${opt.year}-${opt.month}`} value={`${opt.year}-${opt.month}`}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 h-4 w-4 text-content-secondary"
        aria-hidden="true"
      />
    </div>
  );
}
