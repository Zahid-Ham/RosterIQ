import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  ExternalLink,
  History,
  Info,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  Users,
} from 'lucide-react';
import { AllocationTable } from '../allocations/AllocationTable.jsx';
import { getInitials } from '../../utils/employeeManagementUtils.js';
import { computePodWorkspaceData } from '../../utils/podManagementUtils.js';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Info },
  { id: 'members', label: 'Members', icon: Users },
  { id: 'allocations', label: 'Allocations', icon: Calendar },
  { id: 'cross-pod', label: 'Cross-Pod Support', icon: ArrowLeftRight },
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

export function PodProfileWorkspace({
  pod,
  activeTab,
  onTabChange,
  employees,
  brands,
  brandProcesses,
  allocations,
  lookups,
  auditEvents,
  auditLoading,
  onEditPod,
  onAddAllocation,
  onArchiveAllocation,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scope, setScope] = useState('all');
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

  if (!pod) {
    return (
      <section className="flex min-h-[320px] items-center justify-center rounded-lg border border-border bg-surface p-8 text-center text-[13px] text-content-secondary">
        Select a pod from the directory to manage its team members, brands, and allocations.
      </section>
    );
  }

  const wsData = computePodWorkspaceData(pod, { employees, brands, brandProcesses, allocations });
  const lead = pod.leadEmployeeId ? lookups.employeesById[pod.leadEmployeeId] : null;
  const podRosterUrl = `/app/rosters?year=2026&month=12&view=pod&podId=${encodeURIComponent(pod.id)}`;

  const scopedAllocations =
    scope === 'inbound'
      ? wsData.inbound
      : scope === 'outbound'
      ? wsData.outbound
      : scope === 'internal'
      ? wsData.internal
      : wsData.allRelated;

  return (
    <section
      aria-label="Pod configuration workspace"
      className="flex flex-col rounded-lg border border-border bg-surface"
    >
      {/* Identity Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[14px] font-bold text-brand"
            aria-hidden="true"
          >
            {getInitials(pod.name)}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-bold text-content">
              {pod.name} ({pod.id})
            </h2>
            <p className="truncate text-[12px] text-content-secondary">
              Pod Lead: {lead ? `${lead.fullName} (${lead.employeeCode})` : 'Unassigned'} |{' '}
              {wsData.activeMemberCount} employees | {wsData.ownedBrands.length} brands
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
              pod.active !== false
                ? 'bg-[#e8f5ee] text-[#16803d]'
                : 'bg-surface-muted text-content-secondary'
            }`}
          >
            {pod.active !== false ? 'Active' : 'Inactive'}
          </span>
          <button
            type="button"
            onClick={() => onEditPod(pod)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-[12px] font-medium text-content hover:bg-surface-muted"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit pod
          </button>
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Pod actions"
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
                  to={podRosterUrl}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-[12px] text-content hover:bg-surface-muted"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  View pod roster
                </Link>
                <Link
                  to="/app/allocations"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-[12px] text-content hover:bg-surface-muted"
                >
                  <Layers className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  All resource allocations
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Pod workspace sections"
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
                  Pod summary
                </h3>
                <KV label="Pod code" value={pod.id} />
                <KV label="Pod name" value={pod.name} />
                <KV
                  label="Pod lead"
                  value={lead ? `${lead.fullName} (${lead.employeeCode})` : 'Unassigned'}
                />
                <KV label="Total employees" value={wsData.members.length} />
                <KV label="Active employees" value={wsData.activeMemberCount} />
                <KV label="Owned brands" value={wsData.ownedBrands.length} />
                {pod.description && <KV label="Description" value={pod.description} />}
              </div>

              <div className="rounded-md border border-border p-3">
                <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-content">
                  <Layers className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  Allocation summary
                </h3>
                <KV label="Primary allocations" value={wsData.primaryCount} />
                <KV label="Backup allocations" value={wsData.backupCount} />
                <KV label="Cross-pod (outbound)" value={wsData.outboundCount} />
                <KV label="Cross-pod (inbound)" value={wsData.inboundCount} />
                <KV label="Distinct processes" value={wsData.distinctProcessCount} />
                <div
                  className={`mt-2.5 flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11.5px] ${
                    wsData.missingPrimaryCount === 0
                      ? 'border-[#b9dfd0] bg-[#eef7f3] text-brand'
                      : 'border-[#f3deb3] bg-[#fef6e7] text-[#92610f]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {wsData.missingPrimaryCount === 0
                      ? 'All active brand-process configurations have at least one effective primary allocation.'
                      : `${wsData.missingPrimaryCount} brand-process configuration(s) have no effective primary allocation.`}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-md border border-border p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold text-content">
                  <Layers className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  Resource allocations ({pod.name})
                </h3>
                <button
                  type="button"
                  onClick={onAddAllocation}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 text-[12px] font-medium text-content hover:bg-surface-muted"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add allocation
                </button>
              </div>
              <AllocationTable
                rows={wsData.allRelated.slice(0, 8)}
                lookups={lookups}
                onArchive={onArchiveAllocation}
                emptyMessage="No allocations configured for this pod yet."
              />
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <div className="overflow-x-auto rounded border border-border px-3">
            <table className="w-full text-left text-[12px]">
              <thead>
                <tr className="border-b border-border text-[11px] text-content-secondary">
                  <th className="py-2 pr-2 font-medium">Employee</th>
                  <th className="py-2 pr-2 font-medium">Code</th>
                  <th className="py-2 pr-2 font-medium">Designation</th>
                  <th className="py-2 pr-2 font-medium">Skills</th>
                  <th className="py-2 pr-2 text-right font-medium">Capacity</th>
                  <th className="py-2 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {wsData.members.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-content-secondary">
                      No employees assigned to this pod.
                    </td>
                  </tr>
                ) : (
                  wsData.members.map((emp) => (
                    <tr key={emp.id} className="border-b border-border/50 last:border-b-0">
                      <td className="py-2 pr-2 font-medium text-content">
                        <Link
                          to={`/app/employees?employeeId=${encodeURIComponent(emp.id)}`}
                          className="hover:text-brand hover:underline"
                        >
                          {emp.fullName}
                        </Link>
                      </td>
                      <td className="py-2 pr-2 font-mono text-[11px] text-content-secondary">
                        {emp.employeeCode}
                      </td>
                      <td className="py-2 pr-2 text-content-secondary">{emp.designation || '—'}</td>
                      <td className="py-2 pr-2 text-content-secondary">{(emp.skills || []).join(', ') || '—'}</td>
                      <td className="py-2 pr-2 text-right tabular-nums text-content-secondary">
                        {emp.dailyCapacityMinutes} min/day
                      </td>
                      <td className="py-2 text-right">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                            emp.active !== false
                              ? 'bg-[#e8f5ee] text-[#16803d]'
                              : 'bg-surface-muted text-content-secondary'
                          }`}
                        >
                          {emp.active !== false ? 'Active' : 'Archived'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'allocations' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: `All related (${wsData.allRelated.length})` },
                  { id: 'internal', label: `Internal (${wsData.internal.length})` },
                  { id: 'inbound', label: `Inbound (${wsData.inbound.length})` },
                  { id: 'outbound', label: `Outbound (${wsData.outbound.length})` },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setScope(s.id)}
                    className={`rounded-md border px-2.5 py-1 text-[11.5px] font-medium ${
                      scope === s.id
                        ? 'border-brand bg-brand-soft text-brand'
                        : 'border-border bg-surface text-content-secondary hover:bg-surface-muted'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <Link to="/app/allocations" className="text-[12px] font-medium text-brand hover:underline">
                Open workspace-wide Allocations →
              </Link>
            </div>
            <div className="rounded border border-border px-3">
              <AllocationTable
                rows={scopedAllocations}
                lookups={lookups}
                onArchive={onArchiveAllocation}
              />
            </div>
          </div>
        )}

        {activeTab === 'cross-pod' && (
          <div className="space-y-4">
            <div>
              <h3 className="mb-2 text-[13px] font-semibold text-content">
                Inbound support ({wsData.inbound.length}) — External employees supporting {pod.name} brands
              </h3>
              <div className="rounded border border-border px-3">
                <AllocationTable
                  rows={wsData.inbound}
                  lookups={lookups}
                  emptyMessage="No external employees currently support this pod's brands."
                />
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-[13px] font-semibold text-content">
                Outbound support ({wsData.outbound.length}) — {pod.name} members supporting external brands
              </h3>
              <div className="rounded border border-border px-3">
                <AllocationTable
                  rows={wsData.outbound}
                  lookups={lookups}
                  emptyMessage="No members of this pod currently support external brands."
                />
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
                No audit events recorded for this pod yet.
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
