import { ChevronDown } from 'lucide-react';

export function PodIdentityPanel({ pods = [], selectedPod, leadEmployee, memberCount, onSelectPod }) {
  return (
    <div className="flex flex-col justify-center gap-3 rounded-lg border border-border bg-surface px-4 py-3.5 shadow-xs sm:flex-row sm:items-center sm:gap-5">
      <div className="min-w-[160px]">
        <label htmlFor="pod-view-selector" className="mb-1 block text-[11.5px] font-medium text-content-secondary">
          Pod
        </label>
        <div className="relative">
          <select
            id="pod-view-selector"
            value={selectedPod?.id || ''}
            onChange={(e) => onSelectPod(e.target.value)}
            disabled={pods.length === 0}
            className="h-9 w-full cursor-pointer appearance-none rounded-md border border-border-strong bg-surface pl-3 pr-8 text-[13.5px] font-medium text-content focus:border-brand focus:outline-none disabled:opacity-50"
          >
            {pods.length === 0 ? (
              <option value="">No pods</option>
            ) : (
              pods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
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
        <div className="truncate text-[15px] font-bold text-content">
          {selectedPod?.name || 'No pod selected'}
        </div>
        <div className="mt-0.5 truncate text-content-secondary">
          Pod Lead:{' '}
          <span className="font-medium text-content">
            {leadEmployee ? leadEmployee.fullName : 'Unassigned'}
          </span>
        </div>
        <div className="mt-0.5 text-content-secondary">
          Team members: <span className="font-semibold text-content">{memberCount}</span>
        </div>
      </div>
    </div>
  );
}
