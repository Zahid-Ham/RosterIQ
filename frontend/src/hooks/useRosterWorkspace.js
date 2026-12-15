import { useCallback, useEffect, useState } from 'react';
import { rostersApi } from '../services/rosters.js';
import {
  absencesApi,
  allocationsApi,
  brandProcessesApi,
  brandsApi,
  calendarsApi,
  demoApi,
  employeesApi,
  holidaysApi,
  podsApi,
  processesApi,
} from '../services/resources.js';

/**
 * Loads all resources and the complete un-truncated data for the selected
 * persisted roster revision so all five stakeholder views share one source of truth.
 */
export function useRosterWorkspace(year, month, requestedRosterId = null) {
  const [rosters, setRosters] = useState([]);
  const [activeRoster, setActiveRoster] = useState(null);
  const [days, setDays] = useState([]);
  const [coverage, setCoverage] = useState([]);
  const [conflicts, setConflicts] = useState([]);
  const [revisions, setRevisions] = useState([]);

  const [resources, setResources] = useState({
    employees: [],
    pods: [],
    brands: [],
    processes: [],
    brandProcesses: [],
    allocations: [],
    absences: [],
    calendars: [],
    holidays: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadWorkspace = useCallback(
    async (signal) => {
      setLoading(true);
      setError(null);
      try {
        await demoApi.initialize('feasible_baseline', false);

        const [empRes, podRes, brdRes, prcRes, bpRes, alcRes, absRes, calRes, holRes, rosRes] =
          await Promise.all([
            employeesApi.listAll({}, signal),
            podsApi.listAll({}, signal),
            brandsApi.listAll({}, signal),
            processesApi.listAll({}, signal),
            brandProcessesApi.listAll({}, signal),
            allocationsApi.listAll({ active: true }, signal),
            absencesApi.listAll({}, signal),
            calendarsApi.listAll({}, signal),
            holidaysApi.listAll({}, signal),
            rostersApi.listAll({ year, month }, signal),
          ]);

        if (signal?.aborted) return;

        setResources({
          employees: empRes.items || [],
          pods: podRes.items || [],
          brands: brdRes.items || [],
          processes: prcRes.items || [],
          brandProcesses: bpRes.items || [],
          allocations: alcRes.items || [],
          absences: absRes.items || [],
          calendars: calRes.items || [],
          holidays: holRes.items || [],
        });

        const monthRosters = rosRes.items || [];
        setRosters(monthRosters);

        let chosen = null;
        if (requestedRosterId) {
          chosen = monthRosters.find((r) => r.id === requestedRosterId) || null;
          if (!chosen) {
            try {
              chosen = await rostersApi.get(requestedRosterId, signal);
            } catch {
              chosen = null;
            }
          }
        }
        if (!chosen) {
          chosen =
            monthRosters.find((r) => r.lifecycleStatus !== 'archived') ||
            monthRosters[0] ||
            null;
        }

        if (!chosen) {
          setActiveRoster(null);
          setDays([]);
          setCoverage([]);
          setConflicts([]);
          setRevisions([]);
          return;
        }

        setActiveRoster(chosen);

        // Fetch full un-truncated revision data across pages
        const [daysRes, covRes, cnfRes, revRes] = await Promise.all([
          rostersApi.getAllDays(chosen.id, { revision: chosen.revision }, signal),
          rostersApi.getAllCoverage(chosen.id, { revision: chosen.revision }, signal),
          rostersApi.getAllConflicts(chosen.id, { revision: chosen.revision }, signal),
          rostersApi.listRevisions(chosen.id, signal),
        ]);

        if (signal?.aborted) return;

        setDays(daysRes.items || []);
        setCoverage(covRes.items || []);
        setConflicts(cnfRes.items || []);
        setRevisions(revRes || []);
      } catch (err) {
        if (err?.name === 'AbortError' || signal?.aborted) return;
        setError(err?.message || 'Failed to load roster workspace.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [year, month, requestedRosterId]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadWorkspace(controller.signal);
    return () => controller.abort();
  }, [loadWorkspace]);

  return {
    rosters,
    activeRoster,
    days,
    coverage,
    conflicts,
    revisions,
    resources,
    loading,
    error,
    refresh: () => loadWorkspace(),
  };
}
