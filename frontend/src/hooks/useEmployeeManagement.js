import { useCallback, useEffect, useState } from 'react';
import {
  absencesApi,
  allocationsApi,
  auditEventsApi,
  brandProcessesApi,
  brandsApi,
  calendarsApi,
  employeesApi,
  podsApi,
  processesApi,
} from '../services/resources.js';
import { rostersApi } from '../services/rosters.js';

export function useEmployeeManagement(year = 2026, month = 12) {
  const [employees, setEmployees] = useState([]);
  const [pods, setPods] = useState([]);
  const [brands, setBrands] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [brandProcesses, setBrandProcesses] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [absences, setAbsences] = useState([]);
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
        const [empRes, podRes, brdRes, prcRes, bpRes, alcRes, absRes, calRes] =
          await Promise.all([
            employeesApi.listAll({}, signal),
            podsApi.listAll({}, signal),
            brandsApi.listAll({}, signal),
            processesApi.listAll({}, signal),
            brandProcessesApi.listAll({}, signal),
            allocationsApi.listAll({}, signal),
            absencesApi.listAll({}, signal),
            calendarsApi.listAll({}, signal),
          ]);

        if (signal?.aborted) return;

        setEmployees(empRes.items || []);
        setPods(podRes.items || []);
        setBrands(brdRes.items || []);
        setProcesses(prcRes.items || []);
        setBrandProcesses(bpRes.items || []);
        setAllocations(alcRes.items || []);
        setAbsences(absRes.items || []);
        setCalendars(calRes.items || []);

        // Load optional current-month roster workload independently so secondary failure never blocks employee management.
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
          setSecondaryWarning(secErr?.message || 'Optional roster workload summary is currently unavailable.');
        }
      } catch (err) {
        if (err?.name === 'AbortError' || signal?.aborted) return;
        setError(err?.message || 'Failed to load employees.');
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
          ev.changedFields?.id === employeeId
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
    brands,
    processes,
    brandProcesses,
    allocations,
    absences,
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
