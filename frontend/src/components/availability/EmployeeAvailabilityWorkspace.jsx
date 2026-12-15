import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  History,
  Info,
  Plus,
  X,
} from 'lucide-react';
import { AvailabilityMonthlyCalendar } from './AvailabilityMonthlyCalendar.jsx';
import {
  computeEmployeeAvailabilitySummary,
  getInclusiveDaysBetween,
} from '../../utils/availabilityManagementUtils.js';
import {
  getEmployeePodLeadInfo,
  getInitials,
  getMonthRange,
  rangesOverlap,
} from '../../utils/employeeManagementUtils.js';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Info },
  { id: 'leave', label: 'Leave & Comp-offs', icon: Calendar },
  { id: 'unavailability', label: 'Unavailability', icon: Ban },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'history', label: 'History', icon: History },
];

const TYPE_META = {
  leave: { badge: 'L', label: 'Approved leave', cls: 'bg-[#fdecec] text-[#b42318]' },
  comp_off: { badge: 'C', label: 'Approved comp-off', cls: 'bg-[#f3e8ff] text-[#6b21a8]' },
  unavailable: { badge: 'U', label: 'Unavailability', cls: 'bg-[#fef6e7] text-[#92610f]' },
};

function KV({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border/50 py-1.5 text-[12px] last:border-b-0">
      <span className="text-content-secondary">{label}</span>
      <span className="font-semibold tabular-nums text-content">{value}</span>
    </div>
  );
}

