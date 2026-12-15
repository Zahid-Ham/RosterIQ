import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  Calendar,
  Info,
  Layers,
  Pencil,
  Trash2,
} from 'lucide-react';
import { CALENDAR_TYPE_LABELS } from '../../utils/formatters.js';
import {
  DAY_FULL,
  evaluateHolidayOutcome,
  getCalendarUsage,
  summarizeOperatingWeekdays,
  summarizeStaffingForUsage,
} from '../../utils/workingRulesUtils.js';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Info },
  { id: 'rules', label: 'Operating Rules', icon: ArrowLeftRight },
  { id: 'holidays', label: 'Holidays', icon: Calendar },
  { id: 'overrides', label: 'Overrides', icon: Calendar },
  { id: 'usage', label: 'Usage', icon: Layers },
];

function KV({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border/50 py-1.5 text-[12px] last:border-b-0">
      <span className="text-content-secondary">{label}</span>
      <span className="text-right font-medium text-content">{value}</span>
    </div>
  );
}

export function CalendarProfileWorkspace({
  calendar,
  activeTab,
  onTabChange,
  year,
  holidays,
  brands,
  processes,
  brandProcesses,
  pods,
  onEditCalendar,
  onDeleteHoliday,
  onAddHoliday,
}) {
  if (!calendar) {
    return (
      <section className="flex min-h-[320px] items-center justify-center rounded-lg border border-border bg-surface p-8 text-center text-[13px] text-content-secondary">
        Select an operating calendar from the directory to inspect its rules, holidays, and usage.
      </section>
    );
  }

  const brandsById = Object.fromEntries(brands.map((b) => [b.id, b]));
  const processesById = Object.fromEntries(processes.map((p) => [p.id, p]));
  const podsById = Object.fromEntries(pods.map((p) => [p.id, p]));

  const usage = getCalendarUsage(calendar.id, { brands, brandProcesses });
  const staffingSummary = summarizeStaffingForUsage(usage.rows);
  const weekdays = calendar.workingWeekdays || [0, 1, 2, 3, 4, 5, 6];
  const calOverrides = Object.entries(calendar.dateOverrides || {}).sort(([a], [b]) => a.localeCompare(b));
  const yearHolidays = holidays
    .filter((h) => h.date && h.date.startsWith(`${year}-`))
    .sort((a, b) => a.date.localeCompare(b.date));

  const bpDateOverrideRows = usage.rows.flatMap((bp) =>
    Object.entries(bp.dateStaffOverrides || {}).map(([date, required]) => ({
      id: `${bp.id}-${date}`,
      bp,
      date,
      required,
    }))
  );

  return (
    <section
      aria-label="Operating calendar workspace"
      className="flex flex-col rounded-lg border border-border bg-surface"
    >
      {/* Identity Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand"
            aria-hidden="true"
          >
            <Calendar className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-bold text-content">
              {calendar.name} ({calendar.id})
            </h2>
            <p className="truncate text-[12px] text-content-secondary">
              {CALENDAR_TYPE_LABELS[calendar.calendarType] || calendar.calendarType}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
              calendar.active !== false
                ? 'bg-[#e8f5ee] text-[#16803d]'
                : 'bg-surface-muted text-content-secondary'
            }`}
          >
            {calendar.active !== false ? 'Active' : 'Inactive'}
          </span>
          <button
            type="button"
            onClick={() => onEditCalendar(calendar, usage.rows.length)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 text-[12px] font-medium text-content hover:bg-surface-muted"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit calendar
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Calendar workspace sections"
        className="flex items-center gap-1 overflow-x-auto border-b border-border px-2"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-[12.5px] transition-colors ${
                active
                  ? 'border-brand font-semibold text-brand'
                  : 'border-transparent font-medium text-content-secondary hover:text-content'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="p-4">
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-md border border-border p-3">
                <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-content">
                  <Info className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  Calendar information
                </h3>
                <KV label="Calendar code" value={calendar.id} />
                <KV label="Calendar name" value={calendar.name} />
                <KV
                  label="Preset"
                  value={CALENDAR_TYPE_LABELS[calendar.calendarType] || calendar.calendarType}
                />
                <KV label="Status" value={calendar.active !== false ? 'Active' : 'Inactive'} />
              </div>

              <div className="rounded-md border border-border p-3">
                <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-content">
                  <Calendar className="h-3.5 w-3.5 text-content-muted" aria-hidden="true" />
                  Operating summary
                </h3>
                <KV label="Operating weekdays" value={summarizeOperatingWeekdays(weekdays)} />
                <KV label="Sunday rule" value={weekdays.includes(6) ? 'Open' : 'Closed'} />
                <KV
                  label="Holiday rule"
                  value={calendar.operatesOnPublicHolidays ? 'Operates on holidays' : 'Closed (no operations)'}
                />
                <KV label="Date-specific overrides" value={calOverrides.length} />
                <KV label="Assigned brands" value={usage.distinctBrands} />
                <KV label="Assigned processes" value={usage.distinctProcesses} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Weekly operating rules */}
              <div className="rounded-md border border-border p-3 lg:col-span-8">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-[13.5px] font-semibold text-content">Weekly operating rules</h3>
                  <button
                    type="button"
                    onClick={() => onEditCalendar(calendar, usage.rows.length)}
                    className="inline-flex h-7 items-center gap-1 rounded border border-border px-2 text-[11px] font-medium text-content-secondary hover:bg-surface-muted"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    Edit operating rules
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-border text-[11px] text-content-secondary">
                        <th className="py-1.5 pr-2 font-medium">Day</th>
                        <th className="py-1.5 pr-2 font-medium">Operating status</th>
                        <th className="py-1.5 pr-2 font-medium">Min. staffing</th>
                        <th className="py-1.5 font-medium">Assignment effort</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DAY_FULL.map((dayName, idx) => {
                        const isOpen = weekdays.includes(idx);
                        return (
                          <tr key={dayName} className="border-b border-border/50 last:border-b-0">
                            <td className="py-1.5 pr-2 font-medium text-content">{dayName}</td>
                            <td className="py-1.5 pr-2">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                                  isOpen
                                    ? 'bg-[#e8f5ee] text-[#16803d]'
                                    : 'bg-surface-muted text-content-secondary'
                                }`}
                              >
                                {isOpen ? 'Open' : 'Closed'}
                              </span>
                            </td>
                            <td className="py-1.5 pr-2 text-content-secondary">
                              {isOpen ? staffingSummary.staffing : '0 units'}
                            </td>
                            <td className="py-1.5 text-content-secondary">
                              {isOpen ? staffingSummary.effort : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Key holiday dates */}
              <div className="flex flex-col justify-between rounded-md border border-border p-3 lg:col-span-4">
                <div>
                  <h3 className="mb-2 text-[13.5px] font-semibold text-content">
                    Key dates ({year})
                  </h3>
                  {yearHolidays.length === 0 ? (
                    <p className="py-3 text-[12px] text-content-secondary">
                      No holidays configured for {year}.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-[12px]">
                      {yearHolidays.slice(0, 6).map((h) => (
                        <li key={h.id} className="flex items-start justify-between gap-2">
                          <span className="font-mono text-[11px] text-content-secondary">{h.date}</span>
                          <span className="truncate text-right font-medium text-content">{h.name}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onTabChange('holidays')}
                  className="mt-3 text-right text-[11.5px] font-semibold text-brand hover:underline"
                >
                  View all holidays →
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'rules' && (
          <div className="space-y-3 text-[12px]">
            <p className="rounded-md border border-[#cce4db] bg-[#eef7f3] px-3 py-2 text-brand">
              <strong>Precedence:</strong> Date-specific operating override &gt; Public holiday policy &gt; Recurring weekday rule.
            </p>
            <div className="rounded-md border border-border p-3">
              <KV label="Recurring operating days" value={summarizeOperatingWeekdays(weekdays)} />
              <KV
                label="Public holidays"
                value={calendar.operatesOnPublicHolidays ? 'Operating (open)' : 'Closed (no demand)'}
              />
              <KV label="Linked brand-process rules" value={usage.rows.length} />
              <KV label="Staffing range across linked rules" value={staffingSummary.staffing} />
              <KV label="Effort range across linked rules" value={staffingSummary.effort} />
            </div>
            <p className="text-[11.5px] text-content-secondary">
              Operating calendars control open/closed status only. Minimum staffing and assignment effort are configured on each Brand-Process rule in{' '}
              <Link to="/app/brands" className="font-medium text-brand hover:underline">
                Brands &amp; Processes Management
              </Link>
              .
            </p>
          </div>
        )}

        {activeTab === 'holidays' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] text-content-secondary">
                Workspace-wide public holidays and their effective outcome on <strong>{calendar.name}</strong>.
              </p>
              <button
                type="button"
                onClick={onAddHoliday}
                className="rounded-md bg-brand px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-brand-hover"
              >
                + Add holiday
              </button>
            </div>
            {yearHolidays.length === 0 ? (
              <p className="rounded border border-dashed border-border py-6 text-center text-[12px] text-content-secondary">
                No public holidays configured for {year}.
              </p>
            ) : (
              <div className="overflow-x-auto rounded border border-border px-3">
                <table className="w-full text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-border text-[11px] text-content-secondary">
                      <th className="py-2 pr-2 font-medium">Date</th>
                      <th className="py-2 pr-2 font-medium">Holiday name</th>
                      <th className="py-2 pr-2 font-medium">Outcome ({calendar.name})</th>
                      <th className="py-2 pr-2 font-medium">Winning rule</th>
                      <th className="py-2 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {yearHolidays.map((h) => {
                      const out = evaluateHolidayOutcome(calendar, h.date);
                      return (
                        <tr key={h.id} className="border-b border-border/50 last:border-b-0">
                          <td className="whitespace-nowrap py-2 pr-2 font-mono text-[11.5px] text-content-secondary">
                            {h.date}
                          </td>
                          <td className="py-2 pr-2 font-medium text-content">{h.name}</td>
                          <td className="py-2 pr-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                                out.open ? 'bg-[#e8f5ee] text-[#16803d]' : 'bg-surface-muted text-content-secondary'
                              }`}
                            >
                              {out.open ? 'Open' : 'Closed'}
                            </span>
                          </td>
                          <td className="py-2 pr-2 text-content-secondary">{out.rule}</td>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteHoliday(h)}
                              aria-label={`Delete ${h.name}`}
                              className="rounded p-1 text-content-secondary hover:bg-[#fdecec] hover:text-[#c93636]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'overrides' && (
          <div className="space-y-4">
            <div>
              <h3 className="mb-2 text-[13px] font-semibold text-content">
                Calendar operating overrides ({calOverrides.length})
              </h3>
              {calOverrides.length === 0 ? (
                <p className="rounded border border-dashed border-border py-4 text-center text-[12px] text-content-secondary">
                  No date-specific operating exceptions configured on this calendar.
                </p>
              ) : (
                <ul className="divide-y divide-border/50 rounded border border-border px-3 text-[12px]">
                  {calOverrides.map(([date, open]) => (
                    <li key={date} className="flex items-center justify-between py-2">
                      <span className="font-mono text-content-secondary">{date}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                          open ? 'bg-[#e8f5ee] text-[#16803d]' : 'bg-surface-muted text-content-secondary'
                        }`}
                      >
                        {open ? 'Open exception' : 'Closed exception'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-[13px] font-semibold text-content">
                Brand-process date staffing overrides ({bpDateOverrideRows.length})
              </h3>
              {bpDateOverrideRows.length === 0 ? (
                <p className="rounded border border-dashed border-border py-4 text-center text-[12px] text-content-secondary">
                  No date-specific staffing overrides on linked brand-process configurations.
                </p>
              ) : (
                <ul className="divide-y divide-border/50 rounded border border-border px-3 text-[12px]">
                  {bpDateOverrideRows.map((row) => (
                    <li key={row.id} className="flex items-center justify-between py-2">
                      <span>
                        <strong className="text-content">{brandsById[row.bp.brandId]?.name || row.bp.brandId}</strong>{' '}
                        · {processesById[row.bp.processId]?.code || row.bp.processId} ·{' '}
                        <span className="font-mono text-content-secondary">{row.date}</span>
                      </span>
                      <span className="font-semibold tabular-nums text-content">{row.required} units</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {activeTab === 'usage' && (
          <div>
            {usage.rows.length === 0 ? (
              <p className="rounded border border-dashed border-border py-6 text-center text-[12px] text-content-secondary">
                No active brand-process configurations currently use this calendar.
              </p>
            ) : (
              <div className="overflow-x-auto rounded border border-border px-3">
                <table className="w-full text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-border text-[11px] text-content-secondary">
                      <th className="py-2 pr-2 font-medium">Brand</th>
                      <th className="py-2 pr-2 font-medium">Pod</th>
                      <th className="py-2 pr-2 font-medium">Process</th>
                      <th className="py-2 pr-2 font-medium">Source</th>
                      <th className="py-2 pr-2 text-right font-medium">Min staff</th>
                      <th className="py-2 text-right font-medium">Effort</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usage.rows.map((bp) => {
                      const brand = brandsById[bp.brandId];
                      const proc = processesById[bp.processId];
                      const pod = brand ? podsById[brand.podId] : null;
                      return (
                        <tr key={bp.id} className="border-b border-border/50 last:border-b-0">
                          <td className="py-2 pr-2 font-medium text-content">
                            <Link
                              to={`/app/brands?brandId=${encodeURIComponent(bp.brandId)}`}
                              className="hover:text-brand hover:underline"
                            >
                              {brand?.name || bp.brandId}
                            </Link>
                          </td>
                          <td className="py-2 pr-2 text-content-secondary">{pod?.name || '—'}</td>
                          <td className="py-2 pr-2 text-content-secondary">
                            {proc ? `${proc.name} (${proc.code})` : bp.processId}
                          </td>
                          <td className="py-2 pr-2 text-[11px] text-content-secondary">
                            {bp.assignmentSource}
                          </td>
                          <td className="py-2 pr-2 text-right tabular-nums text-content">
                            {bp.minimumStaff}
                          </td>
                          <td className="py-2 text-right tabular-nums text-content-secondary">
                            {bp.effortMinutes}m
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
