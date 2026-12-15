import { Link } from 'react-router-dom';
import { Archive } from 'lucide-react';
import { getAllocationStatus, getInitials } from '../../utils/employeeManagementUtils.js';
import { isCrossPodAllocation } from '../../utils/podManagementUtils.js';

export function AllocationTable({
  rows,
  lookups,
  referenceDate = '2026-12-01',
  onArchive,
  emptyMessage = 'No allocations match the current filters.',
}) {
  const { employeesById, brandsById, processesById, brandProcessesById } = lookups;

  if (!rows.length) {
    return (
      <p className="rounded border border-dashed border-border py-6 text-center text-[12px] text-content-secondary">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[12px]">
        <thead>
          <tr className="border-b border-border text-[11px] text-content-secondary">
            <th className="py-2 pr-2 font-medium">Employee</th>
            <th className="py-2 pr-2 font-medium">Brand</th>
            <th className="py-2 pr-2 font-medium">Process</th>
            <th className="py-2 pr-2 font-medium">Role</th>
            <th className="py-2 pr-2 font-medium">Mode</th>
            <th className="py-2 pr-2 font-medium">Effort</th>
            <th className="py-2 pr-2 font-medium">Effective period</th>
            <th className="py-2 pr-2 font-medium">Status</th>
            {onArchive && <th className="py-2 text-right font-medium">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => {
            const emp = employeesById[a.employeeId];
            const bp = brandProcessesById[a.brandProcessId];
            const brand = bp ? brandsById[bp.brandId] : null;
            const proc = bp ? processesById[bp.processId] : null;
            const status = getAllocationStatus(a, referenceDate);
            const crossPod = isCrossPodAllocation(a, employeesById, brandProcessesById, brandsById);

            return (
              <tr key={a.id} className="border-b border-border/50 last:border-b-0">
                <td className="py-2 pr-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[10px] font-semibold text-brand"
                      aria-hidden="true"
                    >
                      {getInitials(emp?.fullName || a.employeeId)}
                    </span>
                    <div className="min-w-0">
                      <Link
                        to={`/app/employees?employeeId=${encodeURIComponent(a.employeeId)}`}
                        className="truncate font-medium text-content hover:text-brand hover:underline"
                      >
                        {emp?.fullName || a.employeeId}
                      </Link>
                      <div className="text-[10.5px] text-content-muted">
                        {emp?.employeeCode || ''}
                        {crossPod && (
                          <span className="ml-1 rounded bg-[#fef6e7] px-1 py-0.5 text-[9.5px] font-semibold text-[#92610f]">
                            EXT
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="whitespace-nowrap py-2 pr-2 text-content">
                  {brand ? (
                    <Link
                      to={`/app/brands?brandId=${encodeURIComponent(brand.id)}`}
                      className="hover:text-brand hover:underline"
                    >
                      {brand.name}
                    </Link>
                  ) : (
                    bp?.brandId || '—'
                  )}
                </td>
                <td className="whitespace-nowrap py-2 pr-2 text-content-secondary">
                  {proc ? `${proc.name} (${proc.code})` : bp?.processId || '—'}
                </td>
                <td className="whitespace-nowrap py-2 pr-2">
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
                <td className="whitespace-nowrap py-2 pr-2 capitalize text-content-secondary">
                  {bp?.assignmentMode || 'flexible'}
                </td>
                <td className="whitespace-nowrap py-2 pr-2 tabular-nums text-content-secondary">
                  {bp?.effortMinutes ? `${bp.effortMinutes} min/day` : '—'}
                </td>
                <td className="whitespace-nowrap py-2 pr-2 text-[11.5px] text-content-secondary">
                  {a.effectiveFrom || '—'} – {a.effectiveTo || 'Ongoing'}
                </td>
                <td className="whitespace-nowrap py-2 pr-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold capitalize ${
                      status === 'effective'
                        ? 'bg-[#e8f5ee] text-[#16803d]'
                        : status === 'upcoming'
                        ? 'bg-[#fef6e7] text-[#92610f]'
                        : 'bg-surface-muted text-content-secondary'
                    }`}
                  >
                    {status}
                  </span>
                </td>
                {onArchive && (
                  <td className="py-2 text-right">
                    {a.active !== false && (
                      <button
                        type="button"
                        onClick={() => onArchive(a)}
                        aria-label={`Archive allocation ${a.id}`}
                        className="rounded p-1 text-content-secondary hover:bg-[#fdecec] hover:text-[#c93636]"
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
