import { CalendarCheck, CalendarOff, Clock, Umbrella } from 'lucide-react';
import { formatDuration } from '../../../utils/employeeRosterUtils.js';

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

export function EmployeeSummaryMetrics({ empData }) {
  const { breakdown, approvedAbsenceDays, monthlyWorkloadMinutes, monthlyCapacityMinutes, workloadUtilizationPct } = empData;

  return (
    <section aria-label="Employee summary metrics" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <MetricCard
        icon={CalendarCheck}
        iconBg="bg-[#e7f6ec]"
        iconColor="text-[#16803d]"
        label="Working days"
        value={breakdown.W}
        valueColor="text-content"
      />
      <MetricCard
        icon={CalendarOff}
        iconBg="bg-[#e4edfc]"
        iconColor="text-[#244b91]"
        label="Weekly offs"
        value={breakdown.O}
        valueColor="text-content"
      />
      <MetricCard
        icon={Umbrella}
        iconBg="bg-[#fef6e4]"
        iconColor="text-[#b7791f]"
        label="Approved absences"
        value={approvedAbsenceDays}
        valueColor="text-content"
        subtext={`${breakdown.L} leave · ${breakdown.C} comp-off`}
        title="Approved leave (L) and comp-off (C) days. Holiday offs (H) are tracked separately."
      />
      <MetricCard
        icon={Clock}
        iconBg="bg-brand-soft"
        iconColor="text-brand"
        label="Scheduled workload"
        value={formatDuration(monthlyWorkloadMinutes)}
        valueColor="text-brand"
        subtext={`${workloadUtilizationPct}% of ${formatDuration(monthlyCapacityMinutes)}`}
        title="Sum of actual scheduled assignment effort minutes across the month"
      />
    </section>
  );
}
