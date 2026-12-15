import { X } from 'lucide-react';

export function TourProgressBar({
  tourTitle,
  section,
  stepIndex,
  totalSteps,
  isIsolatedDemo,
  onExit,
}) {
  if (!totalSteps) return null;
  const current = stepIndex + 1;
  const pct = Math.round((current / totalSteps) * 100);

  return (
    <aside
      aria-label="Guided tour progress"
      style={{ zIndex: 2147483000 }}
      className="fixed bottom-4 left-4 sm:left-auto sm:right-4 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-md"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate font-semibold text-content">
            {section || tourTitle}
          </span>
          <span className="shrink-0 tabular-nums text-[11px] font-medium text-brand">
            Step {current}/{totalSteps} ({pct}%)
          </span>
        </div>
        <div className="mt-1 h-1.5 w-44 overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-brand transition-all duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>
        {isIsolatedDemo && (
          <div className="mt-1 text-[10.5px] text-content-muted">
            Isolated demo workspace active
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onExit}
        aria-label="Exit guided tour"
        className="rounded p-1 text-content-secondary hover:bg-surface-muted hover:text-content"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </aside>
  );
}
