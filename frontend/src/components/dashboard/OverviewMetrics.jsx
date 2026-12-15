import { AlertTriangle, Check, Layers, Users } from 'lucide-react';

function MetricCard({ icon: Icon, iconBg, iconColor, label, value, valueColor, subtext }) {
  return (
    <div className="flex items-center gap-4 rounded-lg border border-border bg-surface px-5 py-4 shadow-xs">
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${iconBg} ${iconColor}`}
        aria-hidden="true"
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <div className="truncate text-[13px] font-medium text-content-secondary">{label}</div>
        <div className={`mt-0.5 text-[28px] font-bold leading-tight tracking-tight ${valueColor}`}>
          {value}
        </div>
        {subtext && <div className="mt-0.5 text-[11px] text-content-muted">{subtext}</div>}
      </div>
    </div>
  );
}

export function OverviewMetrics({ activeEmployees, activeBrands, selectedRoster }) {
  const hasRoster = Boolean(selectedRoster);
  const coverageVal = hasRoster
    ? selectedRoster.metrics?.coveragePercentage != null
      ? `${Number(selectedRoster.metrics.coveragePercentage).toFixed(
          Number(selectedRoster.metrics.coveragePercentage) % 1 === 0 ? 0 : 2
        )}%`
      : 'N/A'
    : '—';

  const coverageColor = !hasRoster
    ? 'text-content-muted'
    : (selectedRoster.metrics?.coveragePercentage ?? 0) >= 100
    ? 'text-status-success'
    : (selectedRoster.metrics?.coveragePercentage ?? 0) >= 85
    ? 'text-status-warning'
    : 'text-status-danger';

  const blockingVal = hasRoster ? String(selectedRoster.blockingConflictCount ?? 0) : '—';
  const blockingColor = !hasRoster
    ? 'text-content-muted'
    : (selectedRoster.blockingConflictCount ?? 0) > 0
    ? 'text-status-danger'
    : 'text-content';

  return (
    <section
      aria-label="Summary metrics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <MetricCard
        icon={Users}
        iconBg="bg-brand-soft"
        iconColor="text-brand"
        label="Active employees"
        value={activeEmployees}
        valueColor="text-content"
      />
      <MetricCard
        icon={Layers}
        iconBg="bg-brand-soft"
        iconColor="text-brand"
        label="Active brands"
        value={activeBrands}
        valueColor="text-content"
      />
      <MetricCard
        icon={Check}
        iconBg="bg-[#e7f6ec]"
        iconColor="text-[#16803d]"
        label="Coverage"
        value={coverageVal}
        valueColor={coverageColor}
        subtext={!hasRoster ? 'Not generated' : undefined}
      />
      <MetricCard
        icon={AlertTriangle}
        iconBg="bg-[#fef6e4]"
        iconColor="text-[#b7791f]"
        label="Blocking conflicts"
        value={blockingVal}
        valueColor={blockingColor}
        subtext={!hasRoster ? 'No roster yet' : undefined}
      />
    </section>
  );
}
