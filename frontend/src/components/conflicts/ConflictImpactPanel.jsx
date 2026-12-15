import { AlertTriangle, Layers, Network, Users } from 'lucide-react';

export function ConflictImpactPanel({ conflict, rosterMetrics, preview, lookups }) {
  if (!conflict) return null;

  const { brandsById, processesById, brandProcessesById, employeesById } = lookups;

  const brandLabels = (conflict.brandIds || []).map((id) => {
    const b = brandsById[id];
    return b ? `${b.brandCode} – ${b.name}` : id;
  });
  const processLabels = Array.from(
    new Set(
      (conflict.brandProcessIds || [])
        .map((bpId) => {
          const bp = brandProcessesById[bpId];
          const p = bp ? processesById[bp.processId] : null;
          return p ? `${p.name} (${p.code})` : null;
        })
        .filter(Boolean)
    )
  );
  const empLabels = (conflict.employeeIds || []).map((id) => {
    const e = employeesById[id];
    return e ? `${e.fullName} (${e.employeeCode})` : id;
  });

  const beforeCov = preview ? preview.beforeCoveragePercentage : rosterMetrics?.coveragePercentage;
  const afterCov = preview ? preview.afterCoveragePercentage : null;
  const covDelta =
    beforeCov !== null && beforeCov !== undefined && afterCov !== null && afterCov !== undefined
      ? Number((afterCov - beforeCov).toFixed(2))
      : null;

  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-[13.5px] font-semibold text-content">Impact analysis</h3>
        <span
          className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
            preview
              ? 'bg-brand-soft text-brand'
              : 'bg-surface-muted text-content-secondary'
          }`}
        >
          {preview ? 'Previewed impact' : 'Current impact'}
        </span>
      </div>

      <div className="space-y-2 text-[12.5px]">
        <div className="grid grid-cols-[130px_1fr] items-center gap-2">
          <div className="flex items-center gap-1.5 text-content-secondary">
            <AlertTriangle className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
            <span>Coverage impact</span>
          </div>
          <div className="font-medium tabular-nums text-content">
            {preview ? (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span>{beforeCov !== null && beforeCov !== undefined ? `${Number(beforeCov).toFixed(1)}%` : '—'}</span>
                <span aria-hidden="true">→</span>
                <span>{afterCov !== null && afterCov !== undefined ? `${Number(afterCov).toFixed(1)}%` : '—'}</span>
                {covDelta !== null && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                      covDelta > 0
                        ? 'bg-[#e8f5ee] text-[#16803d]'
                        : covDelta < 0
                        ? 'bg-[#fdecec] text-[#b42318]'
                        : 'bg-surface-muted text-content-secondary'
                    }`}
                  >
                    {covDelta > 0 ? `+${covDelta}%` : `${covDelta}%`}
                  </span>
                )}
              </span>
            ) : (
              <span>
                {beforeCov !== null && beforeCov !== undefined ? `${Number(beforeCov).toFixed(1)}%` : '—'}
                {conflict.shortfall > 0 ? ` (${conflict.shortfall} unit shortfall)` : ''}
              </span>
            )}
          </div>
        </div>

        {preview && (
          <div className="grid grid-cols-[130px_1fr] items-center gap-2">
            <div className="text-content-secondary">Blocking conflicts</div>
            <div className="tabular-nums text-content">
              {preview.beforeBlockingConflicts} → <strong>{preview.afterBlockingConflicts}</strong>
              {preview.resolvedConflicts?.length > 0 && (
                <span className="ml-2 text-[11px] font-medium text-[#16803d]">
                  ({preview.resolvedConflicts.length} resolved)
                </span>
              )}
              {preview.newConflicts?.length > 0 && (
                <span className="ml-2 text-[11px] font-medium text-[#c93636]">
                  ({preview.newConflicts.length} new)
                </span>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-[130px_1fr] items-start gap-2">
          <div className="flex items-center gap-1.5 text-content-secondary">
            <Layers className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
            <span>Affected brands</span>
          </div>
          <div className="text-content">{brandLabels.length ? brandLabels.join(', ') : 'None specified'}</div>
        </div>

        <div className="grid grid-cols-[130px_1fr] items-start gap-2">
          <div className="flex items-center gap-1.5 text-content-secondary">
            <Network className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
            <span>Affected processes</span>
          </div>
          <div className="text-content">{processLabels.length ? processLabels.join(', ') : 'None specified'}</div>
        </div>

        <div className="grid grid-cols-[130px_1fr] items-start gap-2">
          <div className="flex items-center gap-1.5 text-content-secondary">
            <Users className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
            <span>Related employees</span>
          </div>
          <div className="text-content">
            {empLabels.length ? empLabels.join(', ') : 'No employee currently assigned'}
          </div>
        </div>
      </div>
    </section>
  );
}
