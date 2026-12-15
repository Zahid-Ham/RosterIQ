import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { MonthSelector } from '../components/dashboard/MonthSelector.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { ConflictSummaryMetrics } from '../components/conflicts/ConflictSummaryMetrics.jsx';
import { ConflictNavigationPanel } from '../components/conflicts/ConflictNavigationPanel.jsx';
import { ConflictDetailsPanel } from '../components/conflicts/ConflictDetailsPanel.jsx';
import { ConflictImpactPanel } from '../components/conflicts/ConflictImpactPanel.jsx';
import { ConflictCoveragePanel } from '../components/conflicts/ConflictCoveragePanel.jsx';
import { ResolutionWorkspace } from '../components/conflicts/ResolutionWorkspace.jsx';
import { ScheduleEditDialog } from '../components/roster/ScheduleEditDialog.jsx';
import { useConflictWorkspace } from '../hooks/useConflictWorkspace.js';
import {
  buildRosterViewLinks,
  computeConflictSummary,
  deduplicateConflicts,
  filterConflicts,
  getConflictTypeLabel,
} from '../utils/conflictUtils.js';

const DEFAULT_FILTERS = {
  search: '',
  severity: 'all',
  conflictType: 'all',
  brandId: 'all',
  processId: 'all',
  podId: 'all',
  date: '',
};

