import { useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { PodIdentityPanel } from '../pod/PodIdentityPanel.jsx';
import { PodSummaryMetrics } from '../pod/PodSummaryMetrics.jsx';
import { PodRosterToolbar } from '../pod/PodRosterToolbar.jsx';
import { PodEmployeeGrid } from '../pod/PodEmployeeGrid.jsx';
import { PodCoveragePanel } from '../pod/PodCoveragePanel.jsx';
import { CoverageDetailDialog } from '../pod/CoverageDetailDialog.jsx';
import {
  computePodViewData,
  getEmployeePrimaryBrands,
} from '../../../utils/coverageUtils.js';

export function PodRosterView({
  year,
  month,
  activeRoster,
  pods,
  selectedPodId,
  onSelectPod,
  resources,
  dayColumns,
  dayMap,
  coverage,
  conflicts,
  conflictMap,
  holidayDates,
  podsById,
  brandsById,
  processesById,
  brandProcessesById,
  employeesById,
  isReadOnly,
  canPublish,
  publishDisabledReason,
  validating,
  publishing,
  onValidate,
  onPublish,
  onOpenGenerate,
  onOpenRevisions,
  onOpenArchive,
  onSelectCell,
  onBatchLock,
}) {
  const defaultAvailDate = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const inMonth = dayColumns.some((c) => c.iso === todayIso);
    return inMonth ? todayIso : dayColumns[0]?.iso || `${year}-${String(month).padStart(2, '0')}-01`;
  }, [dayColumns, year, month]);

  const [availabilityDate, setAvailabilityDate] = useState(defaultAvailDate);
  const [filters, setFilters] = useState({ search: '', brandId: '', processId: '', status: '' });
  const [selectedEmpIds, setSelectedEmpIds] = useState(new Set());
  const [coverageDetail, setCoverageDetail] = useState(null);

  const effectiveAvailDate = dayColumns.some((c) => c.iso === availabilityDate)
    ? availabilityDate
    : defaultAvailDate;

  const selectedPod = podsById.get(selectedPodId) || pods[0] || null;
  const leadEmployee = selectedPod?.leadEmployeeId
    ? employeesById.get(selectedPod.leadEmployeeId) || null
    : null;

  const podData = useMemo(
    () =>
      computePodViewData({
        podId: selectedPod?.id || '',
        employees: resources.employees,
        brands: resources.brands,
        processesById,
        brandProcesses: resources.brandProcesses,
        coverage,
        conflicts,
        dayMap,
        dayColumns,
        availabilityDate: effectiveAvailDate,
      }),
    [
      selectedPod,
      resources.employees,
      resources.brands,
      processesById,
      resources.brandProcesses,
      coverage,
      conflicts,
      dayMap,
      dayColumns,
      effectiveAvailDate,
    ]
  );

  const monthStart = dayColumns[0]?.iso || null;
  const monthEnd = dayColumns[dayColumns.length - 1]?.iso || null;

  const primaryBrandsByEmp = useMemo(() => {
    const map = new Map();
    for (const emp of podData.podEmployees) {
      map.set(
        emp.id,
        getEmployeePrimaryBrands(
          emp.id,
          resources.allocations,
          brandProcessesById,
          brandsById,
          monthStart,
          monthEnd
        )
      );
    }
    return map;
  }, [podData.podEmployees, resources.allocations, brandProcessesById, brandsById, monthStart, monthEnd]);

  const filteredEmployees = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return podData.podEmployees.filter((emp) => {
      if (q) {
        const hay = `${emp.fullName} ${emp.employeeCode} ${emp.designation || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.status) {
        const rec = dayMap.get(`${emp.id}::${effectiveAvailDate}`);
        if (!rec || rec.status !== filters.status) return false;
      }
      if (filters.brandId || filters.processId) {
        const matches = resources.allocations.some((alc) => {
          if (alc.employeeId !== emp.id || !alc.active) return false;
          const bp = brandProcessesById.get(alc.brandProcessId);
          if (!bp) return false;
          if (filters.brandId && bp.brandId !== filters.brandId) return false;
          if (filters.processId && bp.processId !== filters.processId) return false;
          return true;
        });
        if (!matches) return false;
      }
      return true;
    });
  }, [
    podData.podEmployees,
    filters,
    dayMap,
    effectiveAvailDate,
    resources.allocations,
    brandProcessesById,
  ]);

  const monthRangeLabel =
    dayColumns.length > 0
      ? `${dayColumns[0].iso.slice(5)} – ${dayColumns[dayColumns.length - 1].iso.slice(5)}`
      : '';

  return (
    <div className="space-y-4">
      {/* Pod Identity & 4 Pod Metrics */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <PodIdentityPanel
            pods={pods}
            selectedPod={selectedPod}
            leadEmployee={leadEmployee}
            memberCount={podData.podEmployees.length}
            onSelectPod={(nextId) => {
              setSelectedEmpIds(new Set());
              onSelectPod(nextId);
            }}
          />
        </div>
        <div className="lg:col-span-8">
          <PodSummaryMetrics podData={podData} availabilityDate={effectiveAvailDate} />
        </div>
      </div>

      {/* Toolbar + Employee Grid */}
      <div>
        <PodRosterToolbar
          filters={filters}
          onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
          onClearFilters={() => setFilters({ search: '', brandId: '', processId: '', status: '' })}
          brands={podData.podBrands}
          processes={resources.processes}
          dayColumns={dayColumns}
          availabilityDate={effectiveAvailDate}
          onAvailabilityDateChange={setAvailabilityDate}
          canValidate={!isReadOnly}
          canPublish={canPublish}
          publishDisabledReason={publishDisabledReason}
          validating={validating}
          publishing={publishing}
          onValidate={onValidate}
          onPublish={onPublish}
          onOpenGenerate={onOpenGenerate}
          onOpenRevisions={onOpenRevisions}
          onOpenArchive={onOpenArchive}
          isArchived={activeRoster?.lifecycleStatus === 'archived'}
        />

        {selectedEmpIds.size > 0 && !isReadOnly && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-x border-b border-border bg-brand-soft/60 px-4 py-2 text-xs">
            <span className="font-medium text-brand">
              {selectedEmpIds.size} employee(s) selected for {effectiveAvailDate}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onBatchLock(Array.from(selectedEmpIds), effectiveAvailDate, true);
                  setSelectedEmpIds(new Set());
                }}
                className="inline-flex items-center gap-1 rounded border border-brand bg-surface px-2.5 py-1 font-medium text-brand hover:bg-surface-muted"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                Lock date
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onBatchLock(Array.from(selectedEmpIds), effectiveAvailDate, false);
                  setSelectedEmpIds(new Set());
                }}
                className="rounded border border-border-strong bg-surface px-2.5 py-1 text-content-secondary hover:bg-surface-muted"
              >
                Unlock
              </button>
              <button
                type="button"
                onClick={() => setSelectedEmpIds(new Set())}
                className="text-content-secondary underline"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        <PodEmployeeGrid
          year={year}
          month={month}
          podName={selectedPod?.name || 'Pod'}
          employees={filteredEmployees}
          primaryBrandsByEmp={primaryBrandsByEmp}
          dayColumns={dayColumns}
          dayMap={dayMap}
          conflictMap={conflictMap}
          holidayDates={holidayDates}
          availabilityDate={effectiveAvailDate}
          onSelectAvailabilityDate={setAvailabilityDate}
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
            setSelectedEmpIds(checked ? new Set(filteredEmployees.map((e) => e.id)) : new Set())
          }
          onSelectCell={onSelectCell}
        />
      </div>

      {/* Lower Brand-Process Daily Coverage Heatmap + Legend */}
      <PodCoveragePanel
        podName={selectedPod?.name || 'Pod'}
        bpRows={podData.bpRows}
        monthRangeLabel={monthRangeLabel}
        onSelectCell={(row, cell) => setCoverageDetail({ row, cell })}
      />

      <CoverageDetailDialog
        open={Boolean(coverageDetail)}
        row={coverageDetail?.row}
        cell={coverageDetail?.cell}
        employeesById={employeesById}
        podEmployeeIds={podData.podEmployeeIds}
        conflicts={conflicts}
        onClose={() => setCoverageDetail(null)}
      />
    </div>
  );
}
