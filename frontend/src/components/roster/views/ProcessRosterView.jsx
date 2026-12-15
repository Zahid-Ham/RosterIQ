import { useMemo, useState } from 'react';
import { ProcessIdentityPanel } from '../process/ProcessIdentityPanel.jsx';
import { ProcessSummaryMetrics } from '../process/ProcessSummaryMetrics.jsx';
import { ProcessBrandCoverageGrid } from '../process/ProcessBrandCoverageGrid.jsx';
import { ProcessDemandChart } from '../process/ProcessDemandChart.jsx';
import { ProcessShortagesPanel } from '../process/ProcessShortagesPanel.jsx';
import { CoverageDetailDialog } from '../pod/CoverageDetailDialog.jsx';
import { computeProcessViewData } from '../../../utils/coverageUtils.js';

export function ProcessRosterView({
  year,
  month,
  activeRoster,
  selectedProcessId,
  onSelectProcess,
  resources,
  dayColumns,
  coverage,
  conflicts,
  holidayDates,
  podsById,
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
}) {
  const [filters, setFilters] = useState({ search: '', podId: '', coverageState: '' });
  const [selectedDate, setSelectedDate] = useState('');
  const [coverageDetail, setCoverageDetail] = useState(null);

  const processData = useMemo(
    () =>
      computeProcessViewData({
        processId: selectedProcessId,
        processes: resources.processes,
        brands: resources.brands,
        podsById,
        employees: resources.employees,
        brandProcesses: resources.brandProcesses,
        calendars: resources.calendars || [],
        coverage,
        conflicts,
        dayColumns,
      }),
    [
      selectedProcessId,
      resources.processes,
      resources.brands,
      podsById,
      resources.employees,
      resources.brandProcesses,
      resources.calendars,
      coverage,
      conflicts,
      dayColumns,
    ]
  );

  const filteredRows = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return processData.brandRows.filter((row) => {
      if (filters.podId && row.podId !== filters.podId) return false;
      if (q) {
        const hay = `${row.brandCode} ${row.brandName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.coverageState === 'covered' && (row.hasShortage || row.requiredTotal === 0 || row.hasUnknown)) {
        return false;
      }
      if (filters.coverageState === 'shortage' && !row.hasShortage) return false;
      if (filters.coverageState === 'uncovered' && !row.hasUncovered) return false;
      if (filters.coverageState === 'no_demand' && row.requiredTotal > 0) return false;
      if (filters.coverageState === 'unknown' && !row.hasUnknown) return false;
      return true;
    });
  }, [processData.brandRows, filters]);

  const podEmployeeIdsForDetail = useMemo(() => {
    if (!coverageDetail?.row?.podId) return new Set();
    return new Set(
      resources.employees
        .filter((e) => e.podId === coverageDetail.row.podId && e.active !== false)
        .map((e) => e.id)
    );
  }, [coverageDetail, resources.employees]);

  return (
    <div className="space-y-4">
      {/* Process Identity & 4 Summary Metrics */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ProcessIdentityPanel
            processes={resources.processes}
            selectedProcess={processData.process}
            activeBrandCount={processData.activeBrandCount}
            operatingRuleSummary={processData.operatingRuleSummary}
            minStaffSummary={processData.minStaffSummary}
            effortSummary={processData.effortSummary}
            onSelectProcess={(nextId) => {
              setSelectedDate('');
              onSelectProcess(nextId);
            }}
          />
        </div>
        <div className="lg:col-span-7">
          <ProcessSummaryMetrics processData={processData} />
        </div>
      </div>

      {/* Main Cross-Brand Coverage Grid */}
      <ProcessBrandCoverageGrid
        year={year}
        month={month}
        processName={processData.process?.name || 'Process'}
        rows={filteredRows}
        totalRowCount={processData.brandRows.length}
        pods={processData.pods}
        dayColumns={dayColumns}
        holidayDates={holidayDates}
        filters={filters}
        onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
        onClearFilters={() => setFilters({ search: '', podId: '', coverageState: '' })}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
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
        onSelectCoverageCell={(row, cell) => setCoverageDetail({ row, cell })}
      />

      {/* Lower Row: Demand vs Fulfillment Chart + Staffing Shortages */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <ProcessDemandChart
            data={processData.dailyDemandSeries}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
        </div>
        <div className="xl:col-span-6">
          <ProcessShortagesPanel
            shortages={processData.shortages}
            selectedDate={selectedDate}
            onClearDate={() => setSelectedDate('')}
            onSelectShortage={(row, cell) => setCoverageDetail({ row, cell })}
          />
        </div>
      </div>

      <CoverageDetailDialog
        open={Boolean(coverageDetail)}
        row={coverageDetail?.row}
        cell={coverageDetail?.cell}
        employeesById={employeesById}
        podEmployeeIds={podEmployeeIdsForDetail}
        conflicts={conflicts}
        onClose={() => setCoverageDetail(null)}
      />
    </div>
  );
}
