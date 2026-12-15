import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Hash,
  Layers,
  Users,
} from 'lucide-react';
import {
  formatDisplayDate,
  getConflictTypeLabel,
  isBlockingConflict,
} from '../../utils/conflictUtils.js';

function DetailRow({ icon: Icon, label, value, highlight = false }) {
  return (
    <div className="grid grid-cols-[130px_1fr] items-start gap-2 border-b border-border/60 py-2 last:border-b-0">
      <div className="text-[12px] font-medium text-content-secondary">{label}</div>
      <div
        className={`flex items-start gap-1.5 text-[12.5px] ${
          highlight ? 'font-semibold text-[#c93636]' : 'text-content'
        }`}
      >
        {Icon && <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-content-muted" aria-hidden="true" />}
        <span className="break-words">{value}</span>
      </div>
    </div>
  );
}

export function ConflictDetailsPanel({
  conflict,
  index,
  total,
  onPrev,
  onNext,
  lookups,
}) {
  if (!conflict) return null;

  const blocking = isBlockingConflict(conflict);
  const { brandsById, processesById, brandProcessesById, employeesById, podsById } = lookups;

  const bpId = conflict.brandProcessIds?.[0];
  const bp = bpId ? brandProcessesById[bpId] : null;
  const brandId = conflict.brandIds?.[0] || bp?.brandId;
  const brand = brandId ? brandsById[brandId] : null;
  const process = bp?.processId ? processesById[bp.processId] : null;
  const podId = brand?.podId || (conflict.employeeIds?.[0] ? employeesById[conflict.employeeIds[0]]?.podId : null);
  const pod = podId ? podsById[podId] : null;

  const headerSub = [
    brand ? `${brand.brandCode} – ${brand.name}` : null,
    process ? `${process.name} (${process.code})` : null,
    !brand && !process && conflict.employeeIds?.length
      ? conflict.employeeIds.map((id) => employeesById[id]?.fullName || id).join(', ')
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const isStaffing =
    conflict.conflictType === 'ZERO_COVERAGE' ||
    conflict.conflictType === 'INSUFFICIENT_STAFFING';

  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      {/* Header row with prev/next */}
      <div className="mb-3 flex items-start justify-between gap-3 border-b border-border pb-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {blocking ? (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#c93636]" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#b7791f]" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15.5px] font-bold text-content">
                {conflict.title || getConflictTypeLabel(conflict.conflictType)}
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  blocking
                    ? 'bg-[#fdecec] text-[#b42318]'
                    : 'bg-[#fef6e7] text-[#92610f]'
                }`}
              >
                {blocking ? 'Blocking' : 'Preference warning'}
              </span>
            </div>
            {headerSub && (
              <p className="mt-0.5 truncate text-[12px] text-content-secondary">{headerSub}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onPrev}
            disabled={index <= 0}
            aria-label="Previous conflict"
            className="flex h-7 w-7 items-center justify-center rounded border border-border text-content-secondary hover:bg-surface-muted disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="min-w-[50px] text-center text-[12px] font-medium tabular-nums text-content-secondary">
            {total > 0 ? `${index + 1} of ${total}` : '0 of 0'}
          </span>
          <button
            type="button"
            onClick={onNext}
            disabled={index < 0 || index >= total - 1}
            aria-label="Next conflict"
            className="flex h-7 w-7 items-center justify-center rounded border border-border text-content-secondary hover:bg-surface-muted disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Key-value details */}
      <h3 className="mb-1 text-[13px] font-semibold text-content">Conflict details</h3>
      <div>
        {conflict.date && (
          <DetailRow
            icon={Calendar}
            label="Date"
            value={
              conflict.endDate && conflict.endDate !== conflict.date
                ? `${formatDisplayDate(conflict.date)} → ${formatDisplayDate(conflict.endDate)}`
                : formatDisplayDate(conflict.date)
            }
          />
        )}
        {isStaffing && (
          <>
            <DetailRow
              icon={Users}
              label="Requirement"
              value={conflict.expected !== null && conflict.expected !== undefined ? `${conflict.expected} employee(s)` : '—'}
            />
            <DetailRow
              icon={Users}
              label="Assigned"
              value={conflict.actual !== null && conflict.actual !== undefined ? `${conflict.actual} employee(s)` : '—'}
            />
            <DetailRow
              icon={AlertCircle}
              label="Shortfall"
              value={`${conflict.shortfall || 0} employee(s)`}
              highlight={(conflict.shortfall || 0) > 0}
            />
          </>
        )}
        {!isStaffing && conflict.expected !== null && conflict.expected !== undefined && (
          <DetailRow label="Expected" value={String(conflict.expected)} />
        )}
        {!isStaffing && conflict.actual !== null && conflict.actual !== undefined && (
          <DetailRow label="Actual" value={String(conflict.actual)} />
        )}
        {conflict.employeeIds?.length > 0 && (
          <DetailRow
            icon={Users}
            label="Employee(s)"
            value={conflict.employeeIds
              .map((id) => {
                const e = employeesById[id];
                return e ? `${e.fullName} (${e.employeeCode})` : id;
              })
              .join(', ')}
          />
        )}
        {pod && <DetailRow icon={Layers} label="Affected pod" value={pod.name} />}
        <DetailRow label="Category" value={getConflictTypeLabel(conflict.conflictType)} />
        <DetailRow icon={Hash} label="Conflict ID" value={conflict.id} />
      </div>

      {conflict.description && (
        <p className="mt-2.5 rounded-md border border-border bg-surface-muted/50 px-3 py-2 text-[12px] leading-relaxed text-content-secondary">
          {conflict.description}
        </p>
      )}
    </section>
  );
}
