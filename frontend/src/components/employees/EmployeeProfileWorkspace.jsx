import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  Calendar,
  Clock,
  History,
  Layers,
  MoreHorizontal,
  Pencil,
  User,
} from 'lucide-react';
import { EmployeeProfileTabs } from './EmployeeProfileTabs.jsx';
import { formatDuration } from '../../utils/employeeRosterUtils.js';
import {
  computeEmployeeMonthSummary,
  getAllocationStatus,
  getEmployeePodLeadInfo,
  getInitials,
  isAllocationEffectiveOnDate,
} from '../../utils/employeeManagementUtils.js';
import { formatWeekdays } from '../../utils/formatters.js';

function KeyValueRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border/50 py-1.5 text-[12px] last:border-b-0">
      <span className="text-content-secondary">{label}</span>
      <span className="text-right font-medium text-content">{value}</span>
    </div>
  );
}

export function EmployeeProfileWorkspace({
  employee,
  activeTab,
  onTabChange,
  year,
  month,
  lookups,
  allocations,
  absences,
  activeRoster,
  rosterDays,
  auditEvents,
  auditLoading,
  onEdit,
  onArchive,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [allocFilter, setAllocFilter] = useState('all');
  const menuRef = useRef(null);

  useEffect(() => {
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!employee) {
    return (
      <section className="flex min-h-[320px] items-center justify-center rounded-lg border border-border bg-surface p-8 text-center text-[13px] text-content-secondary">
        Select an employee from the directory to inspect their profile, allocations, and scheduling rules.
      </section>
    );
  }

  const { podsById, employeesById, brandsById, processesById, brandProcessesById, calendarsById } = lookups;
  const { podName, leadName, isPodLead } = getEmployeePodLeadInfo(employee, podsById, employeesById);
  const referenceDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const monthLabel = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const empAllocs = allocations.filter((a) => a.employeeId === employee.id);
  const effectiveAllocs = empAllocs.filter((a) => isAllocationEffectiveOnDate(a, referenceDate));
  const filteredAllocs = empAllocs.filter((a) => {
    const st = getAllocationStatus(a, referenceDate);
    if (allocFilter === 'primary') return a.allocationType === 'primary';
    if (allocFilter === 'backup') return a.allocationType === 'backup';
    if (allocFilter === 'effective') return st === 'effective';
    if (allocFilter === 'expired') return st === 'expired';
    return true;
  });

  const empAbsences = absences.filter((ab) => ab.employeeId === employee.id);
  const empDays = rosterDays.filter((d) => d.employeeId === employee.id);
  const monthSummary = computeEmployeeMonthSummary(empDays);
  const holCal = employee.holidayCalendarId ? calendarsById[employee.holidayCalendarId] : null;
  const rosterUrl = activeRoster
    ? `/app/rosters?year=${year}&month=${month}&rosterId=${encodeURIComponent(activeRoster.id)}&view=employee&employeeId=${encodeURIComponent(employee.id)}`
    : `/app/rosters?year=${year}&month=${month}&view=employee&employeeId=${encodeURIComponent(employee.id)}`;

  const renderAllocRows = (list) =>
    list.map((a) => {
      const bp = brandProcessesById[a.brandProcessId];
      const brand = bp ? brandsById[bp.brandId] : null;
      const proc = bp ? processesById[bp.processId] : null;
      const status = getAllocationStatus(a, referenceDate);
      return (
        <tr key={a.id} className="border-b border-border/50 text-[12px] last:border-b-0">
          <td className="py-2 pr-2 font-medium text-content">
            {brand ? `${brand.brandCode} – ${brand.name}` : bp?.brandId || '—'}
          </td>
          <td className="py-2 pr-2 text-content-secondary">
            {proc ? `${proc.name} (${proc.code})` : bp?.processId || '—'}
          </td>
          <td className="py-2 pr-2">
            <span
              className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold capitalize ${
                a.allocationType === 'primary'
                  ? 'bg-[#e8f5ee] text-[#16803d]'
                  : 'bg-[#e8f0fe] text-[#1d4ed8]'
              }`}
            >
              {a.allocationType}
            </span>
          </td>
          <td className="py-2 pr-2 capitalize text-content-secondary">{bp?.assignmentMode || 'flexible'}</td>
          <td className="py-2 pr-2 tabular-nums text-content-secondary">
            {bp?.effortMinutes ? `${bp.effortMinutes} min/day` : '—'}
          </td>
          <td className="whitespace-nowrap py-2 text-[11.5px] text-content-secondary">
            {a.effectiveFrom || '—'} – {a.effectiveTo || 'Ongoing'}
            {activeTab === 'allocations' && status !== 'effective' && (
              <span className="ml-1.5 rounded bg-surface-muted px-1.5 py-0.5 text-[10px] capitalize">
                {status}
              </span>
            )}
          </td>
        </tr>
      );
    });

  return (
    <section
      aria-label="Employee profile workspace"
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
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-[16.5px] font-bold text-content">
                {employee.fullName} ({employee.employeeCode})
              </h2>
            </div>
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
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Employee actions"
              aria-expanded={menuOpen}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-content-secondary hover:bg-surface-muted"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 z-20 mt-1 w-48 rounded-md border border-border bg-surface py-1 shadow-sm"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(employee);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-content hover:bg-surface-muted"
                >
                  <Pencil className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  Edit employee
                </button>
                <Link
                  to={rosterUrl}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-[12px] text-content hover:bg-surface-muted"
                >
                  <Calendar className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  View employee roster
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onTabChange('allocations');
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-content hover:bg-surface-muted"
                >
                  <Layers className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  Manage allocations
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onTabChange('history');
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-content hover:bg-surface-muted"
                >
                  <History className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  View history
                </button>
                {employee.active !== false && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onArchive(employee);
                    }}
                    className="flex w-full items-center gap-2 border-t border-border/60 px-3 py-1.5 text-left text-[12px] text-[#c93636] hover:bg-[#fdecec]"
                  >
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    Archive employee
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <EmployeeProfileTabs activeTab={activeTab} onChange={onTabChange} />

      {/* Tab Body */}
      <div className="p-4">
        {activeTab === 'profile' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Basic info */}
              <div className="rounded-md border border-border p-3">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-content">
                    <User className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                    Basic information
                  </h3>
                  <button
                    type="button"
                    onClick={() => onEdit(employee)}
                    className="text-[11.5px] font-medium text-brand hover:underline"
                  >
                    Edit
                  </button>
                </div>
                <KeyValueRow label="Employee code" value={employee.employeeCode} />
                <KeyValueRow label="Full name" value={employee.fullName} />
                <KeyValueRow label="Email" value={employee.email || '—'} />
                <KeyValueRow label="Designation" value={employee.designation || '—'} />
                <KeyValueRow label="Pod" value={podName} />
                <KeyValueRow
                  label="Status"
                  value={employee.active !== false ? 'Active' : 'Archived'}
                />
                <KeyValueRow
                  label="Eligible skills"
                  value={(employee.skills || []).join(', ') || 'None'}
                />
              </div>

              <div className="space-y-3">
                {/* Work capacity */}
                <div className="rounded-md border border-border p-3">
                  <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-content">
                    <Clock className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                    Work capacity
                  </h3>
                  <KeyValueRow
                    label="Daily capacity"
                    value={`${employee.dailyCapacityMinutes} min (${formatDuration(employee.dailyCapacityMinutes)})`}
                  />
                  <KeyValueRow
                    label="Mandatory weekly rest"
                    value={`${employee.weeklyOffCount ?? 1} day/week`}
                  />
                  <KeyValueRow
                    label="Holiday entitlement"
                    value={employee.worksOnPublicHolidays ? 'Works on public holidays' : holCal?.name || 'Off on public holidays'}
                  />
                  {monthSummary && (
                    <KeyValueRow
                      label={`Monthly capacity (${monthLabel})`}
                      value={`${monthSummary.availableCapacityMinutes.toLocaleString()} min (${formatDuration(monthSummary.availableCapacityMinutes)})`}
                    />
                  )}
                </div>

                {/* Current month summary */}
                <div className="rounded-md border border-border p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-content">
                      <Calendar className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                      Current month summary ({monthLabel})
                    </h3>
                    {activeRoster && (
                      <span className="text-[10.5px] font-medium text-content-muted">
                        r{activeRoster.revision} · {activeRoster.lifecycleStatus}
                      </span>
                    )}
                  </div>
                  {!monthSummary ? (
                    <div className="py-2 text-[12px] text-content-secondary">
                      <p>No roster generated for this month.</p>
                      <Link to={rosterUrl} className="mt-1 inline-block font-medium text-brand hover:underline">
                        Open Roster Planner
                      </Link>
                    </div>
                  ) : (
                    <>
                      <KeyValueRow label="Working days" value={monthSummary.workingDays} />
                      <KeyValueRow label="Weekly offs" value={monthSummary.weeklyOffs} />
                      <KeyValueRow label="Approved absences" value={monthSummary.approvedAbsences} />
                      <KeyValueRow
                        label="Scheduled workload"
                        value={formatDuration(monthSummary.scheduledMinutes)}
                      />
                      <div className="mt-2">
                        <div className="mb-1 flex items-center justify-between text-[12px]">
                          <span className="text-content-secondary">Utilization</span>
                          <span
                            className={`font-semibold tabular-nums ${
                              monthSummary.isOverloaded ? 'text-[#c93636]' : 'text-content'
                            }`}
                          >
                            {monthSummary.utilizationPct}%
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className={`h-full rounded-full ${
                              monthSummary.isOverloaded ? 'bg-[#c93636]' : 'bg-[#287a60]'
                            }`}
                            style={{ width: `${Math.min(monthSummary.utilizationPct, 100)}%` }}
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Effective assigned brands & processes */}
            <div className="rounded-md border border-border p-3">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-content">
                  <Layers className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  Assigned brands & processes (effective)
                </h3>
                <button
                  type="button"
                  onClick={() => onTabChange('allocations')}
                  className="text-[11.5px] font-medium text-brand hover:underline"
                >
                  View all ({empAllocs.length})
                </button>
              </div>
              {effectiveAllocs.length === 0 ? (
                <p className="py-3 text-[12px] text-content-secondary">
                  No effective brand-process allocations for {monthLabel}.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-border text-[11px] text-content-secondary">
                        <th className="py-1.5 pr-2 font-medium">Brand</th>
                        <th className="py-1.5 pr-2 font-medium">Process</th>
                        <th className="py-1.5 pr-2 font-medium">Allocation role</th>
                        <th className="py-1.5 pr-2 font-medium">Mode</th>
                        <th className="py-1.5 pr-2 font-medium">Effort</th>
                        <th className="py-1.5 font-medium">Period</th>
                      </tr>
                    </thead>
                    <tbody>{renderAllocRows(effectiveAllocs)}</tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'allocations' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {['all', 'primary', 'backup', 'effective', 'expired'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setAllocFilter(f)}
                    className={`rounded-md border px-2.5 py-1 text-[11.5px] font-medium capitalize ${
                      allocFilter === f
                        ? 'border-brand bg-brand-soft text-brand'
                        : 'border-border bg-surface text-content-secondary hover:bg-surface-muted'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <Link to="/app/allocations" className="text-[12px] font-medium text-brand hover:underline">
                Open Allocations Management →
              </Link>
            </div>
            {filteredAllocs.length === 0 ? (
              <p className="rounded border border-dashed border-border py-6 text-center text-[12px] text-content-secondary">
                No allocations match this filter.
              </p>
            ) : (
              <div className="overflow-x-auto rounded border border-border px-3">
                <table className="w-full text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-border text-[11px] text-content-secondary">
                      <th className="py-2 pr-2 font-medium">Brand</th>
                      <th className="py-2 pr-2 font-medium">Process</th>
                      <th className="py-2 pr-2 font-medium">Role</th>
                      <th className="py-2 pr-2 font-medium">Mode</th>
                      <th className="py-2 pr-2 font-medium">Effort</th>
                      <th className="py-2 font-medium">Effective period</th>
                    </tr>
                  </thead>
                  <tbody>{renderAllocRows(filteredAllocs)}</tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'availability' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] text-content-secondary">
                Configured absences, approved leave, comp-offs, and unavailability for {employee.fullName}.
              </p>
              <Link to="/app/availability" className="text-[12px] font-medium text-brand hover:underline">
                Manage Availability →
              </Link>
            </div>
            {empAbsences.length === 0 ? (
              <p className="rounded border border-dashed border-border py-6 text-center text-[12px] text-content-secondary">
                No availability or absence records for this employee.
              </p>
            ) : (
              <div className="overflow-x-auto rounded border border-border px-3">
                <table className="w-full text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-border text-[11px] text-content-secondary">
                      <th className="py-2 pr-2 font-medium">Type</th>
                      <th className="py-2 pr-2 font-medium">Start</th>
                      <th className="py-2 pr-2 font-medium">End</th>
                      <th className="py-2 pr-2 font-medium">Status</th>
                      <th className="py-2 font-medium">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {empAbsences.map((ab) => (
                      <tr key={ab.id} className="border-b border-border/50 last:border-b-0">
                        <td className="py-2 pr-2 font-medium capitalize text-content">
                          {String(ab.absenceType || '').replace(/_/g, ' ')}
                        </td>
                        <td className="py-2 pr-2 tabular-nums text-content-secondary">{ab.startDate}</td>
                        <td className="py-2 pr-2 tabular-nums text-content-secondary">{ab.endDate}</td>
                        <td className="py-2 pr-2">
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
                        <td className="py-2 text-content-secondary">{ab.reason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'preferences' && (
          <div className="space-y-4">
            <div className="rounded-md border border-border p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-content">Mandatory constraints</h3>
                <button
                  type="button"
                  onClick={() => onEdit(employee)}
                  className="text-[11.5px] font-medium text-brand hover:underline"
                >
                  Edit rules
                </button>
              </div>
              <p className="mb-2 text-[11.5px] text-content-secondary">
                The scheduling engine must satisfy these requirements. Violations make a roster invalid or infeasible.
              </p>
              <KeyValueRow
                label="Daily working capacity"
                value={`${employee.dailyCapacityMinutes} minutes (${formatDuration(employee.dailyCapacityMinutes)})`}
              />
              <KeyValueRow label="Required weekly rest" value={`${employee.weeklyOffCount ?? 1} day/week`} />
              <KeyValueRow
                label="Eligible processes (skills)"
                value={(employee.skills || []).join(', ') || 'None'}
              />
              <KeyValueRow
                label="Works on public holidays"
                value={employee.worksOnPublicHolidays ? 'Yes' : 'No (Holiday off)'}
              />
            </div>

            <div className="rounded-md border border-border p-3">
              <h3 className="mb-1.5 text-[13px] font-semibold text-content">Scheduling preferences</h3>
              <p className="mb-2 text-[11.5px] text-content-secondary">
                Soft objectives satisfied where possible. Unmet preferences emit warnings without blocking publication.
              </p>
              <KeyValueRow
                label="Preferred weekly-off days"
                value={formatWeekdays(employee.preferredWeeklyOffDays) || 'No preference'}
              />
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div>
            {auditLoading ? (
              <p className="py-6 text-center text-[12px] text-content-secondary">Loading history…</p>
            ) : auditEvents.length === 0 ? (
              <p className="rounded border border-dashed border-border py-6 text-center text-[12px] text-content-secondary">
                No audit events recorded for this employee yet.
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
