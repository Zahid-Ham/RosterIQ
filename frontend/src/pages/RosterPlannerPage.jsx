import { lazy, Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Lock, Play } from 'lucide-react';
import { emitTourEvent } from '../guided-experience/tourEvents.js';
import { TOUR_EVENTS } from '../guided-experience/constants.js';
import { MonthSelector } from '../components/dashboard/MonthSelector.jsx';
import { GenerateRosterDialog } from '../components/dashboard/GenerateRosterDialog.jsx';
import { RosterViewTabs } from '../components/roster/RosterViewTabs.jsx';
import { RosterSummaryMetrics } from '../components/roster/RosterSummaryMetrics.jsx';
import { RosterToolbar } from '../components/roster/RosterToolbar.jsx';
import { RosterStatusLegend } from '../components/roster/RosterStatusLegend.jsx';
import { ScheduleCellDetails } from '../components/roster/ScheduleCellDetails.jsx';
import { ScheduleEditDialog } from '../components/roster/ScheduleEditDialog.jsx';
import { RevisionHistoryDialog } from '../components/roster/RevisionHistoryDialog.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { useRosterWorkspace } from '../hooks/useRosterWorkspace.js';
import { rostersApi } from '../services/rosters.js';
import {
  buildMonthDays,
  indexCellConflicts,
  indexRosterDays,
} from '../utils/rosterUtils.js';

const CompanyRosterView = lazy(() =>
  import('../components/roster/views/CompanyRosterView.jsx').then((m) => ({
    default: m.CompanyRosterView,
  }))
);
const PodRosterView = lazy(() =>
  import('../components/roster/views/PodRosterView.jsx').then((m) => ({
    default: m.PodRosterView,
  }))
);
const BrandRosterView = lazy(() =>
  import('../components/roster/views/BrandRosterView.jsx').then((m) => ({
    default: m.BrandRosterView,
  }))
);
const ProcessRosterView = lazy(() =>
  import('../components/roster/views/ProcessRosterView.jsx').then((m) => ({
    default: m.ProcessRosterView,
  }))
);
const EmployeeRosterView = lazy(() =>
  import('../components/roster/views/EmployeeRosterView.jsx').then((m) => ({
    default: m.EmployeeRosterView,
  }))
);

