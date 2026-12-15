import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { emitTourEvent } from '../guided-experience/tourEvents.js';
import { TOUR_EVENTS } from '../guided-experience/constants.js';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { MonthSelector } from '../components/dashboard/MonthSelector.jsx';
import { AvailabilityDirectoryMetrics } from '../components/availability/AvailabilityDirectoryMetrics.jsx';
import { AvailabilityEmployeeDirectory } from '../components/availability/AvailabilityEmployeeDirectory.jsx';
import { EmployeeAvailabilityWorkspace } from '../components/availability/EmployeeAvailabilityWorkspace.jsx';
import { AbsenceFormDialog } from '../components/availability/AbsenceFormDialog.jsx';
import { useAvailabilityManagement } from '../hooks/useAvailabilityManagement.js';
import { absencesApi } from '../services/resources.js';
import { filterEmployees } from '../utils/employeeManagementUtils.js';
import {
  computeAvailabilityDirectoryMetrics,
  shiftMonth,
} from '../utils/availabilityManagementUtils.js';

const DEFAULT_FILTERS = { search: '', podId: '', status: 'active', role: '' };
const PAGE_SIZE = 10;

export function AvailabilityPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const year = Number(searchParams.get('year')) || 2026;
  const month = Number(searchParams.get('month')) || 12;
  const requestedEmployeeId = searchParams.get('employeeId') || null;
  const activeTab = searchParams.get('tab') || 'overview';

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [dialogState, setDialogState] = useState({
    open: false,
    mode: 'absence',
    employeeId: '',
    date: `${year}-${String(month).padStart(2, '0')}-20`,
  });

  const data = useAvailabilityManagement(year, month);

  const lookups = useMemo(() => {
    const podsById = Object.fromEntries((data.pods || []).map((p) => [p.id, p]));
    const employeesById = Object.fromEntries((data.employees || []).map((e) => [e.id, e]));
    return { podsById, employeesById };
  }, [data.pods, data.employees]);

  const monthLabel = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const shortMonth = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-US', {
    month: 'short',
    timeZone: 'UTC',
  });

  const metrics = useMemo(
    () =>
      data.loading || data.error
        ? null
        : computeAvailabilityDirectoryMetrics({
            employees: data.employees,
            absences: data.absences,
            holidays: data.holidays,
            year,
            month,
          }),
    [data.loading, data.error, data.employees, data.absences, data.holidays, year, month]
  );

  const roles = useMemo(
    () => Array.from(new Set((data.employees || []).map((e) => e.designation).filter(Boolean))).sort(),
    [data.employees]
  );

  const filteredEmployees = useMemo(
    () => filterEmployees(data.employees, filters, lookups.podsById),
    [data.employees, filters, lookups.podsById]
  );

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

  const handleShiftMonth = (delta) => {
    const next = shiftMonth(year, month, delta);
    updateParams({ year: next.year, month: next.month });
  };

  const handleSaveRecord = async (payload) => {
    setActionError(null);
    await absencesApi.create(payload);
    emitTourEvent(TOUR_EVENTS.ABSENCE_CREATED, { absence: payload });
    setFeedback(`Saved ${payload.absenceType.replace('_', '-')} record (${payload.startDate} → ${payload.endDate}).`);
    await data.refresh();
  };

  const handleChangeStatus = async (ab, nextStatus) => {
    setActionError(null);
    try {
      await absencesApi.update(ab.id, { status: nextStatus });
      setFeedback(`Updated record status to ${nextStatus}.`);
      await data.refresh();
    } catch (err) {
      setActionError(err?.message || 'Unable to update status.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-5 lg:px-7">
      {/* Header */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-content">
            Leave &amp; Availability Management
          </h1>
          <p className="mt-1 text-[13.5px] text-content-secondary">
            Manage approved leaves, comp-offs and employee unavailability for accurate roster planning.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleShiftMonth(-1)}
              aria-label="Previous month"
              className="flex h-9 w-8 items-center justify-center rounded-md border border-border-strong bg-surface text-content-secondary hover:bg-surface-muted"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <MonthSelector
              year={year}
              month={month}
              onChange={({ year: y, month: m }) => updateParams({ year: y, month: m })}
            />
            <button
              type="button"
              onClick={() => handleShiftMonth(1)}
              aria-label="Next month"
              className="flex h-9 w-8 items-center justify-center rounded-md border border-border-strong bg-surface text-content-secondary hover:bg-surface-muted"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            data-tour="availability-add-absence"
            onClick={() =>
              setDialogState({
                open: true,
                mode: 'absence',
                employeeId: selectedEmployee?.id || '',
                date: `${year}-${String(month).padStart(2, '0')}-20`,
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand px-3.5 text-[13px] font-semibold text-white hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add absence
          </button>
          <button
            type="button"
            data-tour="availability-add-absence"
            onClick={() =>
              setDialogState({
                open: true,
                mode: 'unavailability',
                employeeId: selectedEmployee?.id || '',
                date: `${year}-${String(month).padStart(2, '0')}-20`,
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-[13px] font-medium text-content hover:bg-surface-muted"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add unavailability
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

      {/* 5 KPIs */}
      <div className="mb-4">
        <AvailabilityDirectoryMetrics metrics={metrics} monthLabel={monthLabel} loading={data.loading} />
      </div>

      {data.loading ? (
        <LoadingState message="Loading availability…" />
      ) : data.error ? (
        <ErrorState title="Could not load availability" message={data.error} onRetry={data.refresh} />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="xl:col-span-5">
            <AvailabilityEmployeeDirectory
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
              pods={data.pods}
              podsById={lookups.podsById}
              roles={roles}
              absences={data.absences}
              year={year}
              month={month}
              shortMonth={shortMonth}
              onLeaveEmployeeIds={metrics?.onLeaveEmployeeIds}
              selectedId={selectedEmployee?.id || null}
              onSelect={(id) => updateParams({ employeeId: id })}
            />
          </div>
          <div data-tour="availability-calendar" className="xl:col-span-7">
            <EmployeeAvailabilityWorkspace
              employee={selectedEmployee}
              activeTab={activeTab}
              onTabChange={(tab) => updateParams({ tab, employeeId: selectedEmployee?.id || null })}
              year={year}
              month={month}
              monthLabel={monthLabel}
              onShiftMonth={handleShiftMonth}
              lookups={lookups}
              absences={data.absences}
              holidays={data.holidays}
              activeRoster={data.activeRoster}
              rosterDays={data.rosterDays}
              auditEvents={data.auditEvents}
              auditLoading={data.auditLoading}
              onAddAbsence={(empId, date) =>
                setDialogState({ open: true, mode: 'absence', employeeId: empId, date })
              }
              onAddUnavailability={(empId, date) =>
                setDialogState({ open: true, mode: 'unavailability', employeeId: empId, date })
              }
              onChangeStatus={handleChangeStatus}
            />
          </div>
        </div>
      )}

      <AbsenceFormDialog
        open={dialogState.open}
        mode={dialogState.mode}
        defaultEmployeeId={dialogState.employeeId}
        defaultDate={dialogState.date}
        employees={data.employees}
        onClose={() => setDialogState((prev) => ({ ...prev, open: false }))}
        onSave={handleSaveRecord}
      />
    </div>
  );
}
