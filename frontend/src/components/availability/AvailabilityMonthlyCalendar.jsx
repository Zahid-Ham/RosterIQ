import { ChevronLeft, ChevronRight } from 'lucide-react';
import { buildMonthlyCalendarWeeks } from '../../utils/employeeRosterUtils.js';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function AvailabilityMonthlyCalendar({
  year,
  month,
  summary,
  rosterDaysByDate,
  selectedDate,
  onSelectDate,
  onShiftMonth,
}) {
  const weeks = buildMonthlyCalendarWeeks(year, month);
  const title = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const getCellMeta = (iso) => {
    if (summary.leaveDates.has(iso)) {
      return { code: 'L', cls: 'bg-[#fdecec] text-[#b42318] border-[#f6d0d0]', label: 'Approved leave' };
    }
    if (summary.compOffDates.has(iso)) {
      return { code: 'C', cls: 'bg-[#f3e8ff] text-[#6b21a8] border-[#e4ccff]', label: 'Approved comp-off' };
    }
    if (summary.unavailDates.has(iso)) {
      return { code: 'U', cls: 'bg-[#fef6e7] text-[#92610f] border-[#f3deb3]', label: 'Unavailability' };
    }
    if (summary.entitledHolidayDates.has(iso) || summary.holidayDates.has(iso)) {
      return { code: 'H', cls: 'bg-[#e8f0fe] text-[#1d4ed8] border-[#c8dafb]', label: 'Public holiday' };
    }
    const rDay = rosterDaysByDate[iso];
    if (rDay?.status === 'O') {
      return { code: 'O', cls: 'bg-[#eef1f4] text-[#475467] border-border', label: 'Scheduled weekly off' };
    }
    if (rDay?.status === 'W') {
      return { code: 'W', cls: 'bg-[#f6fbf8] text-brand border-[#d6ebe2]', label: 'Scheduled working day' };
    }
    return { code: '', cls: 'bg-surface text-content border-border/60', label: 'Available' };
  };

  return (
    <div className="rounded-md border border-border p-3">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onShiftMonth(-1)}
          aria-label="Previous month"
          className="flex h-7 w-7 items-center justify-center rounded hover:bg-surface-muted"
        >
          <ChevronLeft className="h-4 w-4 text-content-secondary" aria-hidden="true" />
        </button>
        <h3 className="text-[13.5px] font-semibold text-content">{title}</h3>
        <button
          type="button"
          onClick={() => onShiftMonth(1)}
          aria-label="Next month"
          className="flex h-7 w-7 items-center justify-center rounded hover:bg-surface-muted"
        >
          <ChevronRight className="h-4 w-4 text-content-secondary" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10.5px] font-medium text-content-secondary">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weeks.flat().map((cell) => {
          if (!cell.inCurrentMonth) {
            return (
              <div
                key={cell.iso}
                className="flex h-9 items-center justify-center rounded text-[11px] text-content-muted/40"
                aria-hidden="true"
              >
                {cell.dayNumber}
              </div>
            );
          }
          const meta = getCellMeta(cell.iso);
          const isSelected = cell.iso === selectedDate;
          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => onSelectDate(cell.iso)}
              aria-label={`${cell.iso}, ${meta.label}`}
              aria-pressed={isSelected}
              className={`relative flex h-9 flex-col items-center justify-center rounded border text-[12px] font-medium transition-colors ${meta.cls} ${
                isSelected ? 'ring-2 ring-brand' : 'hover:opacity-85'
              }`}
            >
              <span className="leading-none tabular-nums">{cell.dayNumber}</span>
              {meta.code && (
                <span className="mt-0.5 text-[8.5px] font-bold leading-none">{meta.code}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-border/60 pt-2 text-[10.5px] text-content-secondary">
        {[
          { code: 'L', label: 'Approved leave', cls: 'bg-[#fdecec] text-[#b42318]' },
          { code: 'C', label: 'Comp-off', cls: 'bg-[#f3e8ff] text-[#6b21a8]' },
          { code: 'U', label: 'Unavailability', cls: 'bg-[#fef6e7] text-[#92610f]' },
          { code: 'H', label: 'Public holiday', cls: 'bg-[#e8f0fe] text-[#1d4ed8]' },
          { code: 'O', label: 'Weekly off', cls: 'bg-[#eef1f4] text-[#475467]' },
          { code: 'W', label: 'Working day', cls: 'bg-[#e8f5ee] text-[#16803d]' },
        ].map((item) => (
          <span key={item.code} className="inline-flex items-center gap-1">
            <span className={`inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold ${item.cls}`}>
              {item.code}
            </span>
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
