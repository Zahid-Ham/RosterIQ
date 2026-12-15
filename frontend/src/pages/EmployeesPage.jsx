import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { emitTourEvent } from '../guided-experience/tourEvents.js';
import { TOUR_EVENTS } from '../guided-experience/constants.js';
import { Plus } from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { EmployeeDirectoryMetrics } from '../components/employees/EmployeeDirectoryMetrics.jsx';
import { EmployeeDirectoryPanel } from '../components/employees/EmployeeDirectoryPanel.jsx';
import { EmployeeFormDialog } from '../components/employees/EmployeeFormDialog.jsx';
import { EmployeeProfileWorkspace } from '../components/employees/EmployeeProfileWorkspace.jsx';
import { useEmployeeManagement } from '../hooks/useEmployeeManagement.js';
import { employeesApi } from '../services/resources.js';
import {
  computeEmployeeDirectoryMetrics,
  filterEmployees,
  sortEmployees,
} from '../utils/employeeManagementUtils.js';

const DEFAULT_FILTERS = { search: '', podId: '', status: 'active', role: '' };
const PAGE_SIZE = 10;

export function EmployeesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedEmployeeId = searchParams.get('employeeId') || null;
  const activeTab = searchParams.get('tab') || 'profile';
  const year = Number(searchParams.get('year')) || 2026;
  const month = Number(searchParams.get('month')) || 12;

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortKey, setSortKey] = useState('employeeCode');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);

  const [feedback, setFeedback] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [archiveBusy, setArchiveBusy] = useState(false);

  const data = useEmployeeManagement(year, month);

  const lookups = useMemo(() => {
    const podsById = Object.fromEntries((data.pods || []).map((p) => [p.id, p]));
    const employeesById = Object.fromEntries((data.employees || []).map((e) => [e.id, e]));
    const brandsById = Object.fromEntries((data.brands || []).map((b) => [b.id, b]));
    const processesById = Object.fromEntries((data.processes || []).map((p) => [p.id, p]));
    const brandProcessesById = Object.fromEntries((data.brandProcesses || []).map((bp) => [bp.id, bp]));
    const calendarsById = Object.fromEntries((data.calendars || []).map((c) => [c.id, c]));
    return { podsById, employeesById, brandsById, processesById, brandProcessesById, calendarsById };
  }, [data.pods, data.employees, data.brands, data.processes, data.brandProcesses, data.calendars]);

  const metrics = useMemo(
    () =>
      data.loading || data.error
        ? null
        : computeEmployeeDirectoryMetrics({
            employees: data.employees,
            allocations: data.allocations,
            absences: data.absences,
            year,
            month,
          }),
    [data.loading, data.error, data.employees, data.allocations, data.absences, year, month]
  );

  const roles = useMemo(
    () => Array.from(new Set((data.employees || []).map((e) => e.designation).filter(Boolean))).sort(),
    [data.employees]
  );

  const filteredEmployees = useMemo(() => {
    const filtered = filterEmployees(data.employees, filters, lookups.podsById);
    return sortEmployees(filtered, sortKey, sortDir, lookups.podsById);
  }, [data.employees, filters, sortKey, sortDir, lookups.podsById]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredEmployees.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selectedEmployee = useMemo(() => {
    if (requestedEmployeeId) {
      const exact = (data.employees || []).find((e) => e.id === requestedEmployeeId);
      if (exact) return exact;
    }
    return filteredEmployees[0] || null;
  }, [requestedEmployeeId, data.employees, filteredEmployees]);

  // Fetch audit events lazily only when the History tab is opened
  useEffect(() => {
    if (activeTab === 'history' && selectedEmployee?.id) {
      data.loadAuditForEmployee(selectedEmployee.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, selectedEmployee?.id]);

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

  const handleSave = async (payload, target) => {
    setActionError(null);
    if (target) {
      await employeesApi.update(target.id, payload);
      setFeedback(`Updated employee ${payload.fullName}.`);
    } else {
      const created = await employeesApi.create(payload);
      setFeedback(`Created employee ${payload.fullName}.`);
      if (created?.id) updateParams({ employeeId: created.id, tab: 'profile' });
    }
    await data.refresh();
  };

  const handleArchive = async () => {
    if (!archiving) return;
    setArchiveBusy(true);
    setActionError(null);
    try {
      await employeesApi.remove(archiving.id);
      setFeedback(`Archived employee ${archiving.fullName}.`);
      setArchiving(null);
      await data.refresh();
    } catch (err) {
      setActionError(err?.message || 'Unable to archive employee.');
      setArchiving(null);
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
            Employee Management
          </h1>
          <p className="mt-1 text-[13.5px] text-content-secondary">
            Manage employee profiles, allocations, capacity and scheduling preferences.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md bg-brand px-3.5 text-[13px] font-semibold text-white hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add employee
        </button>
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
        <EmployeeDirectoryMetrics metrics={metrics} loading={data.loading} />
      </div>

      {/* Main content */}
      {data.loading ? (
        <LoadingState message="Loading employees…" />
      ) : data.error ? (
        <ErrorState title="Could not load employees" message={data.error} onRetry={data.refresh} />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div data-tour="employee-directory" className="xl:col-span-5">
            <EmployeeDirectoryPanel
              filteredEmployees={filteredEmployees}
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
              roles={roles}
              onLeaveEmployeeIds={metrics?.onLeaveEmployeeIds}
              selectedId={selectedEmployee?.id || null}
              onSelect={(id) => {
                updateParams({ employeeId: id });
                emitTourEvent(TOUR_EVENTS.EMPLOYEE_SELECTED, { employeeId: id });
              }}
            />
          </div>
          <div data-tour="employee-capacity" className="xl:col-span-7">
            <EmployeeProfileWorkspace
              employee={selectedEmployee}
              activeTab={activeTab}
              onTabChange={(tab) => updateParams({ tab, employeeId: selectedEmployee?.id || null })}
              year={year}
              month={month}
              lookups={lookups}
              allocations={data.allocations}
              absences={data.absences}
              activeRoster={data.activeRoster}
              rosterDays={data.rosterDays}
              auditEvents={data.auditEvents}
              auditLoading={data.auditLoading}
              onEdit={(emp) => {
                setEditing(emp);
                setModalOpen(true);
              }}
              onArchive={(emp) => setArchiving(emp)}
            />
          </div>
        </div>
      )}

      <EmployeeFormDialog
        open={modalOpen}
        editing={editing}
        pods={data.pods}
        calendars={data.calendars}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={Boolean(archiving)}
        title="Archive employee"
        message={
          archiving
            ? `Archive ${archiving.fullName} (${archiving.employeeCode})? Historical rosters and audit records will be preserved.`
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
