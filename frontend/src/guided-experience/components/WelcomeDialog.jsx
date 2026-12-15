import { Check, Compass, PlayCircle, Sparkles } from 'lucide-react';
import { Modal } from '../../components/common/Modal.jsx';

export function WelcomeDialog({
  open,
  summary,
  onStartInteractive,
  onStartQuick,
  onSkip,
}) {
  return (
    <Modal open={open} title="Welcome to RosterIQ" onClose={onSkip} maxWidthClass="max-w-lg">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand text-white"
            aria-hidden="true"
          >
            <Check className="h-5 w-5 stroke-[2.75]" />
          </span>
          <div>
            <h3 className="text-[15px] font-semibold text-content">
              Smart Roster &amp; Workforce Management
            </h3>
            <p className="text-xs text-content-secondary">
              Right people. Right coverage. Every day.
            </p>
          </div>
        </div>

        <p className="text-[13px] leading-relaxed text-content-secondary">
          RosterIQ coordinates employee capacity, approved leave, brand operating calendars, and
          Google OR-Tools CP-SAT optimization to build conflict-free monthly schedules across five
          operational views.
        </p>

        {summary && (
          <div className="rounded-lg border border-border bg-surface-muted/60 p-3">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-content-muted">
              Current Workspace Dataset ({summary.scenario || 'active'})
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div>
                <div className="font-semibold text-content">{summary.employeeCount ?? 0}</div>
                <div className="text-[11px] text-content-secondary">Employees</div>
              </div>
              <div>
                <div className="font-semibold text-content">{summary.brandCount ?? 0}</div>
                <div className="text-[11px] text-content-secondary">Brands</div>
              </div>
              <div>
                <div className="font-semibold text-content">{summary.podCount ?? 0}</div>
                <div className="text-[11px] text-content-secondary">Pods</div>
              </div>
              <div>
                <div className="font-semibold text-content">{summary.brandProcessCount ?? 0}</div>
                <div className="text-[11px] text-content-secondary">Brand-Processes</div>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={onStartInteractive}
            className="flex w-full items-center justify-between rounded-md bg-brand px-4 py-2.5 text-left text-white transition-colors hover:bg-brand-hover"
          >
            <span className="flex items-center gap-2.5">
              <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <span className="block text-[13.5px] font-semibold">Start Interactive Demo</span>
                <span className="block text-[11.5px] text-white/80">
                  20-step guided workflow (~4–6 min) with live solver &amp; isolated sandbox
                </span>
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onStartQuick}
            className="flex w-full items-center justify-between rounded-md border border-border-strong bg-surface px-4 py-2.5 text-left text-content transition-colors hover:bg-surface-muted"
          >
            <span className="flex items-center gap-2.5">
              <Compass className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
              <span>
                <span className="block text-[13.5px] font-semibold">Take a Quick Tour</span>
                <span className="block text-[11.5px] text-content-secondary">
                  8-step read-only overview (~60–90 sec)
                </span>
              </span>
            </span>
          </button>
        </div>

        <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
          <span className="flex items-center gap-1.5 text-content-muted">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Restart anytime from Guided Demo in the header.
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="font-medium text-content-secondary hover:text-content"
          >
            Skip for now
          </button>
        </div>
      </div>
    </Modal>
  );
}
