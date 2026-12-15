import { Info } from 'lucide-react';
import { STATUS_META } from '../../../utils/rosterUtils.js';
import { HEATMAP_META, formatCoveragePct } from '../../../utils/coverageUtils.js';

const LEGEND_ORDER = ['W', 'O', 'L', 'C', 'H', 'U'];
const HEATMAP_ORDER = ['covered', 'understaffed', 'uncovered', 'closed', 'unknown'];

function pctClass(pct) {
  if (pct == null) return 'text-content-muted';
  if (pct >= 100) return 'text-[#16803d]';
  if (pct >= 85) return 'text-[#b7791f]';
  return 'text-[#c93636]';
}

export function PodCoveragePanel({ podName, bpRows = [], monthRangeLabel, onSelectCell }) {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Coverage Table + Heatmap */}
      <section
        aria-label={`${podName} daily staffing coverage`}
        className="flex flex-col rounded-lg border border-border bg-surface p-4 shadow-xs xl:col-span-9"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h2 className="text-[14.5px] font-semibold text-content">
              {podName}: Daily staffing coverage by brand &amp; process
            </h2>
            <span
              title="Counts distinct eligible employees covering each brand-process day, including cross-pod backups."
              className="inline-flex cursor-help text-content-muted"
              aria-label="Pod coverage formula"
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-content-secondary">
            {HEATMAP_ORDER.map((k) => {
              const m = HEATMAP_META[k];
              return (
                <span key={k} className="inline-flex items-center gap-1">
                  <span
                    className="inline-block h-3 w-3 rounded-[2px] border"
                    style={{ backgroundColor: m.bg, borderColor: m.border }}
                    aria-hidden="true"
                  />
                  <span>{m.label}</span>
                </span>
              );
            })}
          </div>
        </div>

        {bpRows.length === 0 ? (
          <div className="rounded border border-dashed border-border bg-surface-muted/40 px-4 py-8 text-center text-sm text-content-secondary">
            No active brand-process staffing configurations owned by {podName}.
          </div>
        ) : (
          <div className="max-h-[300px] overflow-auto">
            <table className="w-max min-w-full border-collapse text-left text-[12px]">
              <thead className="sticky top-0 z-10 border-b border-border bg-surface-muted/95 text-[11.5px] font-medium text-content-secondary">
                <tr>
                  <th className="px-2.5 py-2">Brand</th>
                  <th className="px-2.5 py-2">Process</th>
                  <th className="px-2.5 py-2 text-right">Required (Total)</th>
                  <th className="px-2.5 py-2 text-right">Assigned (Total)</th>
                  <th className="px-2.5 py-2 text-right">Coverage</th>
                  <th className="px-2.5 py-2">Daily coverage ({monthRangeLabel})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {bpRows.map((row) => (
                  <tr key={row.bpId} className="hover:bg-surface-muted/40">
                    <td className="whitespace-nowrap px-2.5 py-2 font-semibold text-content">
                      <span title={row.brandName}>{row.brandCode}</span>
                      {row.externalSupportDays > 0 && (
                        <span
                          title={`Covered partly by cross-pod backup on ${row.externalSupportDays} day(s)`}
                          className="ml-1.5 rounded bg-[#e4edfc] px-1 py-0.5 text-[9.5px] font-medium text-[#244b91]"
                        >
                          EXT
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2 text-content-secondary">
                      <span title={row.processName}>{row.processCode}</span>
                    </td>
                    <td className="px-2.5 py-2 text-right font-medium text-content">
                      {row.requiredTotal}
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold text-content">
                      {row.assignedTotal}
                    </td>
                    <td className={`px-2.5 py-2 text-right font-semibold ${pctClass(row.coveragePct)}`}>
                      {formatCoveragePct(row.coveragePct)}
                    </td>
                    <td className="px-2.5 py-2">
                      <div className="flex items-center gap-[3px]">
                        {row.cells.map((cell) => {
                          const hm = HEATMAP_META[cell.status] || HEATMAP_META.unknown;
                          const label = `${row.brandCode}, ${row.processName}, ${cell.date}, required ${cell.required}, assigned ${cell.actual}, ${
                            cell.coveragePct == null ? hm.label : `${cell.coveragePct}% coverage`
                          }${cell.shortfall > 0 ? `, shortfall ${cell.shortfall}` : ''}`;
                          return (
                            <button
                              key={cell.date}
                              type="button"
                              onClick={() => onSelectCell(row, cell)}
                              title={label}
                              aria-label={label}
                              className="h-[14px] w-[14px] shrink-0 rounded-[2px] border transition-transform hover:scale-125 focus-visible:z-10"
                              style={{
                                backgroundColor: hm.bg,
                                borderColor: hm.border,
                              }}
                            />
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Compact Legend Panel */}
      <aside
        aria-label="Schedule status legend"
        className="rounded-lg border border-border bg-surface p-4 shadow-xs xl:col-span-3"
      >
        <h2 className="mb-3 text-[13.5px] font-semibold text-content">Legend</h2>
        <ul className="space-y-2 text-xs">
          {LEGEND_ORDER.map((code) => {
            const meta = STATUS_META[code];
            return (
              <li key={code} className="flex items-center gap-2.5 text-content-secondary">
                <span
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-bold"
                  style={{ backgroundColor: meta.bg, color: meta.text }}
                >
                  {meta.code}
                </span>
                <span>{meta.label}</span>
              </li>
            );
          })}
        </ul>
      </aside>
    </div>
  );
}
