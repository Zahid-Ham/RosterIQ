import { Info } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function formatShortDate(isoDate) {
  const [, m, d] = isoDate.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[Number(m) - 1] || m} ${d}`;
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-2 text-xs shadow-sm">
      <div className="mb-1 font-semibold text-content">{formatShortDate(pt.date)}</div>
      <div className="space-y-0.5 text-content-secondary">
        <div>Required: <span className="font-medium text-content">{pt.requiredStaff}</span></div>
        <div>Raw assigned: <span className="font-medium text-content">{pt.rawAssignedStaff}</span></div>
        <div>Fulfilled: <span className="font-medium text-[#16803d]">{pt.fulfilledStaff}</span></div>
        <div>
          Shortfall:{' '}
          <span className={`font-medium ${pt.shortfall > 0 ? 'text-[#c93636]' : 'text-content'}`}>
            {pt.shortfall}
          </span>
        </div>
        <div>Coverage: <span className="font-semibold text-content">{pt.coveragePct == null ? 'N/A' : `${pt.coveragePct}%`}</span></div>
        <div>Brands with shortage: <span className="font-medium text-content">{pt.brandsWithShortage}</span></div>
      </div>
    </div>
  );
}

export function ProcessDemandChart({ data = [], selectedDate, onSelectDate }) {
  const hasData = data.length > 0;

  return (
    <section
      aria-label="Daily staffing demand vs fulfillment"
      className="flex flex-col rounded-lg border border-border bg-surface p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h2 className="text-[14.5px] font-semibold text-content">
            Daily staffing demand vs fulfillment
          </h2>
          <span
            title="Zero-based staffing units across displayed brands. Fulfilled units are capped individually per brand-process-day."
            className="inline-flex cursor-help text-content-muted"
            aria-label="Demand chart formula"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
        {selectedDate && (
          <button
            type="button"
            onClick={() => onSelectDate('')}
            className="text-[11px] font-medium text-brand hover:underline"
          >
            Clear date ({selectedDate})
          </button>
        )}
      </div>

      {!hasData ? (
        <div className="flex h-[200px] items-center justify-center rounded border border-dashed border-border bg-surface-muted/40 px-4 text-xs text-content-secondary">
          No daily staffing demand data available.
        </div>
      ) : (
        <>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data}
                margin={{ top: 8, right: 12, left: -16, bottom: 2 }}
                onClick={(state) => {
                  if (state?.activeLabel && onSelectDate) {
                    onSelectDate(state.activeLabel === selectedDate ? '' : state.activeLabel);
                  }
                }}
              >
                <defs>
                  <linearGradient id="procFulfilledFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16803d" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#16803d" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e5e9ee" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fontSize: 10.5, fill: '#667085' }}
                  axisLine={{ stroke: '#e0e4e8' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={26}
                />
                <YAxis
                  domain={[0, 'auto']}
                  allowDecimals={false}
                  tick={{ fontSize: 10.5, fill: '#667085' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="fulfilledStaff"
                  name="Fulfilled staffing"
                  stroke="#16803d"
                  strokeWidth={2}
                  fill="url(#procFulfilledFill)"
                  dot={{ r: 2.5, fill: '#ffffff', stroke: '#16803d', strokeWidth: 1.5 }}
                  activeDot={{ r: 4.5, fill: '#16803d' }}
                />
                <Line
                  type="monotone"
                  dataKey="requiredStaff"
                  name="Required staffing"
                  stroke="#8a94a6"
                  strokeWidth={1.75}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-[11.5px] text-content-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-[#16803d]" aria-hidden="true" />
              Fulfilled staffing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-[#8a94a6]" aria-hidden="true" />
              Required staffing
            </span>
          </div>
        </>
      )}
    </section>
  );
}
