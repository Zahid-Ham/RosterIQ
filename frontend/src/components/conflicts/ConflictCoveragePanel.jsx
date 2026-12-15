import { formatShortDate } from '../../utils/conflictUtils.js';

export function ConflictCoveragePanel({ conflict, coverage, days, lookups }) {
  if (!conflict) return null;

  const { brandsById, processesById, employeesById } = lookups;
  const bpIds = new Set(conflict.brandProcessIds || []);
  const relevantCoverage = (coverage || []).filter(
    (c) => (!conflict.date || c.date === conflict.date) && (bpIds.size === 0 ? false : bpIds.has(c.brandProcessId))
  );

  // For employee-only conflicts (e.g. weekly rest / preference warning), show employee schedule snapshot
  if (relevantCoverage.length === 0 && conflict.employeeIds?.length > 0) {
    const empDays = (days || []).filter(
      (d) => conflict.employeeIds.includes(d.employeeId) && (!conflict.date || d.date === conflict.date)
    );
    return (
      <section className="rounded-lg border border-border bg-surface p-4">
        <h3 className="mb-2 text-[13.5px] font-semibold text-content">
          Employee schedule context {conflict.date ? `(${formatShortDate(conflict.date)})` : ''}
        </h3>
        {empDays.length === 0 ? (
          <p className="text-[12px] text-content-secondary">No specific day record matched this conflict.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead>
                <tr className="border-b border-border text-content-secondary">
                  <th className="py-1.5 pr-3 font-medium">Employee</th>
                  <th className="py-1.5 pr-3 font-medium">Date</th>
                  <th className="py-1.5 pr-3 font-medium">Status</th>
                  <th className="py-1.5 pr-3 text-right font-medium">Assigned</th>
                  <th className="py-1.5 text-right font-medium">Capacity</th>
                </tr>
              </thead>
              <tbody>
                {empDays.map((d) => {
                  const e = employeesById[d.employeeId];
                  return (
                    <tr key={d.id} className="border-b border-border/50 last:border-b-0">
                      <td className="py-2 pr-3 font-medium text-content">
                        {e ? `${e.fullName} (${e.employeeCode})` : d.employeeId}
                      </td>
                      <td className="py-2 pr-3 text-content-secondary">{formatShortDate(d.date)}</td>
                      <td className="py-2 pr-3 font-semibold text-content">{d.status}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{d.totalAssignedMinutes}m</td>
                      <td className="py-2 text-right tabular-nums">{d.dailyCapacityMinutes}m</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <h3 className="mb-2 text-[13.5px] font-semibold text-content">
        Current coverage {conflict.date ? `(${formatShortDate(conflict.date)})` : ''}
      </h3>
      {relevantCoverage.length === 0 ? (
        <p className="text-[12px] text-content-secondary">No brand-process coverage records apply directly to this finding.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px]">
            <thead>
              <tr className="border-b border-border text-content-secondary">
                <th className="py-1.5 pr-3 font-medium">Brand · Process</th>
                <th className="py-1.5 pr-3 text-right font-medium">Required</th>
                <th className="py-1.5 pr-3 text-right font-medium">Assigned</th>
                <th className="py-1.5 pr-3 text-right font-medium">Fulfilled</th>
                <th className="py-1.5 text-right font-medium">Coverage</th>
              </tr>
            </thead>
            <tbody>
              {relevantCoverage.map((row) => {
                const brand = brandsById[row.brandId];
                const proc = processesById[row.processId];
                const req = Number(row.requiredStaff || 0);
                const actual = Number(row.actualStaff || 0);
                const fulfilled = Math.min(actual, req);
                const pct = req > 0 ? Math.round((fulfilled / req) * 100) : null;
                const badgeCls =
                  pct === null
                    ? 'bg-surface-muted text-content-secondary'
                    : pct === 100
                    ? 'bg-[#e8f5ee] text-[#16803d]'
                    : pct === 0
                    ? 'bg-[#fdecec] text-[#b42318]'
                    : 'bg-[#fef6e7] text-[#92610f]';
                return (
                  <tr key={row.id} className="border-b border-border/50 last:border-b-0">
                    <td className="py-2 pr-3 font-medium text-content">
                      {brand?.brandCode || row.brandId} · {proc?.code || row.processId}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{req}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{actual}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{fulfilled}</td>
                    <td className="py-2 text-right">
                      <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${badgeCls}`}>
                        {pct === null ? 'Closed' : `${pct}%`}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
