import { useCallback, useEffect, useState } from 'react';
import {
  absencesApi,
  auditEventsApi,
  calendarsApi,
  employeesApi,
  holidaysApi,
  podsApi,
} from '../services/resources.js';
import { rostersApi } from '../services/rosters.js';

export function useAvailabilityManagement(year, month) {
  const [employees, setEmployees] = useState([]);
  const [pods, setPods] = useState([]);
  const [absences, setAbsences] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [calendars, setCalendars] = useState([]);
  const [activeRoster, setActiveRoster] = useState(null);
  const [rosterDays, setRosterDays] = useState([]);

  const [auditEvents, setAuditEvents] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [secondaryWarning, setSecondaryWarning] = useState(null);

  const loadAll = useCallback(
    async (signal) => {
      setLoading(true);
      setError(null);
      setSecondaryWarning(null);
      try {
        const [empRes, podRes, absRes, holRes, calRes] = await Promise.all([
          employeesApi.listAll({}, signal),
          podsApi.listAll({}, signal),
          absencesApi.listAll({}, signal),
          holidaysApi.listAll({}, signal),
          calendarsApi.listAll({}, signal),
        ]);
        if (signal?.aborted) return;
        setEmployees(empRes.items || []);
        setPods(podRes.items || []);
        setAbsences(absRes.items || []);
        setHolidays(holRes.items || []);
        setCalendars(calRes.items || []);

        // Load optional roster schedule independently so roster errors never block leave management.
        try {
          const rosRes = await rostersApi.listAll({ year, month }, signal);
          if (signal?.aborted) return;
          const monthRosters = rosRes.items || [];
          const preferred =
            monthRosters.find((r) => r.lifecycleStatus === 'published') ||
            monthRosters.find((r) => r.lifecycleStatus !== 'archived') ||
            null;
          setActiveRoster(preferred);

          if (preferred) {
            const daysRes = await rostersApi.getAllDays(
              preferred.id,
              { revision: preferred.revision },
              signal
            );
            if (!signal?.aborted) setRosterDays(daysRes.items || []);
          } else {
            setRosterDays([]);
          }
        } catch (secErr) {
          if (secErr?.name === 'AbortError' || signal?.aborted) return;
          setActiveRoster(null);
          setRosterDays([]);
          setSecondaryWarning(secErr?.message || 'Optional roster schedule data is currently unavailable.');
        }
      } catch (err) {
        if (err?.name === 'AbortError' || signal?.aborted) return;
        setError(err?.message || 'Failed to load availability data.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [year, month]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll]);

  const loadAuditForEmployee = useCallback(async (employeeId) => {
    if (!employeeId) {
      setAuditEvents([]);
      return;
    }
    setAuditLoading(true);
    try {
      const res = await auditEventsApi.list({ pageSize: 100 });
      const items = (res.items || []).filter(
        (ev) =>
          ev.entityId === employeeId ||
          ev.changedFields?.employeeId === employeeId ||
          ev.entityType === 'absence'
      );
      setAuditEvents(items);
    } catch {
      setAuditEvents([]);
    } finally {
      setAuditLoading(false);
    }
  }, []);

  return {
    employees,
    pods,
    absences,
    holidays,
    calendars,
    activeRoster,
    rosterDays,
    auditEvents,
    auditLoading,
    loadAuditForEmployee,
    loading,
    error,
    secondaryWarning,
    refresh: () => loadAll(),
  };
}
