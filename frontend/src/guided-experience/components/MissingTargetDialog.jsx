import { AlertTriangle, RefreshCw, SkipForward, X } from 'lucide-react';
import { Modal } from '../../components/common/Modal.jsx';

export function MissingTargetDialog({
  open,
  stepTitle,
  reason,
  onRetry,
  onSkip,
  onEndTour,
}) {
  return (
    <Modal open={open} title="Step Target Unavailable" onClose={onEndTour} maxWidthClass="max-w-md">
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-md border border-status-warning/40 bg-status-warning-bg p-3 text-xs text-content">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" aria-hidden="true" />
          <div>
            <div className="font-semibold">{stepTitle || 'Guided step'}</div>
            <p className="mt-1 text-content-secondary">
              {reason ||
                'The target element for this step is not currently visible (for example, the workspace may still be loading, empty, or on a different view).'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onEndTour}
            className="inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-content-secondary hover:bg-surface-muted"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            End tour
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-content hover:bg-surface-muted"
          >
            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
            Skip step
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1 rounded-md bg-brand px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brand-hover"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      </div>
    </Modal>
  );
}
