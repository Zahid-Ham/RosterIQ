import { Compass } from 'lucide-react';
import { useGuidedExperience } from '../GuidedExperienceContext.jsx';

export function GuidedDemoButton() {
  const { openSelectionDialog, activeTour } = useGuidedExperience();

  return (
    <button
      type="button"
      data-tour="guided-demo-btn"
      onClick={openSelectionDialog}
      aria-label="Open Guided Demo and Product Tours"
      aria-pressed={Boolean(activeTour)}
      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 text-[12.5px] font-medium text-content transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <Compass className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
      <span className="hidden sm:inline">Guided Demo</span>
    </button>
  );
}
