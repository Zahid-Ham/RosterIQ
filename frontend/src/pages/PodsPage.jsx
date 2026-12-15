import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { emitTourEvent } from '../guided-experience/tourEvents.js';
import { TOUR_EVENTS } from '../guided-experience/constants.js';
import { Plus } from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { AllocationFormDialog } from '../components/allocations/AllocationFormDialog.jsx';
import { PodDirectoryMetrics } from '../components/pods/PodDirectoryMetrics.jsx';
import { PodDirectoryPanel } from '../components/pods/PodDirectoryPanel.jsx';
import { PodProfileWorkspace } from '../components/pods/PodProfileWorkspace.jsx';
import { PodFormDialog } from '../components/pods/PodFormDialog.jsx';
import { usePodManagement } from '../hooks/usePodManagement.js';
import { allocationsApi, podsApi } from '../services/resources.js';
import { computePodDirectoryMetrics, filterPods } from '../utils/podManagementUtils.js';

const DEFAULT_FILTERS = { search: '', status: 'all' };

export function PodsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedPodId = searchParams.get('podId') || null;
  const activeTab = searchParams.get('tab') || 'overview';

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [feedback, setFeedback] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [podModalOpen, setPodModalOpen] = useState(false);
  const [editingPod, setEditingPod] = useState(null);
  const [allocModalOpen, setAllocModalOpen] = useState(false);
  const [archivingAlloc, setArchivingAlloc] = useState(null);
  const [archiveBusy, setArchiveBusy] = useState(false);

  const data = usePodManagement();

  const lookups = useMemo(() => {
    const employeesById = Object.fromEntries((data.employees || []).map((e) => [e.id, e]));
    const brandsById = Object.fromEntries((data.brands || []).map((b) => [b.id, b]));
    const processesById = Object.fromEntries((data.processes || []).map((p) => [p.id, p]));
    const brandProcessesById = Object.fromEntries((data.brandProcesses || []).map((bp) => [bp.id, bp]));
    const podsById = Object.fromEntries((data.pods || []).map((p) => [p.id, p]));
    return { employeesById, brandsById, processesById, brandProcessesById, podsById };
  }, [data.employees, data.brands, data.processes, data.brandProcesses, data.pods]);

  const metrics = useMemo(
    () =>
      data.loading || data.error
        ? null
        : computePodDirectoryMetrics({
            pods: data.pods,
            employees: data.employees,
            brands: data.brands,
            brandProcesses: data.brandProcesses,
            allocations: data.allocations,
          }),
    [data.loading, data.error, data.pods, data.employees, data.brands, data.brandProcesses, data.allocations]
  );

  const filteredPods = useMemo(
    () => filterPods(data.pods, filters, lookups.employeesById),
    [data.pods, filters, lookups.employeesById]
  );

  const selectedPod = useMemo(() => {
    if (requestedPodId) {
      const exact = (data.pods || []).find((p) => p.id === requestedPodId);
      if (exact) return exact;
    }
    return filteredPods[0] || null;
  }, [requestedPodId, data.pods, filteredPods]);

  useEffect(() => {
    if (activeTab === 'history' && selectedPod?.id) {
      data.loadAuditForPod(selectedPod.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, selectedPod?.id]);

  const updateParams = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === null || v === undefined || v === '') next.delete(k);
      else next.set(k, String(v));
    });
    setSearchParams(next, { replace: true });
  };

  const handleSavePod = async (payload, target) => {
    setActionError(null);
    if (target) {
      await podsApi.update(target.id, payload);
      setFeedback(`Updated pod ${payload.name}.`);
    } else {
      const created = await podsApi.create(payload);
      setFeedback(`Created pod ${payload.name}.`);
      if (created?.id) updateParams({ podId: created.id, tab: 'overview' });
    }
    await data.refresh();
  };

  const handleCreateAllocation = async (payload) => {
    setActionError(null);
    await allocationsApi.create(payload);
    setFeedback('Allocation created.');
    await data.refresh();
  };

  const handleArchiveAllocation = async () => {
    if (!archivingAlloc) return;
    setArchiveBusy(true);
    setActionError(null);
    try {
      await allocationsApi.remove(archivingAlloc.id);
      setFeedback('Allocation archived.');
      setArchivingAlloc(null);
      await data.refresh();
    } catch (err) {
      setActionError(err?.message || 'Unable to archive allocation.');
      setArchivingAlloc(null);
    } finally {
      setArchiveBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-5 lg:px-7">
      {/* Header */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-content">
            Pods &amp; Resource Allocations Management
          </h1>
          <p className="mt-1 text-[13.5px] text-content-secondary">
            Manage organizational pods, team composition and employee-to-brand-process allocations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingPod(null);
              setPodModalOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand px-3.5 text-[13px] font-semibold text-white hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add pod
          </button>
          <button
            type="button"
            onClick={() => setAllocModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-[13px] font-medium text-content hover:bg-surface-muted"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create allocation
          </button>
        </div>
      </div>

      {/* Feedback */}
      {feedback && (
        <div role="status" className="mb-3 flex items-center justify-between rounded-md border border-[#b9dfd0] bg-brand-soft px-3 py-2 text-[12.5px] font-medium text-brand">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}
      {actionError && (
        <div role="alert" className="mb-3 flex items-center justify-between rounded-md border border-[#f6d0d0] bg-[#fdecec] px-3 py-2 text-[12.5px] font-medium text-[#9b2c2c]">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* 5 summary KPIs */}
      <div className="mb-4">
        <PodDirectoryMetrics metrics={metrics} loading={data.loading} />
      </div>

      {/* Main body */}
      {data.loading ? (
        <LoadingState message="Loading pods and allocations…" />
      ) : data.error ? (
        <ErrorState title="Could not load pods" message={data.error} onRetry={data.refresh} />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div data-tour="pod-directory" className="xl:col-span-4">
            <PodDirectoryPanel
              filteredPods={filteredPods}
              filters={filters}
              onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
              onClearFilters={() => setFilters(DEFAULT_FILTERS)}
              employees={data.employees}
              brands={data.brands}
              employeesById={lookups.employeesById}
              selectedId={selectedPod?.id || null}
              onSelect={(id) => {
                updateParams({ podId: id });
                emitTourEvent(TOUR_EVENTS.POD_SELECTED, { podId: id });
              }}
            />
          </div>
          <div data-tour="pod-workspace" className="xl:col-span-8">
            <PodProfileWorkspace
              pod={selectedPod}
              activeTab={activeTab}
              onTabChange={(tab) => updateParams({ tab, podId: selectedPod?.id || null })}
              employees={data.employees}
              brands={data.brands}
              brandProcesses={data.brandProcesses}
              allocations={data.allocations}
              lookups={lookups}
              auditEvents={data.auditEvents}
              auditLoading={data.auditLoading}
              onEditPod={(p) => {
                setEditingPod(p);
                setPodModalOpen(true);
              }}
              onAddAllocation={() => setAllocModalOpen(true)}
              onArchiveAllocation={(a) => setArchivingAlloc(a)}
            />
          </div>
        </div>
      )}

      <PodFormDialog
        open={podModalOpen}
        editing={editingPod}
        employees={data.employees}
        onClose={() => setPodModalOpen(false)}
        onSave={handleSavePod}
      />

      <AllocationFormDialog
        open={allocModalOpen}
        employees={data.employees}
        brandProcesses={data.brandProcesses}
        brandsById={lookups.brandsById}
        processesById={lookups.processesById}
        podsById={lookups.podsById}
        onClose={() => setAllocModalOpen(false)}
        onSave={handleCreateAllocation}
      />

      <ConfirmDialog
        open={Boolean(archivingAlloc)}
        title="Archive allocation"
        message={
          archivingAlloc
            ? `Archive this ${archivingAlloc.allocationType} allocation? Historical roster assignments will be preserved.`
            : ''
        }
        confirmLabel="Archive"
        loading={archiveBusy}
        onConfirm={handleArchiveAllocation}
        onCancel={() => setArchivingAlloc(null)}
      />
    </div>
  );
}
