import { ChevronDown } from 'lucide-react';

export function ProcessIdentityPanel({
  processes = [],
  selectedProcess,
  activeBrandCount,
  operatingRuleSummary,
  minStaffSummary,
  effortSummary,
  onSelectProcess,
}) {
  return (
    <div className="flex flex-col justify-center gap-3 rounded-lg border border-border bg-surface px-4 py-3.5 shadow-xs sm:flex-row sm:items-center sm:gap-5">
      <div className="min-w-[185px]">
        <label htmlFor="process-view-selector" className="mb-1 block text-[11.5px] font-medium text-content-secondary">
          Process
        </label>
        <div className="relative">
          <select
            id="process-view-selector"
            value={selectedProcess?.id || ''}
            onChange={(e) => onSelectProcess(e.target.value)}
            disabled={processes.length === 0}
            className="h-9 w-full cursor-pointer appearance-none rounded-md border border-border-strong bg-surface pl-3 pr-8 text-[13px] font-medium text-content focus:border-brand focus:outline-none disabled:opacity-50"
          >
            {processes.length === 0 ? (
              <option value="">No processes</option>
            ) : (
              processes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))
            )}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-secondary"
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="min-w-0 border-t border-border pt-2.5 text-xs sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
        <div className="truncate text-[14.5px] font-bold text-content">
          {selectedProcess ? `${selectedProcess.name} (${selectedProcess.code})` : 'No process selected'}
        </div>
        <div className="mt-0.5 text-[11.5px] text-content-secondary">
          Active brands: <strong className="font-semibold text-content">{activeBrandCount}</strong>
          <span className="mx-1.5 text-border-strong">|</span>
          Operating: <strong className="font-medium text-content">{operatingRuleSummary}</strong>
        </div>
        <div className="mt-0.5 text-[11.5px] text-content-secondary">
          Min. staffing: <strong className="font-medium text-content">{minStaffSummary}</strong>
          <span className="mx-1.5 text-border-strong">|</span>
          Effort: <strong className="font-medium text-content">{effortSummary}</strong>
        </div>
      </div>
    </div>
  );
}
