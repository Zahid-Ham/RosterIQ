import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, X } from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { AllocationFormDialog } from '../components/allocations/AllocationFormDialog.jsx';
import { AllocationTable } from '../components/allocations/AllocationTable.jsx';
import { PodDirectoryMetrics } from '../components/pods/PodDirectoryMetrics.jsx';
import { usePodManagement } from '../hooks/usePodManagement.js';
import { allocationsApi } from '../services/resources.js';
import {
  computePodDirectoryMetrics,
  filterAllocations,
} from '../utils/podManagementUtils.js';

export function AllocationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [employeeId, setEmployeeId] = useState(searchParams.get('employeeId') || '');
  const [brandId, setBrandId] = useState(searchParams.get('brandId') || '');
  const [processId, setProcessId] = useState('');
  const [role, setRole] = useState(searchParams.get('role') || '');
  const [status, setStatus] = useState('effective');
  const [crossPod, setCrossPod] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [archiving, setArchiving] = useState(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [actionError, setActionError] = useState(null);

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

  const filtered = useMemo(
    () =>
      filterAllocations(
        data.allocations,
        { search, employeeId, brandId, processId, role, status, crossPod },
        lookups
      ),
    [data.allocations, search, employeeId, brandId, processId, role, status, crossPod, lookups]
  );

  const hasFilters = Boolean(
    search || employeeId || brandId || processId || role || status !== 'effective' || crossPod !== 'all'
  );

  const clearFilters = () => {
    setSearch('');
    setEmployeeId('');
    setBrandId('');
    setProcessId('');
    setRole('');
    setStatus('effective');
    setCrossPod('all');
    setSearchParams({}, { replace: true });
  };

  const handleCreate = async (payload) => {
    setActionError(null);
    await allocationsApi.create(payload);
    setFeedback('Allocation created.');
    await data.refresh();
  };

  const handleArchive = async () => {
    if (!archiving) return;
    setArchiveBusy(true);
    setActionError(null);
    try {
      await allocationsApi.remove(archiving.id);
      setFeedback('Allocation archived.');
      setArchiving(null);
      await data.refresh();
    } catch (err) {
      setActionError(err?.message || 'Unable to archive allocation.');
      setArchiving(null);
    } finally {
      setArchiveBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-5 lg:px-7">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-content">
            Resource Allocations
          </h1>
          <p className="mt-1 text-[13.5px] text-content-secondary">
            Manage employee responsibilities across brands, processes and organizational pods.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-brand px-3.5 text-[13px] font-semibold text-white hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create allocation
        </button>
      </div>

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

      <div className="mb-4">
        <PodDirectoryMetrics metrics={metrics} loading={data.loading} />
      </div>

      {data.loading ? (
        <LoadingState message="Loading allocations…" />
      ) : data.error ? (
        <ErrorState title="Could not load allocations" message={data.error} onRetry={data.refresh} />
      ) : (
        <section className="rounded-lg border border-border bg-surface p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-content-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee, brand, or process..."
                aria-label="Search allocations"
                className="h-8 w-full rounded-md border border-border bg-surface pl-8 pr-2.5 text-[12px] text-content focus:border-brand focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter by employee"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content"
            >
              <option value="">All employees</option>
              {data.employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} ({e.employeeCode})
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by brand"
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
              className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content"
            >
              <option value="">All brands</option>
              {data.brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by process"
              value={processId}
              onChange={(e) => setProcessId(e.target.value)}
              className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content"
            >
              <option value="">All processes</option>
              {data.processes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content"
            >
              <option value="">All roles</option>
              <option value="primary">Primary</option>
              <option value="backup">Backup</option>
            </select>
            <select
              aria-label="Filter by scope"
              value={crossPod}
              onChange={(e) => setCrossPod(e.target.value)}
              className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content"
            >
              <option value="all">All scopes</option>
              <option value="internal">Internal only</option>
              <option value="cross_pod">Cross-pod only</option>
            </select>
            <select
              aria-label="Filter by effective status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-content"
            >
              <option value="all">All statuses</option>
              <option value="effective">Effective</option>
              <option value="upcoming">Upcoming</option>
              <option value="expired">Expired</option>
              <option value="inactive">Inactive</option>
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[11.5px] font-medium text-brand hover:bg-brand-soft"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>

          <div className="mb-2 text-[12px] text-content-secondary">
            Showing <strong className="text-content">{filtered.length}</strong> allocation(s)
          </div>
          <div data-tour="allocation-table">
            <AllocationTable rows={filtered} lookups={lookups} onArchive={(a) => setArchiving(a)} />
          </div>
        </section>
      )}

      <AllocationFormDialog
        open={modalOpen}
        employees={data.employees}
        brandProcesses={data.brandProcesses}
        brandsById={lookups.brandsById}
        processesById={lookups.processesById}
        podsById={lookups.podsById}
        onClose={() => setModalOpen(false)}
        onSave={handleCreate}
      />

      <ConfirmDialog
        open={Boolean(archiving)}
        title="Archive allocation"
        message={
          archiving
            ? `Archive this ${archiving.allocationType} allocation? Historical roster assignments will be preserved.`
            : ''
        }
        confirmLabel="Archive"
        loading={archiveBusy}
        onConfirm={handleArchive}
        onCancel={() => setArchiving(null)}
      />
    </div>
  );
}
