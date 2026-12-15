import { Lock } from 'lucide-react';
import {
  STATUS_META,
  buildCellAriaLabel,
  formatMonthShort,
} from '../../../utils/rosterUtils.js';

const POD_BADGE_STYLES = {
  'Pod A': 'bg-brand-soft text-brand',
  'Pod B': 'bg-[#fef6e4] text-[#875600]',
  'Pod C': 'bg-[#e4edfc] text-[#244b91]',
};

export function CompanyRosterView({
  year,
  month,
  employees,
  podsById,
  dayColumns,
  dayMap,
  conflictMap,
  holidayDates,
  selectedEmployeeIds,
  onToggleEmployee,
  onToggleAll,
  onSelectCell,
}) {
  const allSelected =
    employees.length > 0 && employees.every((e) => selectedEmployeeIds.has(e.id));

  return (
    <div className="overflow-x-auto border-x border-border bg-surface">
      <table
        role="grid"
        aria-label={`Monthly company roster for ${formatMonthShort(year, month)}`}
        className="w-max min-w-full border-collapse text-left text-[12.5px]"
      >
        <thead data-tour="company-roster-grid">
          <tr className="border-b border-border bg-surface-muted/70 text-[11px] text-content-secondary">
            <th
              rowSpan={2}
              className="sticky left-0 z-20 w-[36px] min-w-[36px] border-r border-border/60 bg-surface-muted px-2 text-center"
            >
              <input
                type="checkbox"
                aria-label="Select all filtered employees"
                checked={allSelected}
                onChange={(e) => onToggleAll(e.target.checked)}
              />
            </th>
            <th
              rowSpan={2}
              className="sticky left-[36px] z-20 w-[196px] min-w-[196px] border-r border-border/60 bg-surface-muted px-3 py-2 text-xs font-semibold text-content"
            >
              Employee ({employees.length})
            </th>
            <th
              rowSpan={2}
              className="sticky left-[232px] z-20 w-[82px] min-w-[82px] border-r border-border bg-surface-muted px-2.5 py-2 text-xs font-semibold text-content"
            >
              Pod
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
              return (
                <th
                  key={col.iso}
                  title={isHol ? `${col.iso} — Public holiday` : col.iso}
                  className={`w-[34px] min-w-[34px] px-0.5 py-1.5 text-center font-medium leading-tight ${
                    isHol
                      ? 'text-[#a33131]'
                      : col.isSunday
                      ? 'text-[#c93636]'
                      : 'text-content-secondary'
                  }`}
                >
                  <div>{col.weekday}</div>
                  <div className="font-semibold">{col.day}</div>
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
                No employees match the current search or filters.
              </td>
            </tr>
          ) : (
            employees.map((emp) => {
              const podName = podsById.get(emp.podId)?.name || emp.podId;
              const podBadge = POD_BADGE_STYLES[podName] || 'bg-surface-muted text-content-secondary';
              const isSelected = selectedEmployeeIds.has(emp.id);

              return (
                <tr
                  key={emp.id}
                  className="group transition-colors hover:bg-surface-muted/40"
                >
                  <td className="sticky left-0 z-10 w-[36px] min-w-[36px] border-r border-border/60 bg-surface px-2 text-center group-hover:bg-surface-muted">
                    <input
                      type="checkbox"
                      aria-label={`Select ${emp.fullName}`}
                      checked={isSelected}
                      onChange={() => onToggleEmployee(emp.id)}
                    />
                  </td>
                  <td className="sticky left-[36px] z-10 w-[196px] min-w-[196px] border-r border-border/60 bg-surface px-3 py-2 group-hover:bg-surface-muted">
                    <div className="truncate font-semibold text-content">{emp.fullName}</div>
                    <div className="truncate text-[11px] text-content-muted">
                      {emp.designation || emp.employeeCode}
                    </div>
                  </td>
                  <td className="sticky left-[232px] z-10 w-[82px] min-w-[82px] border-r border-border bg-surface px-2 py-2 group-hover:bg-surface-muted">
                    <span className={`inline-flex rounded px-2 py-0.5 text-[11px] font-medium ${podBadge}`}>
                      {podName}
                    </span>
                  </td>

                  {dayColumns.map((col) => {
                    const key = `${emp.id}::${col.iso}`;
                    const rec = dayMap.get(key);
                    const cellConflicts = conflictMap.get(key) || [];
                    const hasBlocking = cellConflicts.some((c) => c.blocking);
                    const meta = rec ? STATUS_META[rec.status] || STATUS_META.U : null;

                    return (
                      <td
                        key={col.iso}
                        className="w-[34px] min-w-[34px] p-0.5 text-center align-middle"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectCell(emp, col.iso, rec, cellConflicts)}
                          aria-label={buildCellAriaLabel(emp, col.iso, rec, cellConflicts)}
                          className={`relative mx-auto flex h-[28px] w-[28px] items-center justify-center rounded-[5px] text-[11px] font-semibold transition-transform hover:scale-105 focus-visible:z-10 ${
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
