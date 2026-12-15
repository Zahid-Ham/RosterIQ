import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { emitTourEvent } from '../guided-experience/tourEvents.js';
import { TOUR_EVENTS } from '../guided-experience/constants.js';
import { Plus } from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { BrandDirectoryMetrics } from '../components/brands/BrandDirectoryMetrics.jsx';
import { BrandDirectoryPanel } from '../components/brands/BrandDirectoryPanel.jsx';
import { BrandProfileWorkspace } from '../components/brands/BrandProfileWorkspace.jsx';
import {
  BrandFormDialog,
  BrandProcessFormDialog,
  ProcessFormDialog,
} from '../components/brands/BrandDialogs.jsx';
import { useBrandManagement } from '../hooks/useBrandManagement.js';
import { brandProcessesApi, brandsApi, processesApi } from '../services/resources.js';
import {
  computeBrandDirectoryMetrics,
  filterBrands,
  sortBrands,
} from '../utils/brandManagementUtils.js';

const DEFAULT_FILTERS = { search: '', podId: '', status: 'active' };
const PAGE_SIZE = 10;

export function BrandsProcessesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedBrandId = searchParams.get('brandId') || null;
  const activeTab = searchParams.get('tab') || 'overview';

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortKey, setSortKey] = useState('brandCode');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);

  const [feedback, setFeedback] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState(null);
  const [processModalOpen, setProcessModalOpen] = useState(false);
  const [bpModalOpen, setBpModalOpen] = useState(false);
  const [editingBp, setEditingBp] = useState(null);
  const [archivingBrand, setArchivingBrand] = useState(null);
  const [archiveBusy, setArchiveBusy] = useState(false);

  const data = useBrandManagement();

  const lookups = useMemo(() => {
    const podsById = Object.fromEntries((data.pods || []).map((p) => [p.id, p]));
    const processesById = Object.fromEntries((data.processes || []).map((p) => [p.id, p]));
    const calendarsById = Object.fromEntries((data.calendars || []).map((c) => [c.id, c]));
    const employeesById = Object.fromEntries((data.employees || []).map((e) => [e.id, e]));
    return { podsById, processesById, calendarsById, employeesById };
  }, [data.pods, data.processes, data.calendars, data.employees]);

  const activeProcCountByBrand = useMemo(() => {
    const map = {};
    for (const bp of data.brandProcesses || []) {
      if (bp.active !== false) map[bp.brandId] = (map[bp.brandId] || 0) + 1;
    }
    return map;
  }, [data.brandProcesses]);

  const metrics = useMemo(
    () =>
      data.loading || data.error
        ? null
        : computeBrandDirectoryMetrics({
            brands: data.brands,
            processes: data.processes,
            brandProcesses: data.brandProcesses,
            calendars: data.calendars,
          }),
    [data.loading, data.error, data.brands, data.processes, data.brandProcesses, data.calendars]
  );

  const filteredBrands = useMemo(() => {
    const filtered = filterBrands(data.brands, filters, lookups.podsById);
    return sortBrands(filtered, sortKey, sortDir, lookups.podsById, activeProcCountByBrand);
  }, [data.brands, filters, sortKey, sortDir, lookups.podsById, activeProcCountByBrand]);

  const totalPages = Math.max(1, Math.ceil(filteredBrands.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredBrands.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selectedBrand = useMemo(() => {
    if (requestedBrandId) {
      const exact = (data.brands || []).find((b) => b.id === requestedBrandId);
      if (exact) return exact;
    }
    return filteredBrands[0] || null;
  }, [requestedBrandId, data.brands, filteredBrands]);

  useEffect(() => {
    if (activeTab === 'history' && selectedBrand?.id) {
      const bpIds = (data.brandProcesses || [])
        .filter((bp) => bp.brandId === selectedBrand.id)
        .map((bp) => bp.id);
      data.loadAuditForBrand(selectedBrand.id, bpIds);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, selectedBrand?.id]);

  const updateParams = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === null || v === undefined || v === '') next.delete(k);
      else next.set(k, String(v));
    });
    setSearchParams(next, { replace: true });
  };

  const handleSort = (col) => {
    if (sortKey === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(col);
      setSortDir('asc');
    }
  };

  const handleSaveBrand = async (payload, target) => {
    setActionError(null);
    if (target) {
      await brandsApi.update(target.id, payload);
      setFeedback(`Updated brand ${payload.name}.`);
    } else {
      const created = await brandsApi.create(payload);
      setFeedback(`Created brand ${payload.name}.`);
      if (created?.id) updateParams({ brandId: created.id, tab: 'overview' });
    }
    await data.refresh();
  };

  const handleCreateProcess = async (payload) => {
    setActionError(null);
    await processesApi.create(payload);
    setFeedback(`Created global process ${payload.name} (${payload.code}).`);
    await data.refresh();
  };

  const handleSaveBrandProcess = async (payload, target) => {
    setActionError(null);
    if (target) {
      await brandProcessesApi.update(target.id, payload);
      setFeedback('Updated brand-process configuration.');
    } else {
      await brandProcessesApi.create(payload);
      setFeedback('Added process to brand.');
    }
    await data.refresh();
  };

  const handleArchiveBrand = async () => {
    if (!archivingBrand) return;
    setArchiveBusy(true);
    setActionError(null);
    try {
      await brandsApi.remove(archivingBrand.id);
      setFeedback(`Archived brand ${archivingBrand.name}.`);
      setArchivingBrand(null);
      await data.refresh();
    } catch (err) {
      setActionError(err?.message || 'Unable to archive brand.');
      setArchivingBrand(null);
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
            Brands &amp; Processes Management
          </h1>
          <p className="mt-1 text-[13.5px] text-content-secondary">
            Configure brands, their processes, staffing requirements and operating rules.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingBrand(null);
              setBrandModalOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand px-3.5 text-[13px] font-semibold text-white hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add brand
          </button>
          <button
            type="button"
            onClick={() => setProcessModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-[13px] font-medium text-content hover:bg-surface-muted"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add process
          </button>
        </div>
      </div>

      {/* Feedback */}
      {feedback && (
        <div
          role="status"
          className="mb-3 flex items-center justify-between rounded-md border border-[#b9dfd0] bg-brand-soft px-3 py-2 text-[12.5px] font-medium text-brand"
        >
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}
      {actionError && (
        <div
          role="alert"
          className="mb-3 flex items-center justify-between rounded-md border border-[#f6d0d0] bg-[#fdecec] px-3 py-2 text-[12.5px] font-medium text-[#9b2c2c]"
        >
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* 5 summary KPIs */}
      <div className="mb-4">
        <BrandDirectoryMetrics metrics={metrics} loading={data.loading} />
      </div>

      {/* Main content */}
      {data.loading ? (
        <LoadingState message="Loading brands and processes…" />
      ) : data.error ? (
        <ErrorState
          title="Could not load brands and processes"
          message={data.error}
          onRetry={data.refresh}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div data-tour="brand-directory" className="xl:col-span-4">
            <BrandDirectoryPanel
              filteredBrands={filteredBrands}
              pageItems={pageItems}
              page={safePage}
              pageSize={PAGE_SIZE}
              totalPages={totalPages}
              onPageChange={setPage}
              filters={filters}
              onFilterChange={(patch) => {
                setFilters((prev) => ({ ...prev, ...patch }));
                setPage(1);
              }}
              onClearFilters={() => {
                setFilters(DEFAULT_FILTERS);
                setPage(1);
              }}
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={handleSort}
              pods={data.pods}
              podsById={lookups.podsById}
              activeProcCountByBrand={activeProcCountByBrand}
              selectedId={selectedBrand?.id || null}
              onSelect={(id) => {
                updateParams({ brandId: id });
                emitTourEvent(TOUR_EVENTS.BRAND_SELECTED, { brandId: id });
              }}
            />
          </div>
          <div data-tour="brand-process-config" className="xl:col-span-8">
            <BrandProfileWorkspace
              brand={selectedBrand}
              activeTab={activeTab}
              onTabChange={(tab) => updateParams({ tab, brandId: selectedBrand?.id || null })}
              lookups={lookups}
              brandProcesses={data.brandProcesses}
              allocations={data.allocations}
              auditEvents={data.auditEvents}
              auditLoading={data.auditLoading}
              onEditBrand={(b) => {
                setEditingBrand(b);
                setBrandModalOpen(true);
              }}
              onArchiveBrand={(b) => setArchivingBrand(b)}
              onAddProcessToBrand={() => {
                setEditingBp(null);
                setBpModalOpen(true);
              }}
              onEditBrandProcess={(bp) => {
                setEditingBp(bp);
                setBpModalOpen(true);
              }}
            />
          </div>
        </div>
      )}

      <BrandFormDialog
        open={brandModalOpen}
        editing={editingBrand}
        pods={data.pods}
        calendars={data.calendars}
        onClose={() => setBrandModalOpen(false)}
        onSave={handleSaveBrand}
      />

      <ProcessFormDialog
        open={processModalOpen}
        onClose={() => setProcessModalOpen(false)}
        onSave={handleCreateProcess}
      />

      <BrandProcessFormDialog
        open={bpModalOpen}
        brand={selectedBrand}
        editing={editingBp}
        processes={data.processes}
        calendars={data.calendars}
        onClose={() => setBpModalOpen(false)}
        onSave={handleSaveBrandProcess}
      />

      <ConfirmDialog
        open={Boolean(archivingBrand)}
        title="Archive brand"
        message={
          archivingBrand
            ? `Archive ${archivingBrand.name} (${archivingBrand.brandCode})? Historical roster records will be preserved.`
            : ''
        }
        confirmLabel="Archive"
        loading={archiveBusy}
        onConfirm={handleArchiveBrand}
        onCancel={() => setArchivingBrand(null)}
      />
    </div>
  );
}
