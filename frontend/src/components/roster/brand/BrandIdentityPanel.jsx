import { Building2, CalendarDays, ChevronDown, Users } from 'lucide-react';

export function BrandIdentityPanel({
  brands = [],
  selectedBrand,
  podName,
  operatingRuleSummary,
  primaryCount,
  backupCount,
  onSelectBrand,
}) {
  return (
    <div className="flex flex-col justify-center gap-3 rounded-lg border border-border bg-surface px-4 py-3.5 shadow-xs sm:flex-row sm:items-center sm:gap-5">
      <div className="min-w-[185px]">
        <label htmlFor="brand-view-selector" className="mb-1 block text-[11.5px] font-medium text-content-secondary">
          Brand
        </label>
        <div className="relative">
          <select
            id="brand-view-selector"
            value={selectedBrand?.id || ''}
            onChange={(e) => onSelectBrand(e.target.value)}
            disabled={brands.length === 0}
            className="h-9 w-full cursor-pointer appearance-none rounded-md border border-border-strong bg-surface pl-3 pr-8 text-[13px] font-medium text-content focus:border-brand focus:outline-none disabled:opacity-50"
          >
            {brands.length === 0 ? (
              <option value="">No brands</option>
            ) : (
              brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.brandCode} – {b.name}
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
          {selectedBrand ? `${selectedBrand.brandCode} – ${selectedBrand.name}` : 'No brand selected'}
        </div>
        <div className="mt-1 space-y-0.5 text-[11.5px] text-content-secondary">
          <div className="flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
            <span>Pod: <strong className="font-medium text-content">{podName || 'Unassigned'}</strong></span>
          </div>
          <div className="flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
            <span className="truncate">Operating rule: <strong className="font-medium text-content">{operatingRuleSummary}</strong></span>
          </div>
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
            <span>
              Primary: <strong className="font-semibold text-content">{primaryCount}</strong>
              <span className="mx-1.5 text-border-strong">|</span>
              Backup: <strong className="font-semibold text-content">{backupCount}</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
