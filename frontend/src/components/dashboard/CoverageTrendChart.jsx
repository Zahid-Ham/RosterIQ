import { Info } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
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
        <div>
          Required: <span className="font-medium text-content">{pt.requiredStaff}</span>
        </div>
        <div>
          Fulfilled: <span className="font-medium text-content">{pt.fulfilledStaff}</span>
        </div>
        <div>
          Shortfall:{' '}
          <span
            className={`font-medium ${
              pt.shortfall > 0 ? 'text-status-danger' : 'text-content'
            }`}
          >
            {pt.shortfall}
          </span>
        </div>
        <div>
          Coverage:{' '}
          <span className="font-semibold text-status-success">
            {pt.coveragePercentage == null ? 'N/A' : `${pt.coveragePercentage}%`}
          </span>
        </div>
      </div>
    </div>
  );
}

export function CoverageTrendChart({ data = [] }) {
  const validPoints = data.filter((p) => p.coveragePercentage !== null);
  const hasData = validPoints.length > 0;

  const minVal = hasData ? Math.min(...validPoints.map((p) => p.coveragePercentage)) : 90;
  // Match reference 90%–100% scale when all days >= 90%, otherwise expand so shortages show honestly
  const yMin = minVal >= 90 ? 90 : Math.max(0, Math.floor((minVal - 5) / 10) * 10);
  const yTicks =
    yMin === 90
      ? [90, 92, 94, 96, 98, 100]
      : undefined;

  return (
    <section
      aria-label="Daily coverage trend"
      className="flex flex-col rounded-lg border border-border bg-surface p-5 shadow-xs"
    >
      <div className="mb-4 flex items-center gap-2">
        <h2 className="text-[16px] font-semibold text-content">Daily coverage trend</h2>
        <span
          title="Daily coverage = fulfilled required staffing units / total required staffing units × 100 (capped at required per process-day)."
          className="inline-flex cursor-help text-content-muted"
          aria-label="Daily coverage formula"
        >
          <Info className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      {!hasData ? (
        <div className="flex h-[220px] items-center justify-center rounded border border-dashed border-border bg-surface-muted/40 px-4 text-center text-sm text-content-secondary">
          Generate a roster for the selected month to view daily coverage trends.
        </div>
      ) : (
        <>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                <defs>
                  <linearGradient id="coverageAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16803d" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#16803d" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e5e9ee" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fontSize: 11, fill: '#667085' }}
                  axisLine={{ stroke: '#e0e4e8' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={28}
                />
                <YAxis
                  domain={[yMin, 100]}
                  ticks={yTicks}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#667085' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="coveragePercentage"
                  stroke="#16803d"
                  strokeWidth={2}
                  fill="url(#coverageAreaFill)"
                  dot={{ r: 3, fill: '#ffffff', stroke: '#16803d', strokeWidth: 1.75 }}
                  activeDot={{ r: 5, fill: '#16803d', stroke: '#ffffff', strokeWidth: 2 }}
                  connectNulls={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-content-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-[#16803d]" aria-hidden="true" />
              <span>Coverage rate</span>
            </span>
          </div>
        </>
      )}
    </section>
  );
}
