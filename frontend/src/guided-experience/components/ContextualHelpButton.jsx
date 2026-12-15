import { HelpCircle } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useGuidedExperience } from '../GuidedExperienceContext.jsx';
import { getContextualKeyForPath } from '../tourDefinitions.js';

export function ContextualHelpButton() {
  const location = useLocation();
  const { startContextualTour } = useGuidedExperience();
  const pageKey = getContextualKeyForPath(location.pathname);

  if (!pageKey) return null;

  return (
    <button
      type="button"
      onClick={() => startContextualTour(pageKey)}
      aria-label="Start contextual page guide"
      title="Page guide"
      className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-content-secondary transition-colors hover:bg-surface-muted hover:text-content focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <HelpCircle className="h-4 w-4" aria-hidden="true" />
      <span className="hidden xl:inline">Page guide</span>
    </button>
  );
}
