import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading…' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 rounded-md border border-border bg-surface px-4 py-8 text-sm text-content-secondary"
    >
      <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
