import { useMemo, useState } from 'react';
import { BrandIdentityPanel } from '../brand/BrandIdentityPanel.jsx';
import { BrandSummaryMetrics } from '../brand/BrandSummaryMetrics.jsx';
import { BrandProcessCoverageGrid } from '../brand/BrandProcessCoverageGrid.jsx';
import { BrandResourcesPanel } from '../brand/BrandResourcesPanel.jsx';
import { BrandOperatingRulesPanel } from '../brand/BrandOperatingRulesPanel.jsx';
import { CoverageDetailDialog } from '../pod/CoverageDetailDialog.jsx';
import { computeBrandViewData } from '../../../utils/coverageUtils.js';

export function BrandRosterView({
  year,
  month,
  activeRoster,
  selectedBrandId,
  onSelectBrand,
  resources,
  dayColumns,
  dayMap,
  coverage,
  conflicts,
  conflictMap,
  holidayDates,
  podsById,
  processesById,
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
}) {
  const defaultDate = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const inMonth = dayColumns.some((c) => c.iso === todayIso);
    return inMonth ? todayIso : dayColumns[0]?.iso || `${year}-${String(month).padStart(2, '0')}-01`;
  }, [dayColumns, year, month]);

  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [processFilter, setProcessFilter] = useState('');
  const [coverageDetail, setCoverageDetail] = useState(null);

  const effectiveDate = dayColumns.some((c) => c.iso === selectedDate)
    ? selectedDate
    : defaultDate;

  const brandData = useMemo(
    () =>
      computeBrandViewData({
        brandId: selectedBrandId,
        brands: resources.brands,
        podsById,
        employees: resources.employees,
        processesById,
        brandProcesses: resources.brandProcesses,
        allocations: resources.allocations,
        calendars: resources.calendars || [],
        coverage,
        conflicts,
        dayMap,
        dayColumns,
        selectedDate: effectiveDate,
      }),
    [
      selectedBrandId,
      resources.brands,
      podsById,
      resources.employees,
      processesById,
      resources.brandProcesses,
      resources.allocations,
      resources.calendars,
      coverage,
      conflicts,
      dayMap,
      dayColumns,
      effectiveDate,
    ]
  );

  const podEmployeeIds = useMemo(() => {
    if (!brandData.brand) return new Set();
    return new Set(
      resources.employees
        .filter((e) => e.podId === brandData.brand.podId && e.active !== false)
        .map((e) => e.id)
    );
  }, [brandData.brand, resources.employees]);

  const availableProcesses = useMemo(() => {
    const seen = new Set();
    return brandData.bpRows
      .filter((r) => {
        if (seen.has(r.processId)) return false;
        seen.add(r.processId);
        return true;
      })
      .map((r) => ({ id: r.processId, code: r.processCode, name: r.processName }));
  }, [brandData.bpRows]);

  const brandCode = brandData.brand?.brandCode || '—';

  return (
    <div className="space-y-4">
      {/* Brand Identity & 4 Summary Metrics */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <BrandIdentityPanel
            brands={resources.brands}
            selectedBrand={brandData.brand}
            podName={brandData.pod?.name}
            operatingRuleSummary={brandData.operatingRuleSummary}
            primaryCount={brandData.primaryCount}
            backupCount={brandData.backupCount}
            onSelectBrand={(nextId) => {
              setProcessFilter('');
              onSelectBrand(nextId);
            }}
          />
        </div>
        <div className="lg:col-span-7">
          <BrandSummaryMetrics brandData={brandData} />
        </div>
      </div>

      {/* Main Process Coverage Ratio Grid */}
      <BrandProcessCoverageGrid
        year={year}
        month={month}
        brandName={brandData.brand?.name || 'Brand'}
        bpRows={brandData.bpRows}
        dayColumns={dayColumns}
        holidayDates={holidayDates}
        processFilter={processFilter}
        onProcessFilterChange={setProcessFilter}
        availableProcesses={availableProcesses}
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
        onSelectCoverageCell={(row, cell) => setCoverageDetail({ row, cell })}
      />

      {/* Lower Two Panels: Assigned Resources + Operating Rules */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <BrandResourcesPanel
            brandCode={brandCode}
            resources={brandData.resources}
            selectedDate={effectiveDate}
            onSelectResource={(res) => {
              if (!onSelectCell) return;
              const key = `${res.employee.id}::${effectiveDate}`;
              onSelectCell(
                res.employee,
                effectiveDate,
                res.dayRecord,
                conflictMap?.get(key) || []
              );
            }}
          />
        </div>
        <div className="xl:col-span-6">
          <BrandOperatingRulesPanel
            brandCode={brandCode}
            rules={brandData.operatingRules}
            selectedDate={effectiveDate}
          />
        </div>
      </div>

      <CoverageDetailDialog
        open={Boolean(coverageDetail)}
        row={coverageDetail?.row}
        cell={coverageDetail?.cell}
        employeesById={employeesById}
        podEmployeeIds={podEmployeeIds}
        conflicts={conflicts}
        onClose={() => setCoverageDetail(null)}
      />
    </div>
  );
}
