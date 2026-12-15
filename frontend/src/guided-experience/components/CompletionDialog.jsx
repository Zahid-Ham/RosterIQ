import { CheckCircle2, RotateCcw, SkipForward } from 'lucide-react';
import { Modal } from '../../components/common/Modal.jsx';

const CAPABILITIES = [
  { label: 'Workforce configuration & capacity', stepIds: ['quick_resources', 'demo_employees', 'demo_pods'] },
  { label: 'Brand-process requirements', stepIds: ['demo_brands', 'demo_brand_processes'] },
  { label: 'Operating rules & calendars', stepIds: ['quick_working_rules', 'demo_calendars'] },
  { label: 'Resource allocations & availability', stepIds: ['quick_allocations_availability', 'demo_allocations', 'demo_availability', 'demo_simulate_absence'] },
  { label: 'Intelligent CP-SAT roster generation', stepIds: ['quick_generate_roster', 'demo_generate_roster', 'demo_shortage_scenario'] },
  { label: 'Five operational views', stepIds: ['quick_five_views', 'demo_company_view', 'demo_pod_view', 'demo_brand_view', 'demo_process_view', 'demo_employee_view'] },
  { label: 'Conflict detection & validated edits', stepIds: ['quick_conflict_resolution', 'demo_conflict_resolution', 'demo_validation_completion'] },
];

export function CompletionDialog({
  open,
  tourTitle,
  completedStepIds = [],
  skippedStepIds = [],
  onReturnOverview,
  onContinueExploring,
  onRestart,
}) {
  const completedSet = new Set(completedStepIds);
  const skippedSet = new Set(skippedStepIds);

  return (
    <Modal open={open} title={`${tourTitle || 'Guided Experience'} Complete`} onClose={onContinueExploring} maxWidthClass="max-w-lg">
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-status-success/30 bg-status-success-bg p-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-status-success" aria-hidden="true" />
          <div className="text-[13px] text-content">
            <div className="font-semibold">Walkthrough finished</div>
            <div className="text-xs text-content-secondary">
              {completedStepIds.length} step(s) completed
              {skippedStepIds.length > 0 ? ` · ${skippedStepIds.length} step(s) skipped` : ''}.
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-content-muted">
            Capabilities Summary
          </div>
          <ul className="space-y-1.5 text-[12.5px]">
            {CAPABILITIES.map((cap) => {
              const wasCompleted = cap.stepIds.some((id) => completedSet.has(id));
              const wasSkipped = !wasCompleted && cap.stepIds.some((id) => skippedSet.has(id));
              return (
                <li key={cap.label} className="flex items-center justify-between rounded border border-border px-2.5 py-1.5">
                  <span className="text-content">{cap.label}</span>
                  {wasCompleted ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-status-success">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Explored
                    </span>
                  ) : wasSkipped ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-content-muted">
                      <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                      Skipped
                    </span>
                  ) : (
                    <span className="text-[11px] text-content-muted">Not in this tour</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-content-secondary hover:bg-surface-muted hover:text-content"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Restart guided experience
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onContinueExploring}
              className="rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-content hover:bg-surface-muted"
            >
              Continue exploring
            </button>
            <button
              type="button"
              onClick={onReturnOverview}
              className="rounded-md bg-brand px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brand-hover"
            >
              Return to Overview
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
