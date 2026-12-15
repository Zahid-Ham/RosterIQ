import { useMemo, useState } from 'react';
import { EmployeeIdentityPanel } from '../employee/EmployeeIdentityPanel.jsx';
import { EmployeeSummaryMetrics } from '../employee/EmployeeSummaryMetrics.jsx';
import { EmployeeMonthlyCalendar } from '../employee/EmployeeMonthlyCalendar.jsx';
import { EmployeeDayDetails } from '../employee/EmployeeDayDetails.jsx';
import { EmployeeWorkloadChart } from '../employee/EmployeeWorkloadChart.jsx';
import { EmployeeAllocationsPanel } from '../employee/EmployeeAllocationsPanel.jsx';
import { EmployeeAvailabilityPanel } from '../employee/EmployeeAvailabilityPanel.jsx';
import { computeEmployeeViewData } from '../../../utils/employeeRosterUtils.js';

export function EmployeeRosterView({
  year,
  month,
  activeRoster,
  selectedEmployeeId,
  onSelectEmployee,
  resources,
  dayColumns,
  dayMap,
  conflicts,
  conflictMap,
  podsById,
  brandsById,
  processesById,
  brandProcessesById,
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
  onEditCell,
  onNavigateBrand,
  onNavigateProcess,
}) {
  const defaultDate = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const inMonth = dayColumns.some((c) => c.iso === todayIso);
    return inMonth ? todayIso : dayColumns[0]?.iso || `${year}-${String(month).padStart(2, '0')}-01`;
  }, [dayColumns, year, month]);

  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const effectiveDate = dayColumns.some((c) => c.iso === selectedDate)
    ? selectedDate
    : defaultDate;

  const empData = useMemo(
    () =>
      computeEmployeeViewData({
        employeeId: selectedEmployeeId,
        employees: resources.employees,
        podsById,
        brandsById,
        processesById,
        brandProcessesById,
        allocations: resources.allocations,
        absences: resources.absences || [],
        dayMap,
        dayColumns,
        conflicts,
      }),
    [
      selectedEmployeeId,
      resources.employees,
      podsById,
      brandsById,
      processesById,
      brandProcessesById,
      resources.allocations,
      resources.absences,
      dayMap,
      dayColumns,
      conflicts,
    ]
  );

  const selectedKey = empData.employee ? `${empData.employee.id}::${effectiveDate}` : '';
  const selectedDayRecord = selectedKey ? dayMap?.get(selectedKey) || null : null;
  const selectedDayConflicts = selectedKey ? conflictMap?.get(selectedKey) || [] : [];

  return (
    <div className="space-y-4">
      {/* Employee Identity & 4 Summary Metrics */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <EmployeeIdentityPanel
            employees={resources.employees}
            pods={resources.pods}
            selectedEmployee={empData.employee}
            pod={empData.pod}
            podLead={empData.podLead}
            onSelectEmployee={onSelectEmployee}
          />
        </div>
        <div className="lg:col-span-7">
          <EmployeeSummaryMetrics empData={empData} />
        </div>
      </div>

      {/* 7-Column Monday–Sunday Monthly Calendar */}
      <EmployeeMonthlyCalendar
        year={year}
        month={month}
        employee={empData.employee}
        dayMap={dayMap}
        conflictMap={conflictMap}
        brandsById={brandsById}
        processesById={processesById}
        selectedDate={effectiveDate}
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
      />

      {/* Selected Day Details + Workload Chart */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <EmployeeDayDetails
            employee={empData.employee}
            selectedDate={effectiveDate}
            dayRecord={selectedDayRecord}
            conflicts={selectedDayConflicts}
            brandsById={brandsById}
            processesById={processesById}
            readOnly={isReadOnly}
            onEdit={() =>
              onEditCell &&
              empData.employee &&
              selectedDayRecord &&
              onEditCell({
                emp: empData.employee,
                isoDate: effectiveDate,
                rec: selectedDayRecord,
                cellConflicts: selectedDayConflicts,
              })
            }
            onNavigateBrand={onNavigateBrand}
            onNavigateProcess={onNavigateProcess}
          />
        </div>
        <div className="xl:col-span-6">
          <EmployeeWorkloadChart
            data={empData.workloadSeries}
            selectedDate={effectiveDate}
            onSelectDate={setSelectedDate}
          />
        </div>
      </div>

      {/* Brand & Process Allocations + Availability & Preferences */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <EmployeeAllocationsPanel
            allocations={empData.effectiveAllocations}
            onNavigateBrand={onNavigateBrand}
            onNavigateProcess={onNavigateProcess}
          />
        </div>
        <div className="xl:col-span-6">
          <EmployeeAvailabilityPanel empData={empData} onSelectDate={setSelectedDate} />
        </div>
      </div>
    </div>
  );
}
