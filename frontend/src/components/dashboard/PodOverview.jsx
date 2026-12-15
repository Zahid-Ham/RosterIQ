import { Link } from 'react-router-dom';

function barColor(pct) {
  if (pct == null) return 'bg-border-strong';
  if (pct >= 100) return 'bg-[#219653]';
  if (pct >= 85) return 'bg-[#b7791f]';
  return 'bg-[#c93636]';
}

function pctTextColor(pct) {
  if (pct == null) return 'text-content-muted';
  if (pct >= 100) return 'text-[#16803d]';
  if (pct >= 85) return 'text-[#b7791f]';
  return 'text-[#c93636]';
}

export function PodOverview({ pods = [] }) {
  return (
    <section
      aria-label="Pod overview"
      className="flex flex-col rounded-lg border border-border bg-surface p-5 shadow-xs"
    >
      <h2 className="mb-4 text-[16px] font-semibold text-content">Pod overview</h2>

      {pods.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded border border-dashed border-border bg-surface-muted/40 px-4 py-8 text-center text-sm text-content-secondary">
          No active pods configured.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-border text-xs font-medium text-content-secondary">
                <th className="pb-2.5 pr-3">Pod</th>
                <th className="pb-2.5 pr-3">Employees</th>
                <th className="pb-2.5">Coverage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {pods.map((pod) => {
                const pct = pod.coveragePercentage;
                const widthPct = pct == null ? 0 : Math.max(4, Math.min(100, pct));
                const formatted =
                  pct == null ? '—' : `${Number(pct).toFixed(Number(pct) % 1 === 0 ? 0 : 1)}%`;
                return (
                  <tr key={pod.id} className="transition-colors hover:bg-surface-muted/50">
                    <td className="py-3.5 pr-3 font-semibold text-content">
                      <Link to="/app/pods" className="hover:text-brand hover:underline">
                        {pod.name}
                      </Link>
                    </td>
                    <td className="py-3.5 pr-3 text-content">{pod.employeeCount}</td>
                    <td className="py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-3.5 flex-1 overflow-hidden rounded bg-[#eef1f4]">
                          <div
                            className={`h-full rounded transition-all ${barColor(pct)}`}
                            style={{ width: `${widthPct}%` }}
                            aria-hidden="true"
                          />
                        </div>
                        <span
                          className={`w-12 shrink-0 text-right text-xs font-semibold ${pctTextColor(pct)}`}
                        >
                          {formatted}
                        </span>
                      </div>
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
