import { ArrowLeftRight, Layers, User, Users } from 'lucide-react';

function KpiCard({ icon: Icon, iconBg, iconColor, value, label, sublabel }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5">
      <div
        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${iconBg}`}
        aria-hidden="true"
      >
        <Icon className={`h-4 w-4 ${iconColor}`} />
      </div>
      <div className="min-w-0">
        <div className="text-[20px] font-bold leading-tight tabular-nums text-content">{value}</div>
        <div className="truncate text-[11.5px] font-medium text-content-secondary">{label}</div>
        {sublabel && <div className="truncate text-[10px] text-content-muted">{sublabel}</div>}
      </div>
    </div>
  );
}

export function PodDirectoryMetrics({ metrics, loading }) {
  const unavailable = loading || !metrics;
  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
      aria-label="Pods and allocations summary metrics"
    >
      <KpiCard
        icon={Users}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : metrics.totalPods}
        label="Total pods"
      />
      <KpiCard
        icon={User}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : metrics.allocatedEmployees}
        label="Allocated employees"
        sublabel="With at least one allocation"
      />
      <KpiCard
        icon={Layers}
        iconBg="bg-[#e8f5ee]"
        iconColor="text-[#16803d]"
        value={unavailable ? '—' : metrics.primaryAllocations}
        label="Primary allocations"
      />
      <KpiCard
        icon={Layers}
        iconBg="bg-[#e8f0fe]"
        iconColor="text-[#1d4ed8]"
        value={unavailable ? '—' : metrics.backupAllocations}
        label="Backup allocations"
      />
      <KpiCard
        icon={ArrowLeftRight}
        iconBg="bg-brand-soft"
        iconColor="text-brand"
        value={unavailable ? '—' : metrics.crossPodAllocations}
        label="Cross-pod allocations"
        sublabel="Employees supporting other pods"
      />
    </div>
  );
}
