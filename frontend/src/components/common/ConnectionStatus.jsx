import { CheckCircle2, Loader2, WifiOff } from 'lucide-react';
import { useBackendHealth } from '../../hooks/useBackendHealth.js';

export function ConnectionStatus() {
  const { status, data, error, retry } = useBackendHealth();

  if (status === 'loading') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 rounded border border-border bg-surface-muted px-2.5 py-1 text-xs font-medium text-content-secondary"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        <span>Checking API</span>
      </div>
    );
  }

  if (status === 'connected') {
    return (
      <div
        role="status"
        aria-live="polite"
        title={`Repository: ${data?.repository || 'unknown'} | Env: ${data?.environment || 'unknown'}`}
        className="inline-flex items-center gap-1.5 rounded border border-status-success/30 bg-status-success-bg px-2.5 py-1 text-xs font-medium text-status-success"
      >
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>API Connected</span>
        {data?.repository && (
          <span className="hidden text-content-muted sm:inline">
            ({data.repository})
          </span>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={retry}
      title={error || 'Backend API unavailable. Click to retry.'}
      className="inline-flex items-center gap-1.5 rounded border border-status-danger/30 bg-status-danger-bg px-2.5 py-1 text-xs font-medium text-status-danger hover:opacity-90"
    >
      <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
      <span>API Unavailable</span>
    </button>
  );
}
