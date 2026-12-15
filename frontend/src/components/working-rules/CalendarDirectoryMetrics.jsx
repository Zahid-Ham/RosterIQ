import { Calendar, CheckCircle2, Layers } from 'lucide-react';

function KpiCard({ icon: Icon, iconBg, iconColor, value, valueColor, label, sublabel }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5">
      <div
        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${iconBg}`}
        aria-hidden="true"
      >
        <Icon className={`h-4 w-4 ${iconColor}`} />
      </div>
      <div className="min-w-0">
        <div className={`text-[20px] font-bold leading-tight tabular-nums ${valueColor || 'text-content'}`}>
          {value}
        </div>
        <div className="truncate text-[11.5px] font-medium text-content-secondary">{label}</div>
        {sublabel && <div className="truncate text-[10px] text-content-muted">{sublabel}</div>}
      </div>
    </div>
  );
}

export function CalendarDirectoryMetrics({ metrics, year, loading }) {
  const unavailable = loading || !metrics;
  const pct =
    unavailable || metrics.brandsWithCalendarPct === null
      ? '—'
      : `${metrics.brandsWithCalendarPct}%`;

  return (
    <div
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
      aria-label="Working rules summary metrics"
    >
      <KpiCard
        icon={Calendar}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : metrics.totalCalendars}
        label="Operating calendars"
      />
      <KpiCard
        icon={Layers}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : metrics.calendarRulesCount}
        label="Calendar rules"
        sublabel="(brand-process)"
      />
      <KpiCard
        icon={Calendar}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : metrics.holidayDatesCount}
        label="Holiday dates"
        sublabel={`(${year})`}
      />
      <KpiCard
        icon={Calendar}
        iconBg="bg-brand-soft"
        iconColor="text-[#287a60]"
        value={unavailable ? '—' : metrics.dateSpecificOverridesCount}
        label="Date-specific overrides"
      />
      <KpiCard
        icon={CheckCircle2}
        iconBg="bg-[#e8f5ee]"
        iconColor="text-[#16803d]"
        value={pct}
        valueColor={!unavailable && metrics.brandsWithCalendarPct === 100 ? 'text-[#16803d]' : 'text-content'}
        label="Brands with assigned calendar"
        sublabel={unavailable ? '' : `(${metrics.completeBrands} / ${metrics.totalActiveBrands})`}
      />
    </div>
  );
}
