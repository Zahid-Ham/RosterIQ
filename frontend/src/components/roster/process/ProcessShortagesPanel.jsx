import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import { formatDateLong } from '../../../utils/rosterUtils.js';

export function ProcessShortagesPanel({
  shortages = [],
  selectedDate,
  onClearDate,
  onSelectShortage,
}) {
  const [sortBy, setSortBy] = useState('date');

  const visible = useMemo(() => {
    const filtered = selectedDate
      ? shortages.filter((s) => s.date === selectedDate)
      : shortages;
    const copy = [...filtered];
    if (sortBy === 'shortfall') {
      copy.sort((a, b) => b.shortfall - a.shortfall || a.date.localeCompare(b.date));
    } else if (sortBy === 'brand') {
      copy.sort((a, b) => a.brandCode.localeCompare(b.brandCode) || a.date.localeCompare(b.date));
    } else {
      copy.sort((a, b) => a.date.localeCompare(b.date) || a.brandCode.localeCompare(b.brandCode));
    }
    return copy;
  }, [shortages, selectedDate, sortBy]);

  return (
    <section
      aria-label={`Staffing shortages (${visible.length})`}
      className="flex flex-col rounded-lg border border-border bg-surface p-4 shadow-xs"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[14.5px] font-semibold text-content">
          Staffing shortages ({visible.length})
        </h2>

        <div className="flex items-center gap-2">
          {selectedDate && (
            <button
              type="button"
              onClick={onClearDate}
              className="text-[11px] font-medium text-brand hover:underline"
            >
              Show all dates
            </button>
          )}
          {visible.length > 1 && (
            <select
              aria-label="Sort staffing shortages"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded border border-border-strong bg-surface px-2 py-1 text-[11.5px] text-content focus:border-brand focus:outline-none"
            >
              <option value="date">Earliest date</option>
              <option value="shortfall">Largest shortfall</option>
              <option value="brand">Brand name</option>
            </select>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded border border-dashed border-border bg-[#e7f6ec]/35 px-4 py-8 text-center">
          <CheckCircle2 className="mb-2 h-6 w-6 text-[#16803d]" aria-hidden="true" />
          <div className="text-sm font-semibold text-content">No staffing shortages</div>
          <p className="mt-0.5 text-xs text-content-secondary">
            {selectedDate
              ? `No shortages recorded for this process on ${selectedDate}.`
              : 'All required staffing units for this process are currently covered.'}
          </p>
        </div>
      ) : (
        <div className="max-h-[240px] overflow-auto">
          <table className="w-full border-collapse text-left text-[12px]">
            <thead className="sticky top-0 z-10 border-b border-border bg-surface-muted/95 text-[11.5px] font-medium text-content-secondary">
              <tr>
                <th className="px-2 py-2">Date</th>
                <th className="px-2 py-2">Brand</th>
                <th className="px-2 py-2">Process</th>
                <th className="px-2 py-2 text-right">Required</th>
                <th className="px-2 py-2 text-right">Assigned</th>
                <th className="px-2 py-2 text-right">Shortfall</th>
                <th className="px-2 py-2" aria-label="Details" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {visible.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => onSelectShortage(s.row, s.cell)}
                  className="cursor-pointer transition-colors hover:bg-surface-muted/50"
                >
                  <td className="whitespace-nowrap px-2 py-2 text-content-secondary">
                    {formatDateLong(s.date)}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 font-medium text-content">
                    {s.brandCode} – {s.brandName}
                  </td>
                  <td className="px-2 py-2 text-content-secondary">{s.processCode}</td>
                  <td className="px-2 py-2 text-right text-content">{s.required}</td>
                  <td className="px-2 py-2 text-right text-content">{s.actual}</td>
                  <td className="px-2 py-2 text-right">
                    <span className="inline-flex min-w-[24px] items-center justify-center rounded bg-[#fdecec] px-1.5 py-0.5 text-[11px] font-semibold text-[#c93636]">
                      {s.shortfall}
                    </span>
                  </td>
                  <td className="px-2 py-2 text-right text-content-muted">
                    <ChevronRight className="inline h-3.5 w-3.5" aria-hidden="true" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
