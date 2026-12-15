import { Info } from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDuration } from '../../../utils/employeeRosterUtils.js';

function CustomTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-2 text-xs shadow-sm">
      <div className="mb-1 font-semibold text-content">{pt.date}</div>
      <div className="space-y-0.5 text-content-secondary">
        <div>Status: <span className="font-medium text-content">{pt.status || 'Missing'}</span></div>
        <div>
          Assigned:{' '}
          <span className="font-medium text-content">
            {pt.assignedMinutes == null ? 'Unknown' : formatDuration(pt.assignedMinutes)}
          </span>
        </div>
        <div>
          Available cap.:{' '}
          <span className="font-medium text-content">
            {pt.capacityMinutes == null ? 'Unknown' : formatDuration(pt.capacityMinutes)}
          </span>
        </div>
        {pt.isOverloaded ? (
          <div className="font-semibold text-[#c93636]">
            Overload: +{formatDuration(pt.overloadMinutes)}
          </div>
        ) : (
          pt.remainingMinutes != null && (
            <div>Remaining: <span className="font-medium text-content">{formatDuration(pt.remainingMinutes)}</span></div>
          )
        )}
        <div>Assignments: <span className="font-medium text-content">{pt.assignmentCount}</span></div>
      </div>
    </div>
  );
}

export function EmployeeWorkloadChart({ data = [], selectedDate, onSelectDate }) {
  const chartData = data.map((d) => ({
    ...d,
    assignedHours: d.assignedMinutes == null ? null : Math.round((d.assignedMinutes / 60) * 100) / 100,
    capacityHours: d.capacityMinutes == null ? null : Math.round((d.capacityMinutes / 60) * 100) / 100,
  }));

  return (
    <section
      aria-label="Daily workload vs capacity"
      className="flex flex-col rounded-lg border border-border bg-surface p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center gap-1.5">
        <h2 className="text-[14.5px] font-semibold text-content">
          Daily workload vs capacity
        </h2>
        <span
          title="Green bars show actual assigned hours. Red indicates overload exceeding available daily capacity. Click any bar to select that date."
          className="inline-flex cursor-help text-content-muted"
          aria-label="Workload chart formula"
        >
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>

      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 8, right: 10, left: -16, bottom: 2 }}
            onClick={(state) => {
              const iso = state?.activePayload?.[0]?.payload?.date;
              if (iso && onSelectDate) onSelectDate(iso);
            }}
          >
            <CartesianGrid stroke="#e5e9ee" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="shortDay"
              tick={{ fontSize: 10.5, fill: '#667085' }}
              axisLine={{ stroke: '#e0e4e8' }}
              tickLine={false}
              interval={1}
            />
            <YAxis
              domain={[0, 'auto']}
              tickFormatter={(v) => `${v}h`}
              tick={{ fontSize: 10.5, fill: '#667085' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="assignedHours" name="Assigned hours" radius={[2, 2, 0, 0]}>
              {chartData.map((entry) => (
                <Cell
                  key={entry.date}
                  fill={
                    entry.isOverloaded
                      ? '#c93636'
                      : entry.date === selectedDate
                      ? '#173f35'
                      : entry.status === 'W'
                      ? '#287a60'
                      : '#cbd5e1'
                  }
                />
              ))}
            </Bar>
            <Line
              type="stepAfter"
              dataKey="capacityHours"
              name="Available capacity"
              stroke="#64748b"
              strokeWidth={1.5}
              dot={false}
              connectNulls={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-content-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#287a60]" aria-hidden="true" />
          Assigned workload
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#c93636]" aria-hidden="true" />
          Overloaded
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 bg-[#64748b]" aria-hidden="true" />
          Available capacity
        </span>
      </div>
    </section>
  );
}