export function EmployeeAvailabilityWorkspace({
  employee,
  activeTab,
  onTabChange,
  year,
  month,
  monthLabel,
  onShiftMonth,
  lookups,
  absences,
  holidays,
  activeRoster,
  rosterDays,
  auditEvents,
  auditLoading,
  onAddAbsence,
  onAddUnavailability,
  onChangeStatus,
}) {
  const [selectedDate, setSelectedDate] = useState(`${year}-${String(month).padStart(2, '0')}-01`);

  if (!employee) {
    return (
      <section className="flex min-h-[320px] items-center justify-center rounded-lg border border-border bg-surface p-8 text-center text-[13px] text-content-secondary">
        Select an employee from the directory to view and manage their availability.
      </section>
    );
  }

  const { podName, leadName, isPodLead } = getEmployeePodLeadInfo(
    employee,
    lookups.podsById,
    lookups.employeesById
  );
  const { start, end } = getMonthRange(year, month);
  const summary = computeEmployeeAvailabilitySummary({
    employee,
    absences,
    holidays,
    rosterDays,
    year,
    month,
  });

  const rosterDaysByDate = Object.fromEntries(
    rosterDays.filter((d) => d.employeeId === employee.id).map((d) => [d.date, d])
  );

  const empAbsences = absences.filter((ab) => ab.employeeId === employee.id);
  const monthAbsences = empAbsences.filter((ab) =>
    rangesOverlap(ab.startDate || '', ab.endDate || ab.startDate || '', start, end)
  );
  const leaveCompRecords = empAbsences.filter(
    (ab) => ab.absenceType === 'leave' || ab.absenceType === 'comp_off'
  );
  const unavailRecords = empAbsences.filter((ab) => ab.absenceType === 'unavailable');

  const rosterUrl = activeRoster
    ? `/app/rosters?year=${year}&month=${month}&rosterId=${encodeURIComponent(activeRoster.id)}&view=employee&employeeId=${encodeURIComponent(employee.id)}`
    : `/app/rosters?year=${year}&month=${month}&view=employee&employeeId=${encodeURIComponent(employee.id)}`;

  const renderRecordsTable = (records, includeHolidays = false) => {
    const holRows = includeHolidays ? summary.monthHolidays : [];
    if (records.length === 0 && holRows.length === 0) {
      return (
        <p className="py-5 text-center text-[12px] text-content-secondary">
          No availability records for {monthLabel}.
        </p>
      );
    }
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="border-b border-border text-[11px] text-content-secondary">
              <th className="py-2 pr-2 font-medium">Type</th>
              <th className="py-2 pr-2 font-medium">Start date</th>
              <th className="py-2 pr-2 font-medium">End date</th>
              <th className="py-2 pr-2 font-medium">Duration</th>
              <th className="py-2 pr-2 font-medium">Status</th>
              <th className="py-2 pr-2 font-medium">Reason</th>
              <th className="py-2 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {records.map((ab) => {
              const meta = TYPE_META[ab.absenceType] || { badge: '?', label: ab.absenceType, cls: 'bg-surface-muted' };
              const days = getInclusiveDaysBetween(ab.startDate, ab.endDate);
              return (
                <tr key={ab.id} className="border-b border-border/50 last:border-b-0">
                  <td className="whitespace-nowrap py-2 pr-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-content">
                      <span className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${meta.cls}`}>
                        {meta.badge}
                      </span>
                      {meta.label}
                    </span>
                  </td>
                  <td className="whitespace-nowrap py-2 pr-2 tabular-nums text-content-secondary">
                    {ab.startDate}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-2 tabular-nums text-content-secondary">
                    {ab.endDate}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-2 tabular-nums text-content-secondary">
                    {days} {days === 1 ? 'day' : 'days'}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold capitalize ${
                        ab.status === 'approved'
                          ? 'bg-[#e8f5ee] text-[#16803d]'
                          : ab.status === 'pending'
                          ? 'bg-[#fef6e7] text-[#92610f]'
                          : 'bg-surface-muted text-content-secondary'
                      }`}
                    >
                      {ab.status}
                    </span>
                  </td>
                  <td className="py-2 pr-2 text-content-secondary">{ab.reason || '—'}</td>
                  <td className="whitespace-nowrap py-2 text-right">
                    <div className="inline-flex items-center gap-1">
                      {ab.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onChangeStatus(ab, 'approved')}
                            aria-label="Approve absence"
                            className="rounded border border-[#b9dfd0] bg-[#e8f5ee] p-1 text-[#16803d] hover:opacity-80"
                          >
                            <Check className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeStatus(ab, 'rejected')}
                            aria-label="Reject absence"
                            className="rounded border border-[#f6d0d0] bg-[#fdecec] p-1 text-[#b42318] hover:opacity-80"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </>
                      )}
                      {ab.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => onChangeStatus(ab, 'cancelled')}
                          className="rounded border border-border px-2 py-0.5 text-[10.5px] text-content-secondary hover:bg-surface-muted"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {holRows.map((h) => (
              <tr key={`hol-${h.id}`} className="border-b border-border/50 last:border-b-0">
                <td className="whitespace-nowrap py-2 pr-2">
                  <span className="inline-flex items-center gap-1.5 font-medium text-content">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#e8f0fe] text-[10px] font-bold text-[#1d4ed8]">
                      H
                    </span>
                    Public holiday
                  </span>
                </td>
                <td className="whitespace-nowrap py-2 pr-2 tabular-nums text-content-secondary">{h.date}</td>
                <td className="whitespace-nowrap py-2 pr-2 tabular-nums text-content-secondary">{h.date}</td>
                <td className="whitespace-nowrap py-2 pr-2 text-content-secondary">1 day</td>
                <td className="whitespace-nowrap py-2 pr-2">
                  <span className="rounded-full bg-[#e8f0fe] px-2 py-0.5 text-[10.5px] font-semibold text-[#1d4ed8]">
                    {employee.worksOnPublicHolidays ? 'Working' : 'Entitled off'}
                  </span>
                </td>
                <td className="py-2 pr-2 text-content-secondary">{h.name}</td>
                <td className="py-2 text-right text-[11px] text-content-muted">
                  <Link to="/app/rules" className="text-brand hover:underline">
                    Rules
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <section
      aria-label="Employee availability workspace"
      className="flex flex-col rounded-lg border border-border bg-surface"
    >
      {/* Identity Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[14px] font-bold text-brand"
            aria-hidden="true"
          >
            {getInitials(employee.fullName)}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-bold text-content">
              {employee.fullName} ({employee.employeeCode})
            </h2>
            <p className="truncate text-[12px] text-content-secondary">
              {employee.designation || 'Team Member'} | {podName} |{' '}
              {isPodLead ? 'Pod Lead' : `Pod Lead: ${leadName}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
              employee.active !== false
                ? 'bg-[#e8f5ee] text-[#16803d]'
                : 'bg-surface-muted text-content-secondary'
            }`}
          >
            {employee.active !== false ? 'Active' : 'Archived'}
          </span>
          <Link
            to={rosterUrl}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-[12px] font-medium text-content hover:bg-surface-muted"
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            View roster
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Availability workspace sections"
        className="flex items-center gap-1 overflow-x-auto border-b border-border px-2"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-[12.5px] transition-colors ${
                active
                  ? 'border-brand font-semibold text-brand'
                  : 'border-transparent font-medium text-content-secondary hover:text-content'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="p-4">
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="rounded-md border border-border p-3 lg:col-span-5">
                <h3 className="mb-2 text-[13px] font-semibold text-content">
                  Availability summary ({monthLabel})
                </h3>
                <KV
                  label={summary.hasRoster ? 'Working days' : 'Potential available days'}
                  value={summary.workingDays}
                />
                <KV
                  label="Weekly offs"
                  value={summary.weeklyOffs !== null ? summary.weeklyOffs : `${employee.weeklyOffCount ?? 1}/wk`}
                />
                <KV label="Approved leave" value={summary.leaveDays} />
                <KV label="Approved comp-offs" value={summary.compOffDays} />
                <KV label="Unavailability days" value={summary.unavailableDays} />
                <KV label="Public holidays" value={summary.publicHolidayCount} />
                <div className="mt-2.5 flex items-start gap-1.5 rounded-md border border-[#b9dfd0] bg-[#eef7f3] px-2.5 py-1.5 text-[11.5px] text-brand">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {summary.hasRoster
                      ? `${summary.workingDays} scheduled working day(s) in ${monthLabel} (r${activeRoster.revision}).`
                      : `${summary.workingDays} potential available day(s) based on mandatory restrictions.`}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-7">
                <AvailabilityMonthlyCalendar
                  year={year}
                  month={month}
                  summary={summary}
                  rosterDaysByDate={rosterDaysByDate}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  onShiftMonth={onShiftMonth}
                />
              </div>
            </div>

            <div className="rounded-md border border-border p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[13.5px] font-semibold text-content">
                  Availability records ({monthLabel})
                </h3>
                <button
                  type="button"
                  onClick={() => onAddAbsence(employee.id, selectedDate)}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 text-[12px] font-medium text-content hover:bg-surface-muted"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add record
                </button>
              </div>
              {renderRecordsTable(monthAbsences, true)}
            </div>
          </div>
        )}

        {activeTab === 'leave' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[12px] text-content-secondary">
                All approved and pending leave &amp; comp-off records for {employee.fullName}.
              </p>
              <button
                type="button"
                onClick={() => onAddAbsence(employee.id, selectedDate)}
                className="inline-flex h-8 items-center gap-1 rounded-md bg-brand px-3 text-[12px] font-semibold text-white hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add absence
              </button>
            </div>
            <div className="rounded border border-border px-3">{renderRecordsTable(leaveCompRecords, false)}</div>
          </div>
        )}

        {activeTab === 'unavailability' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[12px] text-content-secondary">
                Mandatory unavailability records (distinct from preferred weekly offs).
              </p>
              <button
                type="button"
                onClick={() => onAddUnavailability(employee.id, selectedDate)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-surface px-3 text-[12px] font-medium text-content hover:bg-surface-muted"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add unavailability
              </button>
            </div>
            <div className="rounded border border-border px-3">{renderRecordsTable(unavailRecords, false)}</div>
          </div>
        )}

        {activeTab === 'calendar' && (
          <div className="space-y-3">
            <AvailabilityMonthlyCalendar
              year={year}
              month={month}
              summary={summary}
              rosterDaysByDate={rosterDaysByDate}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onShiftMonth={onShiftMonth}
            />
            <div className="rounded-md border border-border bg-surface-muted/40 p-3 text-[12px]">
              <div className="font-semibold text-content">Selected date: {selectedDate}</div>
              <div className="mt-1 text-content-secondary">
                {rosterDaysByDate[selectedDate]
                  ? `Scheduled status: ${rosterDaysByDate[selectedDate].status} (${rosterDaysByDate[selectedDate].totalAssignedMinutes}m assigned)`
                  : 'No generated roster status for this date.'}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div>
            {auditLoading ? (
              <p className="py-6 text-center text-[12px] text-content-secondary">Loading history…</p>
            ) : auditEvents.length === 0 ? (
              <p className="rounded border border-dashed border-border py-6 text-center text-[12px] text-content-secondary">
                No availability audit events recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded border border-border px-3">
                <table className="w-full text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-border text-[11px] text-content-secondary">
                      <th className="py-2 pr-2 font-medium">Timestamp</th>
                      <th className="py-2 pr-2 font-medium">Action</th>
                      <th className="py-2 pr-2 font-medium">Actor</th>
                      <th className="py-2 font-medium">Changed fields</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditEvents.map((ev) => (
                      <tr key={ev.id} className="border-b border-border/50 last:border-b-0">
                        <td className="whitespace-nowrap py-2 pr-2 text-[11.5px] text-content-secondary">
                          {ev.timestamp ? new Date(ev.timestamp).toLocaleString() : '—'}
                        </td>
                        <td className="py-2 pr-2 font-medium text-content">{ev.action}</td>
                        <td className="py-2 pr-2 text-content-secondary">{ev.actorId || '—'}</td>
                        <td className="py-2 font-mono text-[11px] text-content-secondary">
                          {ev.changedFields ? Object.keys(ev.changedFields).join(', ') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
