import { Info } from 'lucide-react';
import { STATUS_META } from '../../utils/rosterUtils.js';

const LEGEND_ORDER = ['W', 'O', 'L', 'C', 'H', 'U'];

export function RosterStatusLegend({ readOnly = false }) {
  return (
    <div className="flex flex-col gap-2 rounded-b-lg border border-t-0 border-border bg-surface px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <span className="font-semibold text-content">Legend</span>
        {LEGEND_ORDER.map((code) => {
          const meta = STATUS_META[code];
          return (
            <span key={code} className="inline-flex items-center gap-1.5 text-content-secondary">
              <span
                className="inline-flex h-5 w-5 items-center justify-center rounded text-[11px] font-bold"
                style={{ backgroundColor: meta.bg, color: meta.text }}
              >
                {meta.code}
              </span>
              <span>{meta.label}</span>
            </span>
          );
        })}
      </div>

      <div className="inline-flex items-center gap-1.5 text-content-secondary">
        <Info className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
        <span>
          {readOnly
            ? 'Published roster is read-only. Click a cell to inspect details.'
            : 'Click a cell to view or edit assignment'}
        </span>
      </div>
    </div>
  );
}
