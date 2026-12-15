import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { emitTourEvent } from '../guided-experience/tourEvents.js';
import { TOUR_EVENTS } from '../guided-experience/constants.js';
import { Plus } from 'lucide-react';
import { ErrorState } from '../components/common/ErrorState.jsx';
import { LoadingState } from '../components/common/LoadingState.jsx';
import { CalendarDirectoryMetrics } from '../components/working-rules/CalendarDirectoryMetrics.jsx';
import { CalendarDirectoryPanel } from '../components/working-rules/CalendarDirectoryPanel.jsx';
import { CalendarProfileWorkspace } from '../components/working-rules/CalendarProfileWorkspace.jsx';
import {
  CalendarFormDialog,
  HolidayFormDialog,
} from '../components/working-rules/WorkingRulesDialogs.jsx';
import { useWorkingRulesManagement } from '../hooks/useWorkingRulesManagement.js';
import { calendarsApi, holidaysApi } from '../services/resources.js';
import {
  computeCalendarDirectoryMetrics,
  filterCalendars,
} from '../utils/workingRulesUtils.js';

const DEFAULT_FILTERS = { search: '', status: 'all' };

export function WorkingRulesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedCalId = searchParams.get('calendarId') || null;
  const activeTab = searchParams.get('tab') || 'overview';
  const year = Number(searchParams.get('year')) || 2026;

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [feedback, setFeedback] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [calModal, setCalModal] = useState({ open: false, editing: null, usageCount: 0 });
  const [holModalOpen, setHolModalOpen] = useState(false);

  const data = useWorkingRulesManagement();

  const metrics = useMemo(
    () =>
      data.loading || data.error
        ? null
        : computeCalendarDirectoryMetrics({
            calendars: data.calendars,
            brands: data.brands,
            brandProcesses: data.brandProcesses,
            holidays: data.holidays,
            year,
          }),
    [data.loading, data.error, data.calendars, data.brands, data.brandProcesses, data.holidays, year]
  );

  const filteredCalendars = useMemo(
    () => filterCalendars(data.calendars, filters),
    [data.calendars, filters]
  );

  const selectedCalendar = useMemo(() => {
    if (requestedCalId) {
      const exact = (data.calendars || []).find((c) => c.id === requestedCalId);
      if (exact) return exact;
    }
    return filteredCalendars[0] || null;
  }, [requestedCalId, data.calendars, filteredCalendars]);

  const updateParams = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === null || v === undefined || v === '') next.delete(k);
      else next.set(k, String(v));
    });
    setSearchParams(next, { replace: true });
  };

  const handleSaveCalendar = async (payload, target) => {
    setActionError(null);
    if (target) {
      await calendarsApi.update(target.id, payload);
      setFeedback(`Updated calendar ${payload.name}.`);
    } else {
      const created = await calendarsApi.create(payload);
      setFeedback(`Created calendar ${payload.name}.`);
      if (created?.id) updateParams({ calendarId: created.id, tab: 'overview' });
    }
    await data.refresh();
  };

  const handleAddHoliday = async (payload) => {
    setActionError(null);
    await holidaysApi.create(payload);
    setFeedback(`Added holiday ${payload.name} (${payload.date}).`);
    await data.refresh();
  };

  const handleDeleteHoliday = async (hol) => {
    setActionError(null);
    try {
      await holidaysApi.remove(hol.id);
      setFeedback(`Removed holiday ${hol.name}.`);
      await data.refresh();
    } catch (err) {
      setActionError(err?.message || 'Unable to remove holiday.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-5 lg:px-7">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-content">
            Working Rules &amp; Calendars Management
          </h1>
          <p className="mt-1 text-[13.5px] text-content-secondary">
            Configure operating calendars, weekday rules, holidays and staffing overrides for brand operations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCalModal({ open: true, editing: null, usageCount: 0 })}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand px-3.5 text-[13px] font-semibold text-white hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add calendar
          </button>
          <button
            type="button"
            onClick={() => setHolModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3.5 text-[13px] font-medium text-content hover:bg-surface-muted"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add holiday
          </button>
        </div>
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
        <CalendarDirectoryMetrics metrics={metrics} year={year} loading={data.loading} />
      </div>

      {data.loading ? (
        <LoadingState message="Loading working rules…" />
      ) : data.error ? (
        <ErrorState title="Could not load working rules" message={data.error} onRetry={data.refresh} />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="xl:col-span-4">
            <CalendarDirectoryPanel
              filteredCalendars={filteredCalendars}
              filters={filters}
              onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
              onClearFilters={() => setFilters(DEFAULT_FILTERS)}
              selectedId={selectedCalendar?.id || null}
              onSelect={(id) => {
                updateParams({ calendarId: id });
                emitTourEvent(TOUR_EVENTS.CALENDAR_SELECTED, { calendarId: id });
              }}
            />
          </div>
          <div data-tour="operating-rules" className="xl:col-span-8">
            <CalendarProfileWorkspace
              calendar={selectedCalendar}
              activeTab={activeTab}
              onTabChange={(tab) => updateParams({ tab, calendarId: selectedCalendar?.id || null })}
              year={year}
              holidays={data.holidays}
              brands={data.brands}
              processes={data.processes}
              brandProcesses={data.brandProcesses}
              pods={data.pods}
              onEditCalendar={(cal, usageCount) => setCalModal({ open: true, editing: cal, usageCount })}
              onDeleteHoliday={handleDeleteHoliday}
              onAddHoliday={() => setHolModalOpen(true)}
            />
          </div>
        </div>
      )}

      <CalendarFormDialog
        open={calModal.open}
        editing={calModal.editing}
        usageCount={calModal.usageCount}
        onClose={() => setCalModal({ open: false, editing: null, usageCount: 0 })}
        onSave={handleSaveCalendar}
      />

      <HolidayFormDialog
        open={holModalOpen}
        onClose={() => setHolModalOpen(false)}
        onSave={handleAddHoliday}
      />
    </div>
  );
}
