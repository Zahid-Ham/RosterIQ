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

export function BrandSummaryMetrics({ brandData }) {
  const pct = brandData.coveragePct;
  const covColor =
    pct == null
      ? 'text-content-muted'
      : pct >= 100
      ? 'text-[#16803d]'
      : pct >= 85
      ? 'text-[#b7791f]'
      : 'text-[#c93636]';

  const blocking = brandData.blockingConflicts.length;
  const warnings = brandData.warningConflicts.length;

  return (
    <section aria-label="Brand summary metrics" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <MetricCard
        icon={Check}
        iconBg="bg-[#e7f6ec]"
        iconColor="text-[#16803d]"
        label="Brand coverage"
        value={formatCoveragePct(pct)}
        valueColor={covColor}
        title={`${brandData.totalFulfilled} fulfilled / ${brandData.totalRequired} required staffing units`}
      />
      <MetricCard
        icon={Layers}
        iconBg="bg-brand-soft"
        iconColor="text-brand"
        label="Active processes"
        value={brandData.bpRows.length}
        valueColor="text-content"
        title="Distinct active brand-process configurations for this brand"
      />
      <MetricCard
        icon={Users}
        iconBg="bg-brand-soft"
        iconColor="text-brand"
        label="Primary resources"
        value={brandData.primaryCount}
        valueColor="text-content"
        title="Distinct employees with effective primary allocations to this brand"
      />
      <MetricCard
        icon={AlertTriangle}
        iconBg="bg-[#fef6e4]"
        iconColor="text-[#b7791f]"
        label="Blocking conflicts"
        value={blocking}
        valueColor={blocking > 0 ? 'text-[#c93636]' : 'text-content'}
        subtext={warnings > 0 ? `${warnings} warning(s)` : undefined}
        title="Distinct blocking conflicts affecting this brand"
      />
    </section>
  );
}