export function ConflictCenterPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const year = Number(searchParams.get('year')) || 2026;
  const month = Number(searchParams.get('month')) || 12;
  const requestedRosterId = searchParams.get('rosterId') || null;
  const requestedConflictId = searchParams.get('conflictId') || null;

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [editTarget, setEditTarget] = useState(null);

  const ws = useConflictWorkspace(year, month, requestedRosterId, requestedConflictId);

  const lookups = useMemo(() => {
    const employeesById = Object.fromEntries((ws.resources.employees || []).map((e) => [e.id, e]));
    const brandsById = Object.fromEntries((ws.resources.brands || []).map((b) => [b.id, b]));
    const processesById = Object.fromEntries((ws.resources.processes || []).map((p) => [p.id, p]));
    const brandProcessesById = Object.fromEntries((ws.resources.brandProcesses || []).map((bp) => [bp.id, bp]));
    const podsById = Object.fromEntries((ws.resources.pods || []).map((p) => [p.id, p]));
    return { employeesById, brandsById, processesById, brandProcessesById, podsById };
  }, [ws.resources]);

  const uniqueConflicts = useMemo(() => deduplicateConflicts(ws.conflicts), [ws.conflicts]);

  const summary = useMemo(
    () =>
      ws.activeRoster
        ? computeConflictSummary(uniqueConflicts, ws.activeRoster.metrics, lookups.brandProcessesById)
        : null,
    [uniqueConflicts, ws.activeRoster, lookups.brandProcessesById]
  );

  const conflictTypes = useMemo(() => {
    const set = new Set(uniqueConflicts.map((c) => c.conflictType).filter(Boolean));
    return Array.from(set)
      .sort()
      .map((value) => ({ value, label: getConflictTypeLabel(value) }));
  }, [uniqueConflicts]);

  const filteredConflicts = useMemo(
    () => filterConflicts(uniqueConflicts, filters, lookups),
    [uniqueConflicts, filters, lookups]
  );

  const selectedIndex = useMemo(() => {
    if (!filteredConflicts.length) return -1;
    if (requestedConflictId) {
      const idx = filteredConflicts.findIndex((c) => c.id === requestedConflictId);
      if (idx >= 0) return idx;
    }
    return 0;
  }, [filteredConflicts, requestedConflictId]);

  const selectedConflict = selectedIndex >= 0 ? filteredConflicts[selectedIndex] : null;

  // Automatically sync URL conflictId to the first visible conflict so recommendations load immediately
  useEffect(() => {
    if (!requestedConflictId && selectedConflict?.id) {
      const next = new URLSearchParams(searchParams);
      next.set('conflictId', selectedConflict.id);
      setSearchParams(next, { replace: true });
    }
  }, [requestedConflictId, selectedConflict?.id, searchParams, setSearchParams]);

  const updateParams = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === null || v === undefined || v === '') next.delete(k);
      else next.set(k, String(v));
    });
    setSearchParams(next, { replace: true });
  };

  const handleSelectConflict = (conflictId) => {
    ws.invalidatePreview();
    ws.clearMessages();
    updateParams({ conflictId });
  };

  const viewLinks = useMemo(
    () =>
      buildRosterViewLinks({
        year,
        month,
        rosterId: ws.activeRoster?.id,
        conflict: selectedConflict,
        ...lookups,
      }),
    [year, month, ws.activeRoster?.id, selectedConflict, lookups]
  );

  const handleOpenScheduleEdit = (employeeId, date) => {
    const dayDoc = (ws.days || []).find((d) => d.employeeId === employeeId && d.date === date);
    if (!dayDoc) return;
    setEditTarget({
      employee: lookups.employeesById[employeeId] || { id: employeeId, fullName: employeeId },
      date,
      day: dayDoc,
    });
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-5 lg:px-7">
      {/* Page header */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-content">
            Conflict Resolution Center
          </h1>
          <p className="mt-1 text-[13.5px] text-content-secondary">
            Review, analyze and resolve roster conflicts to achieve a valid and publishable schedule.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <MonthSelector
            year={year}
            month={month}
            onChange={({ year: y, month: m }) =>
              updateParams({ year: y, month: m, rosterId: null, conflictId: null })
            }
          />
          <select
            aria-label="Select roster"
            value={ws.activeRoster?.id || ''}
            onChange={(e) => updateParams({ rosterId: e.target.value, conflictId: null })}
            disabled={ws.rosters.length === 0}
            className="h-9 min-w-[240px] max-w-xs rounded-md border border-border-strong bg-surface px-3 text-[13px] font-medium text-content shadow-xs focus:border-brand focus:outline-none disabled:opacity-50"
          >
            {ws.rosters.length === 0 ? (
              <option value="">No rosters for selected month</option>
            ) : (
              ws.rosters.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} (r{r.revision} · {r.lifecycleStatus} · {r.solverStatus} ·{' '}
                  {r.metrics?.coveragePercentage ?? '—'}%)
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {/* Feedback banners */}
      {ws.actionSuccess && (
        <div className="mb-3 flex items-center gap-2 rounded-md border border-[#b9dfd0] bg-brand-soft px-3 py-2 text-[12.5px] font-medium text-brand">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{ws.actionSuccess}</span>
        </div>
      )}
      {ws.actionError && (
        <div className="mb-3 flex items-center gap-2 rounded-md border border-[#f6d0d0] bg-[#fdecec] px-3 py-2 text-[12.5px] font-medium text-[#9b2c2c]">
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{ws.actionError}</span>
        </div>
      )}

      {/* 7 summary metrics */}
      <div className="mb-4">
        <ConflictSummaryMetrics summary={summary} loading={ws.loading} />
      </div>

      {/* Main body */}
      {ws.loading ? (
        <LoadingState message="Loading roster conflicts…" />
      ) : ws.error ? (
        <ErrorState title="Could not load conflicts" message={ws.error} onRetry={ws.refresh} />
      ) : !ws.activeRoster ? (
        <div className="rounded-lg border border-border bg-surface px-6 py-12 text-center">
          <h2 className="text-[15px] font-semibold text-content">No roster found for this month</h2>
          <p className="mt-1 text-[13px] text-content-secondary">
            Generate a roster from Operations Overview or the Monthly Roster Planner to inspect conflicts.
          </p>
          <Link
            to={`/app/rosters?year=${year}&month=${month}`}
            className="mt-4 inline-flex h-9 items-center rounded-md bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-hover"
          >
            Go to Roster Planner
          </Link>
        </div>
      ) : uniqueConflicts.length === 0 ? (
        <div className="rounded-lg border border-[#b9dfd0] bg-[#eef7f3] px-6 py-10 text-center">
          <CheckCircle2 className="mx-auto h-7 w-7 text-[#16803d]" aria-hidden="true" />
          <h2 className="mt-2 text-[15px] font-semibold text-brand">No conflicts detected.</h2>
          <p className="mt-1 text-[13px] text-content-secondary">
            The selected roster has no currently detected scheduling violations.
          </p>
          <Link
            to={viewLinks.company}
            className="mt-4 inline-flex h-9 items-center rounded-md bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-hover"
          >
            Open Roster Planner
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left column (~30%): Conflict navigation */}
          <div data-tour="conflict-queue" className="lg:col-span-4 xl:col-span-3">
            <ConflictNavigationPanel
              filteredConflicts={filteredConflicts}
              totalConflicts={uniqueConflicts.length}
              selectedId={selectedConflict?.id || null}
              onSelect={handleSelectConflict}
              filters={filters}
              onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
              onClearFilters={() => setFilters(DEFAULT_FILTERS)}
              conflictTypes={conflictTypes}
              resources={ws.resources}
              lookups={lookups}
            />
          </div>

          {/* Center column (~42%): Conflict details, Impact analysis, Current coverage */}
          <div className="space-y-4 lg:col-span-8 xl:col-span-6">
            {selectedConflict ? (
              <>
                <ConflictDetailsPanel
                  conflict={selectedConflict}
                  index={selectedIndex}
                  total={filteredConflicts.length}
                  onPrev={() =>
                    selectedIndex > 0 && handleSelectConflict(filteredConflicts[selectedIndex - 1].id)
                  }
                  onNext={() =>
                    selectedIndex < filteredConflicts.length - 1 &&
                    handleSelectConflict(filteredConflicts[selectedIndex + 1].id)
                  }
                  lookups={lookups}
                />
                <ConflictImpactPanel
                  conflict={selectedConflict}
                  rosterMetrics={ws.activeRoster.metrics}
                  preview={ws.preview}
                  lookups={lookups}
                />
                <ConflictCoveragePanel
                  conflict={selectedConflict}
                  coverage={ws.coverage}
                  days={ws.days}
                  lookups={lookups}
                />
              </>
            ) : (
              <div className="rounded-lg border border-border bg-surface p-8 text-center text-[13px] text-content-secondary">
                Select a conflict from the left panel to inspect details and resolution options.
              </div>
            )}
          </div>

          {/* Right column (~28%): Resolution workspace */}
          <div data-tour="resolution-preview" className="lg:col-span-12 xl:col-span-3">
            <ResolutionWorkspace
              conflict={selectedConflict}
              activeRoster={ws.activeRoster}
              recommendations={ws.recommendations}
              recLoading={ws.recLoading}
              recError={ws.recError}
              onRetryRecommendations={ws.retryRecommendations}
              preview={ws.preview}
              previewSignature={ws.previewSignature}
              previewLoading={ws.previewLoading}
              previewError={ws.previewError}
              onInvalidatePreview={ws.invalidatePreview}
              onPreview={ws.runPreview}
              applying={ws.applying}
              onApply={ws.applyResolution}
              onRevalidate={ws.revalidate}
              onOpenScheduleEdit={handleOpenScheduleEdit}
              viewLinks={viewLinks}
            />
          </div>
        </div>
      )}

      {/* Reused ScheduleEditDialog for Adjust schedule tab */}
      {editTarget && (
        <ScheduleEditDialog
          open={Boolean(editTarget)}
          onClose={() => setEditTarget(null)}
          roster={ws.activeRoster}
          employee={editTarget.employee}
          date={editTarget.date}
          day={editTarget.day}
          resources={ws.resources}
          onApplied={async () => {
            setEditTarget(null);
            await ws.refresh();
          }}
        />
      )}
    </div>
  );
}
