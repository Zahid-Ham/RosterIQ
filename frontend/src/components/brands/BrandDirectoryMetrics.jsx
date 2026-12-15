import { Box, Calendar, CheckCircle2, GitBranch, Layers } from 'lucide-react';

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

export function BrandDirectoryMetrics({ metrics, loading }) {
  const unavailable = loading || !metrics;
  const pct =
    unavailable || metrics.brandsWithProcessesPct === null
      ? '—'
      : `${metrics.brandsWithProcessesPct}%`;

  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
      aria-label="Brands and processes summary metrics"
    >
      <KpiCard
        icon={Layers}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : metrics.totalBrands}
        label="Total brands"
      />
      <KpiCard
        icon={GitBranch}
        iconBg="bg-[#eef1f4]"
        iconColor="text-[#475467]"
        value={unavailable ? '—' : metrics.totalProcesses}
        label="Total processes"
      />
      <KpiCard
        icon={Box}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : metrics.totalBrandProcesses}
        label="Brand-process configurations"
      />
      <KpiCard
        icon={Calendar}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : metrics.totalCalendars}
        label="Operating calendars"
      />
      <KpiCard
        icon={CheckCircle2}
        iconBg="bg-[#e8f5ee]"
        iconColor="text-[#16803d]"
        value={pct}
        valueColor={!unavailable && metrics.brandsWithProcessesPct === 100 ? 'text-[#16803d]' : 'text-content'}
        label="Brands with processes"
      />
    </div>
  );
}
