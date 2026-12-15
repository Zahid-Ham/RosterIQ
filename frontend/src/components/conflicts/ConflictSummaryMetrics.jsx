import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Layers,
  Users,
} from 'lucide-react';

function MetricCard({ icon: Icon, iconBg, iconColor, value, valueColor, label, sublabel }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface px-3 py-2.5">
      <div
        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${iconBg}`}
        aria-hidden="true"
      >
        <Icon className={`h-4 w-4 ${iconColor}`} />
      </div>
      <div className="min-w-0">
        <div className={`text-[18px] font-bold leading-tight tabular-nums ${valueColor || 'text-content'}`}>
          {value}
        </div>
        <div className="truncate text-[11.5px] font-medium text-content-secondary">{label}</div>
        {sublabel && (
          <div className="truncate text-[10.5px] text-content-muted">{sublabel}</div>
        )}
      </div>
    </div>
  );
}

export function ConflictSummaryMetrics({ summary, loading }) {
  const unavailable = loading || !summary;
  const covLabel =
    unavailable || summary.coveragePercentage === null || summary.coveragePercentage === undefined
      ? '—'
      : `${Number(summary.coveragePercentage).toFixed(1)}%`;

  return (
    <div
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-7"
      aria-label="Conflict summary metrics"
    >
      <MetricCard
        icon={AlertTriangle}
        iconBg="bg-[#fdecec]"
        iconColor="text-[#c93636]"
        value={unavailable ? '—' : summary.totalConflicts}
        label="Total conflicts"
      />
      <MetricCard
        icon={AlertCircle}
        iconBg="bg-[#fdecec]"
        iconColor="text-[#c93636]"
        value={unavailable ? '—' : summary.blockingConflicts}
        valueColor={!unavailable && summary.blockingConflicts > 0 ? 'text-[#c93636]' : 'text-content'}
        label="Blocking conflicts"
        sublabel="Must be resolved"
      />
      <MetricCard
        icon={AlertTriangle}
        iconBg="bg-[#fef6e7]"
        iconColor="text-[#b7791f]"
        value={unavailable ? '—' : summary.preferenceWarnings}
        label="Preference warnings"
        sublabel="Optional to resolve"
      />
      <MetricCard
        icon={CheckCircle2}
        iconBg="bg-[#e8f5ee]"
        iconColor="text-[#16803d]"
        value={covLabel}
        valueColor={!unavailable && summary.coveragePercentage === 100 ? 'text-[#16803d]' : 'text-content'}
        label="Current coverage"
      />
      <MetricCard
        icon={Users}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : summary.affectedEmployees}
        label="Affected employees"
      />
      <MetricCard
        icon={Layers}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : summary.affectedBrands}
        label="Affected brands"
      />
      <MetricCard
        icon={GitBranch}
        iconBg="bg-[#eef1f4]"
        iconColor="text-[#475467]"
        value={unavailable ? '—' : summary.affectedProcesses}
        label="Affected processes"
      />
    </div>
  );
}