export function RosterPlannerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const year = Number(searchParams.get('year')) || 2026;
  const month = Number(searchParams.get('month')) || 12;
  const requestedRosterId = searchParams.get('rosterId') || null;
  const requestedPodId = searchParams.get('podId') || null;
  const requestedBrandId = searchParams.get('brandId') || null;
  const requestedProcessId = searchParams.get('processId') || null;
  const requestedEmployeeId = searchParams.get('employeeId') || null;
  const activeView = searchParams.get('view') || 'company';

  const {
    rosters,
    activeRoster,
    days,
    coverage,
    conflicts,
    revisions,
    resources,
    loading,
    error,
    refresh,
  } = useRosterWorkspace(year, month, requestedRosterId);

  const [filters, setFilters] = useState({
    search: '',
    podId: '',
    brandId: '',
    processId: '',
  });
  const [selectedEmpIds, setSelectedEmpIds] = useState(new Set());
  const [batchDate, setBatchDate] = useState(`${year}-${String(month).padStart(2, '0')}-01`);

  const [genOpen, setGenOpen] = useState(false);
  const [revOpen, setRevOpen] = useState(false);
  const [archiveConfirm, setArchiveConfirm] = useState(false);
  const [publishConfirm, setPublishConfirm] = useState(false);

  const [detailTarget, setDetailTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);

  const [validating, setValidating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [actionError, setActionError] = useState(null);

  const updateParams = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === null || v === undefined || v === '') next.delete(k);
      else next.set(k, String(v));
    });
    setSearchParams(next, { replace: true });
  };

  const dayColumns = useMemo(() => buildMonthDays(year, month), [year, month]);
  const dayMap = useMemo(() => indexRosterDays(days), [days]);
  const conflictMap = useMemo(() => indexCellConflicts(conflicts), [conflicts]);
  const holidayDates = useMemo(
    () => new Set((resources.holidays || []).map((h) => h.date)),
    [resources.holidays]
  );

  const podsById = useMemo(
    () => new Map(resources.pods.map((p) => [p.id, p])),
    [resources.pods]
  );
  const brandsById = useMemo(
    () => new Map(resources.brands.map((b) => [b.id, b])),
    [resources.brands]
  );
  const processesById = useMemo(
    () => new Map(resources.processes.map((p) => [p.id, p])),
    [resources.processes]
  );
  const brandProcessesById = useMemo(
    () => new Map(resources.brandProcesses.map((bp) => [bp.id, bp])),
    [resources.brandProcesses]
  );
  const employeesById = useMemo(
    () => new Map(resources.employees.map((e) => [e.id, e])),
    [resources.employees]
  );

  // Filter employees using actual pod/brand/process allocations & roster assignments
  const filteredEmployees = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return resources.employees.filter((emp) => {
      if (filters.podId && emp.podId !== filters.podId) return false;
      if (q) {
        const hay = `${emp.fullName} ${emp.employeeCode} ${emp.designation || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.brandId || filters.processId) {
        const matchesAlloc = resources.allocations.some((alc) => {
          if (alc.employeeId !== emp.id || !alc.active) return false;
          const bp = brandProcessesById.get(alc.brandProcessId);
          if (!bp) return false;
          if (filters.brandId && bp.brandId !== filters.brandId) return false;
          if (filters.processId && bp.processId !== filters.processId) return false;
          return true;
        });
        if (!matchesAlloc) return false;
      }
      return true;
    });
  }, [resources.employees, resources.allocations, brandProcessesById, filters]);

  const isReadOnly =
    activeRoster?.lifecycleStatus === 'published' ||
    activeRoster?.lifecycleStatus === 'archived';

  const canPublish = Boolean(
    activeRoster &&
      !isReadOnly &&
      !activeRoster.isStale &&
      (activeRoster.solverStatus === 'optimal' || activeRoster.solverStatus === 'feasible') &&
      activeRoster.validationStatus === 'valid' &&
      (activeRoster.blockingConflictCount ?? 0) === 0
  );

  const publishDisabledReason = !activeRoster
    ? 'No roster selected.'
    : isReadOnly
    ? `Roster is ${activeRoster.lifecycleStatus}.`
    : activeRoster.isStale
    ? 'Configuration changed since generation. Revalidate or regenerate.'
    : (activeRoster.blockingConflictCount ?? 0) > 0
    ? 'Resolve all blocking conflicts before publishing.'
    : 'Roster must be feasible/optimal and validly validated.';

  const handleGenerate = async (payload) => {
    setActionError(null);
    const res = await rostersApi.generate(payload);
    updateParams({
      year: res.roster.year,
      month: res.roster.month,
      rosterId: res.roster.id,
      view: activeView,
    });
    await refresh();
    return res;
  };

  const handleValidate = async () => {
    if (!activeRoster) return;
    setValidating(true);
    setActionError(null);
    try {
      const val = await rostersApi.validate(activeRoster.id, 'current');
      setFeedback(
        val.isValid
          ? `Validated "${activeRoster.name}": Valid with 0 blocking conflicts.`
          : `Validated "${activeRoster.name}": Invalid (${val.blockingConflictCount} blocking conflicts).`
      );
      await refresh();
    } catch (err) {
      setActionError(err?.message || 'Validation failed.');
    } finally {
      setValidating(false);
    }
  };

  const handlePublish = async () => {
    if (!activeRoster) return;
    setPublishing(true);
    setActionError(null);
    try {
      await rostersApi.publish(activeRoster.id, activeRoster.revision);
      setFeedback(`Published "${activeRoster.name}" (rev ${activeRoster.revision}).`);
      setPublishConfirm(false);
      await refresh();
    } catch (err) {
      setActionError(err?.message || 'Publication failed.');
      setPublishConfirm(false);
    } finally {
      setPublishing(false);
    }
  };

  const handleArchive = async () => {
    if (!activeRoster) return;
    setActionError(null);
    try {
      await rostersApi.archive(activeRoster.id);
      setFeedback(`Archived "${activeRoster.name}".`);
      setArchiveConfirm(false);
      await refresh();
    } catch (err) {
      setActionError(err?.message || 'Archive failed.');
      setArchiveConfirm(false);
    }
  };

  const handleBatchLockForEmployees = async (empIds, targetDate, locked) => {
    if (!activeRoster || empIds.length === 0 || isReadOnly) return;
    setBatchBusy(true);
    setActionError(null);
    try {
      const edits = empIds.map((empId) => ({
        employeeId: empId,
        date: targetDate,
        locked,
      }));
      await rostersApi.applyEdits(activeRoster.id, {
        expectedRevision: activeRoster.revision,
        edits,
        reason: `Batch ${locked ? 'lock' : 'unlock'} on ${targetDate}`,
      });
      setFeedback(`${locked ? 'Locked' : 'Unlocked'} ${edits.length} cell(s) on ${targetDate}.`);
      setSelectedEmpIds(new Set());
      await refresh();
    } catch (err) {
      setActionError(err?.message || 'Batch edit failed.');
    } finally {
      setBatchBusy(false);
    }
  };

  const handleBatchLock = async (locked) =>
    handleBatchLockForEmployees(Array.from(selectedEmpIds), batchDate, locked);

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-5 lg:px-7">
      {/* Header Row */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-content">
            Monthly Roster Planner
          </h1>
          <p className="mt-1 text-[13.5px] text-content-secondary">
            View, edit and manage employee schedules for the selected month.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <MonthSelector
            year={year}
            month={month}
            onChange={(next) => {
              setSelectedEmpIds(new Set());
              setBatchDate(`${next.year}-${String(next.month).padStart(2, '0')}-01`);
              updateParams({ year: next.year, month: next.month, rosterId: null });
            }}
          />

          <select
            aria-label="Select roster"
            value={activeRoster?.id || ''}
            onChange={(e) => updateParams({ rosterId: e.target.value })}
            disabled={rosters.length === 0}
            className="h-9 min-w-[230px] max-w-xs rounded-md border border-border-strong bg-surface px-3 text-[13px] font-medium text-content shadow-xs focus:border-brand focus:outline-none disabled:opacity-50"
          >
            {rosters.length === 0 ? (
              <option value="">No rosters for this month</option>
            ) : (
              rosters.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} (r{r.revision} · {r.lifecycleStatus} · {r.solverStatus} ·{' '}
                  {r.metrics?.coveragePercentage ?? 'N/A'}%)
                </option>
              ))
            )}
          </select>

          <button
            type="button"
            data-tour="generate-roster"
            onClick={() => setGenOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand px-3.5 text-[13px] font-medium text-white shadow-xs transition-colors hover:bg-brand-hover"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Generate roster</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div role="status" className="mb-3 flex items-center justify-between rounded-md border border-status-success/30 bg-status-success-bg px-3.5 py-2 text-xs text-status-success">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline">Dismiss</button>
        </div>
      )}

      {actionError && (
        <div role="alert" className="mb-3 flex items-center justify-between rounded-md border border-status-danger/30 bg-status-danger-bg px-3.5 py-2 text-xs text-status-danger">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="underline">Dismiss</button>
        </div>
      )}

      {activeRoster?.isStale && (
        <div role="alert" className="mb-3 rounded-md border border-status-warning/40 bg-status-warning-bg px-3.5 py-2 text-xs text-status-warning">
          Configuration has changed since this roster was generated (stale). Revalidate or regenerate before publishing.
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading monthly roster workspace…" />
      ) : error ? (
        <ErrorState title="Could not load roster planner" message={error} onRetry={refresh} />
      ) : !activeRoster ? (
        <EmptyState
          title="No roster generated for this month"
          description="Generate a monthly roster using the OR-Tools CP-SAT engine to inspect and edit employee schedules."
          action={
            <button
              type="button"
              onClick={() => setGenOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-md bg-brand px-4 text-xs font-medium text-white hover:bg-brand-hover"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Generate roster
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          <RosterViewTabs
            activeView={activeView}
            onChange={(nextView) => {
              updateParams({ view: nextView });
              emitTourEvent(TOUR_EVENTS.ROSTER_VIEW_CHANGED, { view: nextView });
            }}
          />

          {activeView === 'company' && <RosterSummaryMetrics roster={activeRoster} />}

          <Suspense fallback={<LoadingState message="Loading roster view…" />}>
          {activeView === 'pod' ? (
            <PodRosterView
              year={year}
              month={month}
              activeRoster={activeRoster}
              pods={resources.pods}
              selectedPodId={requestedPodId}
              onSelectPod={(nextPodId) => updateParams({ podId: nextPodId, view: 'pod' })}
              resources={resources}
              dayColumns={dayColumns}
              dayMap={dayMap}
              coverage={coverage}
              conflicts={conflicts}
              conflictMap={conflictMap}
              holidayDates={holidayDates}
              podsById={podsById}
              brandsById={brandsById}
              processesById={processesById}
              brandProcessesById={brandProcessesById}
              employeesById={employeesById}
              isReadOnly={isReadOnly}
              canPublish={canPublish}
              publishDisabledReason={publishDisabledReason}
              validating={validating}
              publishing={publishing}
              onValidate={handleValidate}
              onPublish={() => setPublishConfirm(true)}
              onOpenGenerate={() => setGenOpen(true)}
              onOpenRevisions={() => setRevOpen(true)}
              onOpenArchive={() => setArchiveConfirm(true)}
              onSelectCell={(emp, isoDate, rec, cellConflicts) =>
                setDetailTarget({ emp, isoDate, rec, cellConflicts })
              }
              onBatchLock={handleBatchLockForEmployees}
            />
          ) : activeView === 'brand' ? (
            <BrandRosterView
              year={year}
              month={month}
              activeRoster={activeRoster}
              selectedBrandId={requestedBrandId}
              onSelectBrand={(nextBrandId) => updateParams({ brandId: nextBrandId, view: 'brand' })}
              resources={resources}
              dayColumns={dayColumns}
              dayMap={dayMap}
              coverage={coverage}
              conflicts={conflicts}
              conflictMap={conflictMap}
              holidayDates={holidayDates}
              podsById={podsById}
              processesById={processesById}
              employeesById={employeesById}
              isReadOnly={isReadOnly}
              canPublish={canPublish}
              publishDisabledReason={publishDisabledReason}
              validating={validating}
              publishing={publishing}
              onValidate={handleValidate}
              onPublish={() => setPublishConfirm(true)}
              onOpenGenerate={() => setGenOpen(true)}
              onOpenRevisions={() => setRevOpen(true)}
              onOpenArchive={() => setArchiveConfirm(true)}
              onSelectCell={(emp, isoDate, rec, cellConflicts) =>
                setDetailTarget({ emp, isoDate, rec, cellConflicts })
              }
            />
          ) : activeView === 'process' ? (
            <ProcessRosterView
              year={year}
              month={month}
              activeRoster={activeRoster}
              selectedProcessId={requestedProcessId}
              onSelectProcess={(nextProcessId) =>
                updateParams({ processId: nextProcessId, view: 'process' })
              }
              resources={resources}
              dayColumns={dayColumns}
              coverage={coverage}
              conflicts={conflicts}
              holidayDates={holidayDates}
              podsById={podsById}
              employeesById={employeesById}
              isReadOnly={isReadOnly}
              canPublish={canPublish}
              publishDisabledReason={publishDisabledReason}
              validating={validating}
              publishing={publishing}
              onValidate={handleValidate}
              onPublish={() => setPublishConfirm(true)}
              onOpenGenerate={() => setGenOpen(true)}
              onOpenRevisions={() => setRevOpen(true)}
              onOpenArchive={() => setArchiveConfirm(true)}
            />
          ) : activeView === 'employee' ? (
            <EmployeeRosterView
              year={year}
              month={month}
              activeRoster={activeRoster}
              selectedEmployeeId={requestedEmployeeId}
              onSelectEmployee={(nextEmpId) =>
                updateParams({ employeeId: nextEmpId, view: 'employee' })
              }
              resources={resources}
              dayColumns={dayColumns}
              dayMap={dayMap}
              conflicts={conflicts}
              conflictMap={conflictMap}
              podsById={podsById}
              brandsById={brandsById}
              processesById={processesById}
              brandProcessesById={brandProcessesById}
              isReadOnly={isReadOnly}
              canPublish={canPublish}
              publishDisabledReason={publishDisabledReason}
              validating={validating}
              publishing={publishing}
              onValidate={handleValidate}
              onPublish={() => setPublishConfirm(true)}
              onOpenGenerate={() => setGenOpen(true)}
              onOpenRevisions={() => setRevOpen(true)}
              onOpenArchive={() => setArchiveConfirm(true)}
              onEditCell={(target) => setEditTarget(target)}
              onNavigateBrand={(bid) => updateParams({ brandId: bid, view: 'brand' })}
              onNavigateProcess={(pid) => updateParams({ processId: pid, view: 'process' })}
            />
          ) : (
            <div>
              <RosterToolbar
                filters={filters}
                onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
                onClearFilters={() => setFilters({ search: '', podId: '', brandId: '', processId: '' })}
                pods={resources.pods}
                brands={resources.brands}
                processes={resources.processes}
                canValidate={!isReadOnly}
                canPublish={canPublish}
                publishDisabledReason={publishDisabledReason}
                validating={validating}
                publishing={publishing}
                onValidate={handleValidate}
                onPublish={() => setPublishConfirm(true)}
                onOpenGenerate={() => setGenOpen(true)}
                onOpenRevisions={() => setRevOpen(true)}
                onOpenArchive={() => setArchiveConfirm(true)}
                hasRoster={Boolean(activeRoster)}
                isArchived={activeRoster.lifecycleStatus === 'archived'}
              />

              {/* Batch Selection Toolbar */}
              {selectedEmpIds.size > 0 && !isReadOnly && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-x border-b border-border bg-brand-soft/60 px-4 py-2 text-xs">
                  <span className="font-medium text-brand">
                    {selectedEmpIds.size} employee(s) selected
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="batch-date" className="sr-only">Batch target date</label>
                    <select
                      id="batch-date"
                      value={batchDate}
                      onChange={(e) => setBatchDate(e.target.value)}
                      className="rounded border border-border-strong bg-surface px-2 py-1 text-xs"
                    >
                      {dayColumns.map((c) => (
                        <option key={c.iso} value={c.iso}>{c.iso}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => handleBatchLock(true)}
                      className="inline-flex items-center gap-1 rounded border border-brand bg-surface px-2.5 py-1 font-medium text-brand hover:bg-surface-muted disabled:opacity-50"
                    >
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Lock date
                    </button>
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => handleBatchLock(false)}
                      className="rounded border border-border-strong bg-surface px-2.5 py-1 text-content-secondary hover:bg-surface-muted disabled:opacity-50"
                    >
                      Unlock
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedEmpIds(new Set())}
                      className="text-content-secondary underline"
                    >
                      Clear selection
                    </button>
                  </div>
                </div>
              )}

              <div>
                <CompanyRosterView
                  year={year}
                  month={month}
                  employees={filteredEmployees}
                  podsById={podsById}
                  dayColumns={dayColumns}
                  dayMap={dayMap}
                  conflictMap={conflictMap}
                  holidayDates={holidayDates}
                  selectedEmployeeIds={selectedEmpIds}
                  onToggleEmployee={(empId) =>
                    setSelectedEmpIds((prev) => {
                      const next = new Set(prev);
                      if (next.has(empId)) next.delete(empId);
                      else next.add(empId);
                      return next;
                    })
                  }
                  onToggleAll={(checked) =>
                    setSelectedEmpIds(
                      checked ? new Set(filteredEmployees.map((e) => e.id)) : new Set()
                    )
                  }
                  onSelectCell={(emp, isoDate, rec, cellConflicts) => {
                    setDetailTarget({ emp, isoDate, rec, cellConflicts });
                    emitTourEvent(TOUR_EVENTS.SCHEDULE_CELL_OPENED, { employeeId: emp?.id, date: isoDate });
                  }}
                />
              </div>

              <RosterStatusLegend readOnly={isReadOnly} />
            </div>
          )}
          </Suspense>
        </div>
      )}

      <ScheduleCellDetails
        open={Boolean(detailTarget)}
        employee={detailTarget?.emp}
        podName={detailTarget ? podsById.get(detailTarget.emp.podId)?.name || detailTarget.emp.podId : ''}
        isoDate={detailTarget?.isoDate}
        dayRecord={detailTarget?.rec}
        conflicts={detailTarget?.cellConflicts || []}
        brandsById={brandsById}
        processesById={processesById}
        readOnly={isReadOnly}
        onClose={() => setDetailTarget(null)}
        onEdit={() => {
          setEditTarget(detailTarget);
          setDetailTarget(null);
        }}
      />

      <ScheduleEditDialog
        open={Boolean(editTarget)}
        roster={activeRoster}
        employee={editTarget?.emp}
        isoDate={editTarget?.isoDate}
        dayRecord={editTarget?.rec}
        allocations={resources.allocations}
        brandProcessesById={brandProcessesById}
        brandsById={brandsById}
        processesById={processesById}
        onClose={() => setEditTarget(null)}
        onPreview={(payload) => rostersApi.previewEdits(activeRoster.id, payload)}
        onApply={async (payload) => {
          const res = await rostersApi.applyEdits(activeRoster.id, payload);
          emitTourEvent(TOUR_EVENTS.ROSTER_REVISION_SAVED, { revision: res?.roster?.revision });
          setFeedback(
            `Saved revision r${res.roster.revision} (${
              res.impact.isValid ? 'Valid' : `${res.impact.afterBlockingConflicts} blocking conflicts`
            }).`
          );
          await refresh();
        }}
      />

      <RevisionHistoryDialog
        open={revOpen}
        rosterName={activeRoster?.name}
        revisions={revisions}
        onClose={() => setRevOpen(false)}
      />

      <GenerateRosterDialog
        open={genOpen}
        defaultYear={year}
        defaultMonth={month}
        onClose={() => setGenOpen(false)}
        onGenerate={handleGenerate}
      />

      <ConfirmDialog
        open={publishConfirm}
        title="Publish roster"
        message={`Publish "${activeRoster?.name}" (r${activeRoster?.revision})? Published schedules become immutable historical records.`}
        confirmLabel="Publish"
        variant="primary"
        loading={publishing}
        onConfirm={handlePublish}
        onCancel={() => setPublishConfirm(false)}
      />

      <ConfirmDialog
        open={archiveConfirm}
        title="Archive roster"
        message={`Archive "${activeRoster?.name}"? Historical records will be preserved.`}
        confirmLabel="Archive"
        onConfirm={handleArchive}
        onCancel={() => setArchiveConfirm(false)}
      />
    </div>
  );
}
