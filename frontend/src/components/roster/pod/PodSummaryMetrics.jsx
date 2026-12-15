import { AlertTriangle, Check, Layers, Users } from 'lucide-react';
import { formatCoveragePct } from '../../../utils/coverageUtils.js';

function MetricCard({ icon: Icon, iconBg, iconColor, label, value, valueColor, subtext, title }) {
  return (
    <div
      title={title}
      className="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3.5 shadow-xs"
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${iconBg} ${iconColor}`}
        aria-hidden="true"
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <div className="truncate text-[12px] font-medium text-content-secondary">{label}</div>
        <div className={`text-[22px] font-bold leading-tight tracking-tight ${valueColor}`}>
          {value}
        </div>
        {subtext && <div className="truncate text-[10.5px] text-content-muted">{subtext}</div>}
      </div>
    </div>
  );
}

export function PodSummaryMetrics({ podData, availabilityDate }) {
  const pct = podData.coveragePct;
  const covColor =
    pct == null
      ? 'text-content-muted'
      : pct >= 100
      ? 'text-[#16803d]'
      : pct >= 85
      ? 'text-[#b7791f]'
      : 'text-[#c93636]';

  const blockingCount = podData.blockingConflicts.length;
  const warningCount = podData.warningConflicts.length;

  return (
    <section
      aria-label="Pod summary metrics"
      className="grid grid-cols-2 gap-3 xl:grid-cols-4"
    >
      <MetricCard
        icon={Check}
        iconBg="bg-[#e7f6ec]"
        iconColor="text-[#16803d]"
        label="Pod coverage"
        value={formatCoveragePct(pct)}
        valueColor={covColor}
        title={`${podData.totalFulfilled} fulfilled / ${podData.totalRequired} required staffing units`}
      />
      <MetricCard
        icon={Layers}
        iconBg="bg-brand-soft"
        iconColor="text-brand"
        label="Active brands"
        value={podData.podBrands.length}
        valueColor="text-content"
        title="Distinct active brands owned by this pod"
      />
      <MetricCard
        icon={Users}
        iconBg="bg-brand-soft"
        iconColor="text-brand"
        label="Daily availability"
        value={`${podData.dailyAvailability.available} / ${podData.dailyAvailability.total}`}
        valueColor="text-content"
        subtext={availabilityDate ? `on ${availabilityDate}` : undefined}
        title="Employees scheduled as Working (W) on the selected date"
      />
      <MetricCard
        icon={AlertTriangle}
        iconBg="bg-[#fef6e4]"
        iconColor="text-[#b7791f]"
        label="Blocking conflicts"
        value={blockingCount}
        valueColor={blockingCount > 0 ? 'text-[#c93636]' : 'text-content'}
        subtext={warningCount > 0 ? `${warningCount} warning(s)` : undefined}
        title="Distinct blocking conflicts referencing employees, brands, or processes in this pod"
      />
    </section>
  );
}
