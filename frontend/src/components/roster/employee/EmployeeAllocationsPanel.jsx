import { Link } from 'react-router-dom';
import { formatDuration } from '../../../utils/employeeRosterUtils.js';

export function EmployeeAllocationsPanel({
  allocations = [],
  onNavigateBrand,
  onNavigateProcess,
}) {
  return (
    <section
      aria-label="Brand and process allocations"
      className="rounded-lg border border-border bg-surface p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[14.5px] font-semibold text-content">
          Brand &amp; process allocations ({allocations.length})
        </h2>
        <Link to="/app/allocations" className="text-[11.5px] font-medium text-brand hover:underline">
          Manage allocations →
        </Link>
      </div>

      {allocations.length === 0 ? (
        <p className="rounded border border-dashed border-border px-4 py-6 text-center text-xs text-content-secondary">
          No active allocations effective for this month.
        </p>
      ) : (
        <div className="max-h-[260px] overflow-auto">
          <table className="w-full border-collapse text-left text-[12px]">
            <thead className="sticky top-0 z-10 border-b border-border bg-surface-muted/95 text-[11px] font-medium text-content-secondary">
              <tr>
                <th className="px-2 py-2">Brand</th>
                <th className="px-2 py-2">Process</th>
                <th className="px-2 py-2">Role</th>
                <th className="px-2 py-2">Mode</th>
                <th className="px-2 py-2 text-right">Effort</th>
                <th className="px-2 py-2 text-right">Days covered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {allocations.map((alc) => (
                <tr key={alc.id} className="hover:bg-surface-muted/40">
                  <td className="whitespace-nowrap px-2 py-2">
                    <button
                      type="button"
                      onClick={() => onNavigateBrand && onNavigateBrand(alc.brandId)}
                      className="font-medium text-brand hover:underline"
                    >
                      {alc.brandCode} – {alc.brandName}
                    </button>
                    {alc.isCrossPod && (
                      <span className="ml-1.5 rounded bg-[#e4edfc] px-1 py-0.5 text-[9.5px] font-medium text-[#244b91]">
                        EXT
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2">
                    <button
                      type="button"
                      onClick={() => onNavigateProcess && onNavigateProcess(alc.processId)}
                      className="text-brand hover:underline"
                    >
                      {alc.processCode}
                    </button>
                  </td>
                  <td className="px-2 py-2">
                    <span
                      className={`inline-flex rounded px-1.5 py-0.5 text-[10.5px] font-medium capitalize ${
                        alc.allocationType === 'primary'
                          ? 'bg-[#e7f6ec] text-[#16803d]'
                          : 'bg-[#e4edfc] text-[#244b91]'
                      }`}
                    >
                      {alc.allocationType}
                    </span>
                  </td>
                  <td className="px-2 py-2 capitalize text-content-secondary">
                    {alc.assignmentMode}
                  </td>
                  <td className="px-2 py-2 text-right text-content-secondary">
                    {formatDuration(alc.effortMinutes)}
                  </td>
                  <td className="px-2 py-2 text-right font-semibold text-content">
                    {alc.daysCoveredInMonth}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
