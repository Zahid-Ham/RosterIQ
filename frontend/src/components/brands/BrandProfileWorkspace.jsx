import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  Calendar,
  ExternalLink,
  History,
  Info,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  Store,
  Users,
} from 'lucide-react';
import {
  getDistinctBrandResourceCounts,
  summarizeBrandOperatingRules,
} from '../../utils/brandManagementUtils.js';
import { formatWeekdays } from '../../utils/formatters.js';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Info },
  { id: 'processes', label: 'Processes', icon: Layers },
  { id: 'rules', label: 'Operating Rules', icon: Calendar },
  { id: 'allocations', label: 'Allocations', icon: Users },
  { id: 'history', label: 'History', icon: History },
];

function KV({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border/50 py-1.5 text-[12px] last:border-b-0">
      <span className="text-content-secondary">{label}</span>
      <span className="text-right font-medium text-content">{value}</span>
    </div>
  );
}

export function BrandProfileWorkspace({
  brand,
  activeTab,
  onTabChange,
  lookups,
  brandProcesses,
  allocations,
  auditEvents,
  auditLoading,
  onEditBrand,
  onArchiveBrand,
  onAddProcessToBrand,
  onEditBrandProcess,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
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

  if (!brand) {
    return (
      <section className="flex min-h-[320px] items-center justify-center rounded-lg border border-border bg-surface p-8 text-center text-[13px] text-content-secondary">
        Select a brand from the directory to configure processes, staffing rules, and allocations.
      </section>
    );
  }

  const { podsById, processesById, calendarsById, employeesById } = lookups;
  const pod = podsById[brand.podId];
  const defaultCal = calendarsById[brand.defaultCalendarId];
  const brandBps = brandProcesses.filter((bp) => bp.brandId === brand.id);
  const activeBrandBps = brandBps.filter((bp) => bp.active !== false);
  const bpIdSet = new Set(brandBps.map((bp) => bp.id));
  const brandAllocs = allocations.filter((a) => bpIdSet.has(a.brandProcessId));
  const { primaryCount, backupCount } = getDistinctBrandResourceCounts(brandAllocs);
  const ruleSummary = summarizeBrandOperatingRules(brand, brandBps, calendarsById);
  const brandRosterUrl = `/app/rosters?year=2026&month=12&view=brand&brandId=${encodeURIComponent(brand.id)}`;

  const renderBpTable = (rows) =>
    rows.length === 0 ? (
      <p className="py-5 text-center text-[12px] text-content-secondary">
        No processes configured for {brand.name}. Click &ldquo;Add process to brand&rdquo; to configure one.
      </p>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="border-b border-border text-[11px] text-content-secondary">
              <th className="py-2 pr-2 font-medium">Process</th>
              <th className="py-2 pr-2 font-medium">Code</th>
              <th className="py-2 pr-2 font-medium">Min. staffing</th>
              <th className="py-2 pr-2 font-medium">Effort (per unit)</th>
              <th className="py-2 pr-2 font-medium">Assignment mode</th>
              <th className="py-2 pr-2 font-medium">Calendar</th>
              <th className="py-2 pr-2 font-medium">Status</th>
              <th className="py-2 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((bp) => {
              const proc = processesById[bp.processId];
              const cal = calendarsById[bp.calendarOverrideId || brand.defaultCalendarId];
              const overrideCount =
                Object.keys(bp.weekdayStaffOverrides || {}).length +
                Object.keys(bp.dateStaffOverrides || {}).length;
              return (
                <tr key={bp.id} className="border-b border-border/50 last:border-b-0">
                  <td className="py-2 pr-2 font-medium text-content">{proc?.name || bp.processId}</td>
                  <td className="py-2 pr-2 font-mono text-[11px] text-content-secondary">
                    {proc?.code || '—'}
                  </td>
                  <td className="py-2 pr-2 tabular-nums text-content">
                    {bp.minimumStaff} {bp.minimumStaff === 1 ? 'unit' : 'units'}
                    {overrideCount > 0 && (
                      <span className="ml-1 text-[10.5px] text-content-muted">
                        ({overrideCount} ovr.)
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-2 tabular-nums text-content-secondary">{bp.effortMinutes} min</td>
                  <td className="py-2 pr-2 capitalize text-content-secondary">
                    {bp.assignmentMode === 'fixed' && bp.shiftStart && bp.shiftEnd
                      ? `Fixed (${bp.shiftStart}–${bp.shiftEnd})`
                      : bp.assignmentMode || 'flexible'}
                  </td>
                  <td className="py-2 pr-2 text-content-secondary">{cal?.name || 'Inherits brand'}</td>
                  <td className="py-2 pr-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                        bp.active !== false
                          ? 'bg-[#e8f5ee] text-[#16803d]'
                          : 'bg-surface-muted text-content-secondary'
                      }`}
                    >
                      {bp.active !== false ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => onEditBrandProcess(bp)}
                      aria-label={`Edit ${proc?.name || bp.processId} configuration`}
                      className="rounded p-1 text-content-secondary hover:bg-surface-muted hover:text-content"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );

  return (
    <section
      aria-label="Brand configuration workspace"
      className="flex flex-col rounded-lg border border-border bg-surface"
    >
      {/* Identity Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand"
            aria-hidden="true"
          >
            <Store className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-bold text-content">
              {brand.name} ({brand.brandCode})
            </h2>
            <p className="truncate text-[12px] text-content-secondary">
              {pod?.name || brand.podId || 'Unassigned pod'} | {activeBrandBps.length}{' '}
              {activeBrandBps.length === 1 ? 'process' : 'processes'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
              brand.active !== false
                ? 'bg-[#e8f5ee] text-[#16803d]'
                : 'bg-surface-muted text-content-secondary'
            }`}
          >
            {brand.active !== false ? 'Active' : 'Archived'}
          </span>
          <button
            type="button"
            onClick={() => onEditBrand(brand)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-[12px] font-medium text-content hover:bg-surface-muted"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit brand
          </button>
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Brand actions"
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
                <Link
                  to={brandRosterUrl}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-[12px] text-content hover:bg-surface-muted"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  View brand roster
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onTabChange('rules');
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-content hover:bg-surface-muted"
                >
                  <Calendar className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  Operating rules
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onTabChange('allocations');
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-content hover:bg-surface-muted"
                >
                  <Users className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  Manage allocations
                </button>
                {brand.active !== false && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onArchiveBrand(brand);
                    }}
                    className="flex w-full items-center gap-2 border-t border-border/60 px-3 py-1.5 text-left text-[12px] text-[#c93636] hover:bg-[#fdecec]"
                  >
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    Archive brand
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Brand configuration sections"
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
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-md border border-border p-3">
                <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-content">
                  <Info className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  Brand information
                </h3>
                <KV label="Brand code" value={brand.brandCode} />
                <KV label="Brand name" value={brand.name} />
                <KV label="Industry" value={brand.industry || '—'} />
                <KV label="Owning pod" value={pod?.name || brand.podId || '—'} />
                <KV label="Default calendar" value={defaultCal?.name || '—'} />
                <KV label="Status" value={brand.active !== false ? 'Active' : 'Archived'} />
              </div>

              <div className="rounded-md border border-border p-3">
                <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-content">
                  <Calendar className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  Operating rule (summary)
                </h3>
                <KV label="Calendar" value={ruleSummary.calendarLabel} />
                <KV label="Min. staffing" value={ruleSummary.staffingLabel} />
                <KV label="Assignment mode" value={ruleSummary.modeLabel} />
                <KV label="Default effort" value={ruleSummary.effortLabel} />
                <div className="mt-2 text-right">
                  <button
                    type="button"
                    onClick={() => onTabChange('rules')}
                    className="text-[11.5px] font-semibold text-brand hover:underline"
                  >
                    View full rules →
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-md border border-border p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold text-content">
                  <Layers className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  Processes for {brand.name} ({brandBps.length})
                </h3>
                <button
                  type="button"
                  onClick={() => onAddProcessToBrand(brand)}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 text-[12px] font-medium text-content hover:bg-surface-muted"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add process to brand
                </button>
              </div>
              {renderBpTable(brandBps)}
            </div>
          </div>
        )}

        {activeTab === 'processes' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] text-content-secondary">
                All configured brand-process relationships for {brand.name}.
              </p>
              <button
                type="button"
                onClick={() => onAddProcessToBrand(brand)}
                className="inline-flex h-8 items-center gap-1 rounded-md bg-brand px-3 text-[12px] font-semibold text-white hover:bg-brand-hover"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add process to brand
              </button>
            </div>
            <div className="rounded-md border border-border px-3">{renderBpTable(brandBps)}</div>
          </div>
        )}

        {activeTab === 'rules' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] text-content-secondary">
                Precedence: Date override &gt; Holiday policy &gt; Weekday rule.
              </p>
              <Link to="/app/rules" className="text-[12px] font-medium text-brand hover:underline">
                Manage Calendars →
              </Link>
            </div>
            {brandBps.length === 0 ? (
              <p className="rounded border border-dashed border-border py-6 text-center text-[12px] text-content-secondary">
                Configure a process to inspect its operating calendar rules.
              </p>
            ) : (
              <div className="space-y-2.5">
                {brandBps.map((bp) => {
                  const proc = processesById[bp.processId];
                  const cal = calendarsById[bp.calendarOverrideId || brand.defaultCalendarId];
                  return (
                    <div key={bp.id} className="rounded-md border border-border p-3 text-[12px]">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="font-semibold text-content">
                          {proc?.name || bp.processId} ({proc?.code || '—'})
                        </span>
                        <button
                          type="button"
                          onClick={() => onEditBrandProcess(bp)}
                          className="text-[11.5px] font-medium text-brand hover:underline"
                        >
                          Edit rule
                        </button>
                      </div>
                      <KV label="Assigned calendar" value={cal?.name || 'Not configured'} />
                      <KV
                        label="Operating weekdays"
                        value={cal?.workingWeekdays ? formatWeekdays(cal.workingWeekdays) : 'All days'}
                      />
                      <KV
                        label="Public holiday policy"
                        value={cal?.operatesOnPublicHolidays ? 'Operates on holidays' : 'Closed on public holidays'}
                      />
                      <KV label="Default minimum staffing" value={`${bp.minimumStaff} unit(s)`} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'allocations' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <div className="flex gap-3 text-content-secondary">
                <span>
                  Distinct primary: <strong className="text-content">{primaryCount}</strong>
                </span>
                <span>
                  Distinct backup: <strong className="text-content">{backupCount}</strong>
                </span>
              </div>
              <Link to="/app/allocations" className="font-medium text-brand hover:underline">
                Open Allocations Management →
              </Link>
            </div>
            {brandAllocs.length === 0 ? (
              <p className="rounded border border-dashed border-border py-6 text-center text-[12px] text-content-secondary">
                No employee allocations configured for {brand.name}.
              </p>
            ) : (
              <div className="overflow-x-auto rounded border border-border px-3">
                <table className="w-full text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-border text-[11px] text-content-secondary">
                      <th className="py-2 pr-2 font-medium">Employee</th>
                      <th className="py-2 pr-2 font-medium">Process</th>
                      <th className="py-2 pr-2 font-medium">Role</th>
                      <th className="py-2 font-medium">Effective period</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brandAllocs.map((a) => {
                      const emp = employeesById[a.employeeId];
                      const bp = brandBps.find((x) => x.id === a.brandProcessId);
                      const proc = bp ? processesById[bp.processId] : null;
                      return (
                        <tr key={a.id} className="border-b border-border/50 last:border-b-0">
                          <td className="py-2 pr-2 font-medium text-content">
                            {emp ? (
                              <Link
                                to={`/app/employees?employeeId=${encodeURIComponent(emp.id)}`}
                                className="hover:text-brand hover:underline"
                              >
                                {emp.fullName} ({emp.employeeCode})
                              </Link>
                            ) : (
                              a.employeeId
                            )}
                          </td>
                          <td className="py-2 pr-2 text-content-secondary">{proc?.name || bp?.processId || '—'}</td>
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
                          <td className="py-2 text-[11.5px] text-content-secondary">
                            {a.effectiveFrom || '—'} – {a.effectiveTo || 'Ongoing'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div>
            {auditLoading ? (
              <p className="py-6 text-center text-[12px] text-content-secondary">Loading history…</p>
            ) : auditEvents.length === 0 ? (
              <p className="rounded border border-dashed border-border py-6 text-center text-[12px] text-content-secondary">
                No audit events recorded for this brand yet.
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
