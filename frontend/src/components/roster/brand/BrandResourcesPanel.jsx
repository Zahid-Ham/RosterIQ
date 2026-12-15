import { STATUS_META } from '../../../utils/rosterUtils.js';

const ROLE_STYLES = {
  Primary: 'bg-[#e7f6ec] text-[#16803d]',
  Backup: 'bg-[#e4edfc] text-[#244b91]',
  Mixed: 'bg-[#ede7fa] text-[#6240a0]',
};

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function BrandResourcesPanel({ brandCode, resources = [], selectedDate, onSelectResource }) {
  const shortDate = selectedDate ? selectedDate.slice(5) : '';

  return (
    <section
      aria-label={`Assigned resources for ${brandCode}`}
      className="rounded-lg border border-border bg-surface p-4 shadow-xs"
    >
      <h2 className="mb-3 text-[14.5px] font-semibold text-content">
        Assigned resources ({brandCode})
      </h2>

      {resources.length === 0 ? (
        <div className="rounded border border-dashed border-border bg-surface-muted/40 px-4 py-6 text-center text-xs text-content-secondary">
          No active primary or backup allocations for {brandCode} during this month.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead className="border-b border-border text-[11.5px] font-medium text-content-secondary">
              <tr>
                <th className="pb-2 pr-3">Employee</th>
                <th className="pb-2 pr-3">Allocation role</th>
                <th className="pb-2 pr-3">Processes</th>
                <th className="pb-2 pr-3">Daily effort</th>
                <th className="pb-2">Availability ({shortDate})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {resources.map((res) => {
                const statusMeta = res.availabilityStatus
                  ? STATUS_META[res.availabilityStatus] || STATUS_META.U
                  : null;
                return (
                  <tr
                    key={res.employee.id}
                    onClick={() => onSelectResource && onSelectResource(res)}
                    className="cursor-pointer transition-colors hover:bg-surface-muted/50"
                  >
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[10px] font-semibold text-brand"
                          aria-hidden="true"
                        >
                          {initials(res.employee.fullName)}
                        </span>
                        <span className="font-medium text-content">{res.employee.fullName}</span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        title={res.roleByProcess.join(', ')}
                        className={`inline-flex rounded px-2 py-0.5 text-[11px] font-medium ${
                          ROLE_STYLES[res.role] || ROLE_STYLES.Backup
                        }`}
                      >
                        {res.role}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-content-secondary">
                      {res.processCodes.join(', ') || '—'}
                    </td>
                    <td
                      className="py-2.5 pr-3 font-medium text-content"
                      title={`Total across all brands: ${res.totalDayEffort} min · Other brands: ${res.otherBrandEffort} min · Remaining capacity: ${res.remainingCapacity} min`}
                    >
                      {res.brandEffortMinutes} min
                    </td>
                    <td className="py-2.5">
                      {statusMeta ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-content">
                          <span
                            className="inline-flex h-5 w-5 items-center justify-center rounded text-[10.5px] font-bold"
                            style={{ backgroundColor: statusMeta.bg, color: statusMeta.text }}
                          >
                            {statusMeta.code}
                          </span>
                          <span>{statusMeta.label}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-content-muted">Unknown</span>
                      )}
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
