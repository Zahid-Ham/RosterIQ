import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Eye,
  Info,
  Loader2,
  MoreHorizontal,
  UserPlus,
} from 'lucide-react';
import { formatDuration } from '../../utils/employeeRosterUtils.js';

export function ResolutionWorkspace({
  conflict,
  activeRoster,
  recommendations,
  recLoading,
  recError,
  onRetryRecommendations,
  preview,
  previewSignature,
  previewLoading,
  previewError,
  onInvalidatePreview,
  onPreview,
  applying,
  onApply,
  onRevalidate,
  onOpenScheduleEdit,
  viewLinks,
}) {
  const [tab, setTab] = useState('assign');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [reason, setReason] = useState('');
  const [showExcluded, setShowExcluded] = useState(false);

  const isReadOnly =
    !activeRoster ||
    activeRoster.lifecycleStatus === 'published' ||
    activeRoster.lifecycleStatus === 'archived' ||
    Boolean(recommendations?.isHistoricalReadOnly);

  const direct = useMemo(() => recommendations?.directCandidates || [], [recommendations]);
  const adjustment = useMemo(() => recommendations?.adjustmentCandidates || [], [recommendations]);
  const excluded = useMemo(() => recommendations?.excludedCandidates || [], [recommendations]);
  const selectable = useMemo(() => [...direct, ...adjustment], [direct, adjustment]);

  const activeCandidate = useMemo(() => {
    if (!selectable.length) return null;
    return selectable.find((c) => c.employeeId === selectedEmpId) || selectable[0];
  }, [selectable, selectedEmpId]);

  const requiredEffort = recommendations?.requiredEffortMinutes || 0;
  const bpId = recommendations?.brandProcessId || conflict?.brandProcessIds?.[0];
  const targetDate = recommendations?.date || conflict?.date;

  const currentSignature = useMemo(() => {
    if (!activeRoster || !activeCandidate || !bpId || !targetDate) return null;
    return `${activeRoster.id}:r${activeRoster.revision}:${activeCandidate.employeeId}:${targetDate}:${bpId}`;
  }, [activeRoster, activeCandidate, bpId, targetDate]);

  const isPreviewCurrent = Boolean(preview && previewSignature && previewSignature === currentSignature);

  const buildPayload = () => {
    if (!activeRoster || !activeCandidate || !bpId || !targetDate) return null;
    return {
      expectedRevision: activeRoster.revision,
      edits: [
        {
          employeeId: activeCandidate.employeeId,
          date: targetDate,
          status: 'W',
          assignments: [
            ...activeCandidate.existingAssignments.map((a) => ({ brandProcessId: a.brandProcessId })),
            { brandProcessId: bpId },
          ],
        },
      ],
      reason: reason.trim() || `Conflict resolution for ${conflict?.id || 'roster finding'}`,
    };
  };

  const handleSelectCandidate = (empId) => {
    setSelectedEmpId(empId);
    onInvalidatePreview();
  };

  const handlePreviewClick = async () => {
    const payload = buildPayload();
    if (!payload || !currentSignature) return;
    await onPreview(payload, currentSignature);
  };

  const handleApplyClick = async () => {
    if (!isPreviewCurrent || isReadOnly) return;
    const payload = buildPayload();
    if (!payload) return;
    await onApply(payload);
  };

  return (
    <div className="space-y-3">
      <section className="rounded-lg border border-border bg-surface p-3.5">
        <h2 className="mb-2.5 text-[14px] font-semibold text-content">Resolution options</h2>

        {/* Segmented tabs */}
        <div role="tablist" aria-label="Resolution modes" className="mb-3 grid grid-cols-3 gap-1 rounded-md border border-border bg-surface-muted/50 p-1">
          {[
            { id: 'assign', label: 'Assign resource', icon: UserPlus },
            { id: 'adjust', label: 'Adjust schedule', icon: Calendar },
            { id: 'other', label: 'Other actions', icon: MoreHorizontal },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`inline-flex flex-col items-center justify-center gap-0.5 rounded px-1.5 py-1.5 text-[11px] font-medium transition-colors sm:flex-row sm:gap-1 ${
                  active
                    ? 'bg-brand-soft text-brand shadow-xs'
                    : 'text-content-secondary hover:text-content'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Read-only notice */}
        {isReadOnly && (
          <div className="mb-3 flex items-start gap-2 rounded-md border border-border bg-surface-muted/60 px-2.5 py-2 text-[11.5px] text-content-secondary">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-content-muted" aria-hidden="true" />
            <span>This roster revision is read-only. Generate a new draft roster to apply changes.</span>
          </div>
        )}

        {/* TAB 1: Assign resource */}
        {tab === 'assign' && (
          <div className="space-y-3">
            {recLoading ? (
              <div className="flex items-center justify-center gap-2 py-6 text-[12px] text-content-secondary">
                <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
                <span>Evaluating eligible resources…</span>
              </div>
            ) : recError ? (
              <div className="rounded-md border border-[#f6d0d0] bg-[#fdecec] p-2.5 text-[12px] text-[#9b2c2c]">
                <p>{recError}</p>
                <button
                  type="button"
                  onClick={onRetryRecommendations}
                  className="mt-1.5 font-semibold underline"
                >
                  Retry
                </button>
              </div>
            ) : selectable.length === 0 ? (
              <div className="space-y-2.5 rounded-md border border-dashed border-border bg-surface-muted/40 p-3">
                <div className="flex items-start gap-2 text-[12.5px] font-semibold text-content">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b7791f]" aria-hidden="true" />
                  <span>No eligible replacement available.</span>
                </div>
                <p className="text-[11.5px] leading-relaxed text-content-secondary">
                  {recommendations?.note ||
                    'No configured resource currently satisfies allocation, skill, availability, and capacity requirements for this assignment.'}
                </p>
                <div className="flex flex-wrap gap-2 text-[11.5px]">
                  <Link to="/app/availability" className="font-medium text-brand hover:underline">
                    Review availability
                  </Link>
                  <Link to="/app/allocations" className="font-medium text-brand hover:underline">
                    Review allocations
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="res-emp-select" className="mb-1 block text-[12px] font-medium text-content">
                    Select employee <span className="text-[#c93636]">*</span>
                  </label>
                  <select
                    id="res-emp-select"
                    value={activeCandidate?.employeeId || ''}
                    onChange={(e) => handleSelectCandidate(e.target.value)}
                    disabled={isReadOnly}
                    className="h-9 w-full rounded-md border border-border bg-surface px-2.5 text-[12px] text-content focus:border-brand focus:outline-none disabled:opacity-60"
                  >
                    {direct.length > 0 && (
                      <optgroup label={`Eligible for direct assignment (${direct.length})`}>
                        {direct.map((c) => (
                          <option key={c.employeeId} value={c.employeeId}>
                            {c.fullName} ({c.employeeCode}) — {c.podName} · {c.allocationType} · {c.remainingCapacityMinutes}m free
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {adjustment.length > 0 && (
                      <optgroup label={`Requires schedule adjustment (${adjustment.length})`}>
                        {adjustment.map((c) => (
                          <option key={c.employeeId} value={c.employeeId}>
                            {c.fullName} ({c.employeeCode}) — {c.podName} · O→W · {c.remainingCapacityMinutes}m free
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                {activeCandidate && (
                  <div className="space-y-2 rounded-md border border-border bg-surface-muted/40 p-2.5 text-[11.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-content">Assignment role</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          activeCandidate.allocationType === 'primary'
                            ? 'bg-[#e8f5ee] text-[#16803d]'
                            : 'bg-brand-soft text-brand'
                        }`}
                      >
                        {activeCandidate.allocationType || '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-content-secondary">Required effort</span>
                      <span className="font-medium tabular-nums text-content">
                        {requiredEffort} min ({formatDuration(requiredEffort)})
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-content-secondary">Current workload</span>
                      <span className="tabular-nums text-content">
                        {activeCandidate.currentWorkloadMinutes} / {activeCandidate.dailyCapacityMinutes} min
                      </span>
                    </div>
                    {activeCandidate.rankReasons?.length > 0 && (
                      <ul className="mt-1 space-y-0.5 border-t border-border/60 pt-1.5 text-[11px] text-content-secondary">
                        {activeCandidate.rankReasons.slice(0, 3).map((rr, idx) => (
                          <li key={idx}>• {rr}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div>
                  <label htmlFor="res-reason" className="mb-1 block text-[12px] font-medium text-content">
                    Reason <span className="text-content-muted">(optional)</span>
                  </label>
                  <textarea
                    id="res-reason"
                    rows={2}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    disabled={isReadOnly}
                    placeholder="e.g., Assigning eligible backup to meet staffing requirement"
                    className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-[12px] text-content placeholder:text-content-muted focus:border-brand focus:outline-none disabled:opacity-60"
                  />
                </div>

                {previewError && (
                  <div className="rounded-md border border-[#f6d0d0] bg-[#fdecec] px-2.5 py-2 text-[11.5px] text-[#9b2c2c]">
                    {previewError}
                  </div>
                )}

                {!isPreviewCurrent ? (
                  <div className="flex items-start gap-2 rounded-md border border-[#cce4db] bg-[#eef7f3] px-2.5 py-2 text-[11.5px] text-brand">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Preview the impact before applying the change.</span>
                  </div>
                ) : (
                  <div className="rounded-md border border-[#cce4db] bg-[#eef7f3] px-2.5 py-2 text-[11.5px] text-brand">
                    <div className="font-semibold">
                      Preview ready (r{preview.baseRevision} → r{preview.baseRevision + 1})
                    </div>
                    <div className="mt-0.5 tabular-nums">
                      Blocking conflicts: {preview.beforeBlockingConflicts} → {preview.afterBlockingConflicts} ·
                      Shortfall: {preview.beforeShortfall} → {preview.afterShortfall}
                    </div>
                    {preview.newConflicts?.length > 0 && (
                      <div className="mt-1 font-medium text-[#b42318]">
                        Introduces {preview.newConflicts.length} new finding(s).
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handlePreviewClick}
                    disabled={isReadOnly || previewLoading || applying || !activeCandidate}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-[12.5px] font-medium text-content hover:bg-surface-muted disabled:opacity-50"
                  >
                    {previewLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Preview impact
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyClick}
                    disabled={isReadOnly || !isPreviewCurrent || applying || !preview?.canApply}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-brand px-3 text-[12.5px] font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                  >
                    {applying ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Apply resolution
                  </button>
                </div>
              </>
            )}

            {/* Collapsible excluded candidates transparency */}
            {excluded.length > 0 && (
              <div className="border-t border-border pt-2">
                <button
                  type="button"
                  onClick={() => setShowExcluded((v) => !v)}
                  className="flex w-full items-center gap-1.5 text-[11.5px] font-medium text-content-secondary hover:text-content"
                >
                  {showExcluded ? (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Why {excluded.length} other employee(s) are excluded</span>
                </button>
                {showExcluded && (
                  <ul className="mt-1.5 max-h-40 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
                    {excluded.slice(0, 12).map((ex) => (
                      <li key={ex.employeeId} className="rounded border border-border/70 bg-surface-muted/40 px-2 py-1">
                        <div className="font-semibold text-content">
                          {ex.fullName} ({ex.employeeCode})
                        </div>
                        <div className="text-content-secondary">{ex.exclusionReasons[0]}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Adjust schedule */}
        {tab === 'adjust' && (
          <div className="space-y-2.5 text-[12px] text-content-secondary">
            <p>
              Use the existing manual schedule editor to inspect or adjust the affected employee-day cell with full backend impact preview.
            </p>
            {conflict?.employeeIds?.length > 0 && conflict?.date && !isReadOnly ? (
              <button
                type="button"
                onClick={() => onOpenScheduleEdit(conflict.employeeIds[0], conflict.date)}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-[12.5px] font-medium text-content hover:bg-surface-muted"
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Edit employee schedule cell
              </button>
            ) : (
              <p className="rounded-md border border-dashed border-border px-3 py-2 text-[11.5px]">
                {isReadOnly
                  ? 'Editing is disabled on published or historical revisions.'
                  : 'Select an employee-linked conflict or use the related roster views below.'}
              </p>
            )}
          </div>
        )}

        {/* TAB 3: Other actions */}
        {tab === 'other' && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={onRevalidate}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-[12.5px] font-medium text-content hover:bg-surface-muted"
            >
              Revalidate full roster
            </button>
            <Link
              to="/app/availability"
              className="flex h-9 w-full items-center justify-between rounded-md border border-border px-3 text-[12px] font-medium text-content hover:bg-surface-muted"
            >
              <span>Review employee availability</span>
              <ExternalLink className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
            </Link>
            <Link
              to="/app/allocations"
              className="flex h-9 w-full items-center justify-between rounded-md border border-border px-3 text-[12px] font-medium text-content hover:bg-surface-muted"
            >
              <span>Review resource allocations</span>
              <ExternalLink className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
            </Link>
            <Link
              to="/app/rules"
              className="flex h-9 w-full items-center justify-between rounded-md border border-border px-3 text-[12px] font-medium text-content hover:bg-surface-muted"
            >
              <span>Review working rules</span>
              <ExternalLink className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      {/* Related actions card (matches reference bottom-right panel) */}
      <section className="rounded-lg border border-border bg-surface p-3.5">
        <h3 className="mb-2 text-[13.5px] font-semibold text-content">Other actions for this conflict</h3>
        <ul className="space-y-1.5 text-[12px]">
          {viewLinks.employee && (
            <li>
              <Link
                to={viewLinks.employee}
                className="flex items-center justify-between rounded-md px-2 py-1.5 text-content hover:bg-surface-muted"
              >
                <span>View related employee schedule</span>
                <ExternalLink className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
              </Link>
            </li>
          )}
          {viewLinks.brand && (
            <li>
              <Link
                to={viewLinks.brand}
                className="flex items-center justify-between rounded-md px-2 py-1.5 text-content hover:bg-surface-muted"
              >
                <span>View brand coverage</span>
                <ExternalLink className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
              </Link>
            </li>
          )}
          {viewLinks.process && (
            <li>
              <Link
                to={viewLinks.process}
                className="flex items-center justify-between rounded-md px-2 py-1.5 text-content hover:bg-surface-muted"
              >
                <span>View process coverage</span>
                <ExternalLink className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
              </Link>
            </li>
          )}
          <li>
            <Link
              to={viewLinks.pod}
              className="flex items-center justify-between rounded-md px-2 py-1.5 text-content hover:bg-surface-muted"
            >
              <span>View pod schedule</span>
              <ExternalLink className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
            </Link>
          </li>
          <li>
            <Link
              to={viewLinks.company}
              className="flex items-center justify-between rounded-md px-2 py-1.5 text-content hover:bg-surface-muted"
            >
              <span>View company roster</span>
              <ExternalLink className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
            </Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
