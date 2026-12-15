import { AlertTriangle, Check, Info, Layers, Users } from 'lucide-react';

function MetricCard({ icon: Icon, iconBg, iconColor, label, value, valueColor, title }) {
  return (
    <div
      title={title}
      className="flex items-center gap-3.5 rounded-lg border border-border bg-surface px-4 py-3.5 shadow-xs"
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${iconBg} ${iconColor}`}
        aria-hidden="true"
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <div className="truncate text-[12.5px] font-medium text-content-secondary">{label}</div>
        <div className={`text-[24px] font-bold leading-tight tracking-tight ${valueColor}`}>
          {value}
        </div>
      </div>
    </div>
  );
}

export function RosterSummaryMetrics({ roster }) {
  const m = roster?.metrics;
  const hasRoster = Boolean(roster && m);

  const covVal = hasRoster
    ? m.coveragePercentage != null
      ? `${Number(m.coveragePercentage).toFixed(Number(m.coveragePercentage) % 1 === 0 ? 0 : 2)}%`
      : 'N/A'
    : '—';

  const covColor = !hasRoster
    ? 'text-content-muted'
    : (m.coveragePercentage ?? 0) >= 100
    ? 'text-[#16803d]'
    : (m.coveragePercentage ?? 0) >= 85
    ? 'text-[#b7791f]'
    : 'text-[#c93636]';

  const reqVal = hasRoster ? m.totalRequiredStaffingUnits.toLocaleString() : '—';
  const assignedVal = hasRoster ? m.totalFulfilledStaffingUnits.toLocaleString() : '—';
  const rawAssignments = hasRoster ? (m.primaryAssignments + m.backupAssignments) : 0;
  const blockingVal = hasRoster ? String(roster.blockingConflictCount ?? 0) : '—';
  const warningVal = hasRoster ? String(roster.warningConflictCount ?? 0) : '—';

  return (
    <section
      aria-label="Roster summary metrics"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
    >
      <MetricCard
        icon={Check}
        iconBg="bg-[#e7f6ec]"
        iconColor="text-[#16803d]"
        label="Coverage"
        value={covVal}
        valueColor={covColor}
      />
      <MetricCard
        icon={Layers}
        iconBg="bg-brand-soft"
        iconColor="text-brand"
        label="Required staffing"
        value={reqVal}
        valueColor="text-content"
      />
      <MetricCard
        icon={Users}
        iconBg="bg-brand-soft"
        iconColor="text-brand"
        label="Assigned"
        value={assignedVal}
        valueColor="text-content"
        title={
          hasRoster
            ? `Fulfilled required staffing units. Total raw assignments (incl. any overstaffing): ${rawAssignments}.`
            : undefined
        }
      />
      <MetricCard
        icon={AlertTriangle}
        iconBg="bg-[#fef6e4]"
        iconColor="text-[#b7791f]"
        label="Blocking conflicts"
        value={blockingVal}
        valueColor={hasRoster && (roster.blockingConflictCount ?? 0) > 0 ? 'text-[#c93636]' : 'text-content'}
      />
      <MetricCard
        icon={Info}
        iconBg="bg-[#f2f4f6]"
        iconColor="text-[#475467]"
        label="Preference warnings"
        value={warningVal}
        valueColor="text-content"
      />
    </section>
  );
}
