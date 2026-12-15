import { AlertCircle } from 'lucide-react';

export function ErrorState({
  title = 'Unable to load content',
  message = 'An unexpected error occurred.',
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="rounded-md border border-status-danger/30 bg-status-danger-bg px-4 py-4 text-sm"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle
          className="mt-0.5 h-4 w-4 shrink-0 text-status-danger"
          aria-hidden="true"
        />
        <div className="flex-1">
          <p className="font-medium text-status-danger">{title}</p>
          <p className="mt-1 text-content-secondary">{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 rounded border border-border-strong bg-surface px-3 py-1 text-xs font-medium text-content hover:bg-surface-muted"
            >
              Retry
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
