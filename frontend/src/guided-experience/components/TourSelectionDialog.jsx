import { Compass, PlayCircle, RotateCcw, StepForward } from 'lucide-react';
import { Modal } from '../../components/common/Modal.jsx';

export function TourSelectionDialog({
  open,
  canResume,
  resumeTitle,
  resumeStepNumber,
  resumeTotalSteps,
  onClose,
  onStartQuick,
  onStartInteractive,
  onResume,
  onRestart,
  onExploreIndependently,
}) {
  return (
    <Modal open={open} title="RosterIQ Guided Experience" onClose={onClose} maxWidthClass="max-w-md">
      <div className="space-y-3">
        <p className="text-[13px] text-content-secondary">
          Choose a guided walkthrough on top of the live application, or explore independently.
        </p>

        {canResume && (
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center gap-3 rounded-md border border-brand/40 bg-brand-soft px-3.5 py-2.5 text-left transition-colors hover:bg-brand-soft/80"
          >
            <StepForward className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <div>
              <div className="text-[13px] font-semibold text-brand">
                Resume {resumeTitle}
              </div>
              <div className="text-[11.5px] text-content-secondary">
                Continue from step {resumeStepNumber} of {resumeTotalSteps}
              </div>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={onStartQuick}
          className="flex w-full items-center gap-3 rounded-md border border-border-strong bg-surface px-3.5 py-2.5 text-left transition-colors hover:bg-surface-muted"
        >
          <Compass className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <div>
            <div className="text-[13px] font-semibold text-content">Start Quick Tour</div>
            <div className="text-[11.5px] text-content-secondary">
              8 informational steps (~60–90 sec), zero workspace mutations
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onStartInteractive}
          className="flex w-full items-center gap-3 rounded-md bg-brand px-3.5 py-2.5 text-left text-white transition-colors hover:bg-brand-hover"
        >
          <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <div className="text-[13px] font-semibold">Start Interactive Demo</div>
            <div className="text-[11.5px] text-white/80">
              20-step hands-on scenario with live scheduling &amp; isolated demo workspace
            </div>
          </div>
        </button>

        {canResume && (
          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center gap-2.5 rounded-md border border-border bg-surface px-3.5 py-2 text-left text-xs font-medium text-content-secondary hover:bg-surface-muted hover:text-content"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Restart from beginning (resets tour progress only)
          </button>
        )}

        <div className="flex justify-end border-t border-border pt-3">
          <button
            type="button"
            onClick={onExploreIndependently}
            className="text-xs font-medium text-content-secondary hover:text-content"
          >
            Explore independently
          </button>
        </div>
      </div>
    </Modal>
  );
}
