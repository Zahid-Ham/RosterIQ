import {
  AlertTriangle,
  Calendar,
  Layers,
  User,
  Users,
} from 'lucide-react';

function KpiCard({ icon: Icon, iconBg, iconColor, value, valueColor, label }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${iconBg}`}
        aria-hidden="true"
      >
        <Icon className={`h-4 w-4 ${iconColor}`} />
      </div>
      <div className="min-w-0">
        <div className={`text-[20px] font-bold leading-tight tabular-nums ${valueColor || 'text-content'}`}>
          {value}
        </div>
        <div className="truncate text-[11.5px] font-medium text-content-secondary">{label}</div>
      </div>
    </div>
  );
}

export function EmployeeDirectoryMetrics({ metrics, loading }) {
  const unavailable = loading || !metrics;
  const allocPct =
    unavailable || metrics.allocationCoveragePct === null
      ? '—'
      : `${metrics.allocationCoveragePct}%`;

  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
      aria-label="Employee summary metrics"
    >
      <KpiCard
        icon={User}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : metrics.totalEmployees}
        label="Total employees"
      />
      <KpiCard
        icon={Users}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : metrics.activeEmployees}
        label="Active employees"
      />
      <KpiCard
        icon={Calendar}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : metrics.onLeaveCount}
        label="On leave (current month)"
      />
      <KpiCard
        icon={AlertTriangle}
        iconBg="bg-[#fef6e7]"
        iconColor="text-[#b7791f]"
        value={unavailable ? '—' : metrics.unavailabilityRecords}
        label="Unavailability records"
      />
      <KpiCard
        icon={Layers}
        iconBg="bg-[#e8f5ee]"
        iconColor="text-[#16803d]"
        value={allocPct}
        valueColor={!unavailable && metrics.allocationCoveragePct === 100 ? 'text-[#16803d]' : 'text-content'}
        label="With allocations"
      />
    </div>
  );
}
