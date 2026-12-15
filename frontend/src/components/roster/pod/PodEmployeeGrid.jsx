import { Lock } from 'lucide-react';
import {
  STATUS_META,
  buildCellAriaLabel,
  formatMonthShort,
} from '../../../utils/rosterUtils.js';

function PrimaryBrandBadges({ brands = [] }) {
  if (brands.length === 0) {
    return <span className="text-[11px] text-content-muted">None</span>;
  }
  const visible = brands.slice(0, 2);
  const overflow = brands.length - visible.length;
  const fullTitle = brands.map((b) => `${b.brandCode || b.id}: ${b.name}`).join(', ');

  return (
    <div className="flex flex-wrap items-center gap-1" title={fullTitle}>
      {visible.map((b) => (
        <span
          key={b.id}
          className="inline-flex rounded bg-brand-soft px-1.5 py-0.5 text-[10.5px] font-semibold text-brand"
        >
          {b.brandCode || b.id}
        </span>
      ))}
      {overflow > 0 && (
        <span className="inline-flex rounded bg-surface-muted px-1.5 py-0.5 text-[10.5px] font-medium text-content-secondary">
          +{overflow}
        </span>
      )}
    </div>
  );
}

export function PodEmployeeGrid({
  year,
  month,
  podName,
  employees,
  primaryBrandsByEmp,
  dayColumns,
  dayMap,
  conflictMap,
  holidayDates,
  availabilityDate,
  onSelectAvailabilityDate,
  selectedEmployeeIds,
  onToggleEmployee,
  onToggleAll,
  onSelectCell,
}) {
  const allSelected =
    employees.length > 0 && employees.every((e) => selectedEmployeeIds.has(e.id));

  return (
    <div className="overflow-x-auto rounded-b-lg border border-border bg-surface">
      <table
        role="grid"
        aria-label={`${podName} monthly employee schedule for ${formatMonthShort(year, month)}`}
        className="w-max min-w-full border-collapse text-left text-[12.5px]"
      >
        <thead>
          <tr className="border-b border-border bg-surface-muted text-[11px] text-content-secondary">
            <th
              rowSpan={2}
              className="sticky left-0 z-20 w-[36px] min-w-[36px] border-r border-border/60 bg-surface-muted px-2 text-center"
            >
              <input
                type="checkbox"
                aria-label="Select all filtered pod employees"
                checked={allSelected}
                onChange={(e) => onToggleAll(e.target.checked)}
              />
            </th>
            <th
              rowSpan={2}
              className="sticky left-[36px] z-20 w-[190px] min-w-[190px] border-r border-border/60 bg-surface-muted px-3 py-2 text-xs font-semibold text-content"
            >
              Employee ({employees.length})
            </th>
            <th
              rowSpan={2}
              className="sticky left-[226px] z-20 w-[144px] min-w-[144px] border-r border-border bg-surface-muted px-2.5 py-2 text-xs font-semibold text-content"
            >
              Brands (Primary)
            </th>
            <th
              colSpan={dayColumns.length}
              className="border-b border-border/60 bg-surface-muted px-3 py-1.5 text-left text-xs font-semibold text-content"
            >
              {formatMonthShort(year, month)}
            </th>
          </tr>
          <tr className="border-b border-border bg-surface-muted text-[10.5px]">
            {dayColumns.map((col) => {
              const isHol = holidayDates.has(col.iso);
              const isSelectedDate = col.iso === availabilityDate;
              return (
                <th
                  key={col.iso}
                  className={`w-[34px] min-w-[34px] px-0.5 py-1 text-center font-medium leading-tight ${
                    isSelectedDate
                      ? 'bg-brand-soft text-brand'
                      : isHol
                      ? 'text-[#a33131]'
                      : col.isSunday
                      ? 'text-[#c93636]'
                      : 'text-content-secondary'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectAvailabilityDate(col.iso)}
                    title={`Select ${col.iso} for daily availability`}
                    className="w-full rounded py-0.5 hover:bg-surface-muted"
                  >
                    <div>{col.weekday}</div>
                    <div className="font-semibold">{col.day}</div>
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>

        <tbody className="divide-y divide-border/70">
          {employees.length === 0 ? (
            <tr>
              <td
                colSpan={3 + dayColumns.length}
                className="px-4 py-10 text-center text-sm text-content-secondary"
              >
                No employees in {podName} match the current filters.
              </td>
            </tr>
          ) : (
            employees.map((emp) => {
              const isSelected = selectedEmployeeIds.has(emp.id);
              const primaryBrands = primaryBrandsByEmp.get(emp.id) || [];

              return (
                <tr key={emp.id} className="group transition-colors hover:bg-surface-muted/40">
                  <td className="sticky left-0 z-10 w-[36px] min-w-[36px] border-r border-border/60 bg-surface px-2 text-center group-hover:bg-surface-muted">
                    <input
                      type="checkbox"
                      aria-label={`Select ${emp.fullName}`}
                      checked={isSelected}
                      onChange={() => onToggleEmployee(emp.id)}
                    />
                  </td>
                  <td className="sticky left-[36px] z-10 w-[190px] min-w-[190px] border-r border-border/60 bg-surface px-3 py-1.5 group-hover:bg-surface-muted">
                    <div className="truncate font-semibold text-content">{emp.fullName}</div>
                    <div className="truncate text-[11px] text-content-muted">
                      {emp.designation || emp.employeeCode}
                    </div>
                  </td>
                  <td className="sticky left-[226px] z-10 w-[144px] min-w-[144px] border-r border-border bg-surface px-2.5 py-1.5 group-hover:bg-surface-muted">
                    <PrimaryBrandBadges brands={primaryBrands} />
                  </td>

                  {dayColumns.map((col) => {
                    const key = `${emp.id}::${col.iso}`;
                    const rec = dayMap.get(key);
                    const cellConflicts = conflictMap.get(key) || [];
                    const hasBlocking = cellConflicts.some((c) => c.blocking);
                    const meta = rec ? STATUS_META[rec.status] || STATUS_META.U : null;
                    const isAvailDate = col.iso === availabilityDate;

                    return (
                      <td
                        key={col.iso}
                        className={`w-[34px] min-w-[34px] p-0.5 text-center align-middle ${
                          isAvailDate ? 'bg-brand-soft/35' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectCell(emp, col.iso, rec, cellConflicts)}
                          aria-label={buildCellAriaLabel(emp, col.iso, rec, cellConflicts)}
                          className={`relative mx-auto flex h-[27px] w-[27px] items-center justify-center rounded-[5px] text-[11px] font-semibold transition-transform hover:scale-105 focus-visible:z-10 ${
                            hasBlocking ? 'ring-1 ring-[#c93636]' : ''
                          }`}
                          style={
                            meta
                              ? { backgroundColor: meta.bg, color: meta.text }
                              : { backgroundColor: '#f2f4f6', color: '#8a94a6' }
                          }
                        >
                          <span>{meta ? meta.code : '—'}</span>
                          {rec?.locked && (
                            <Lock
                              className="absolute right-0.5 top-0.5 h-2 w-2 opacity-70"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
