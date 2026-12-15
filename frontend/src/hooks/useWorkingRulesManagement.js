import { useCallback, useEffect, useState } from 'react';
import {
  brandProcessesApi,
  brandsApi,
  calendarsApi,
  holidaysApi,
  podsApi,
  processesApi,
} from '../services/resources.js';

export function useWorkingRulesManagement() {
  const [calendars, setCalendars] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [brands, setBrands] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [brandProcesses, setBrandProcesses] = useState([]);
  const [pods, setPods] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAll = useCallback(async (signal) => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, hRes, bRes, pRes, bpRes, podRes] = await Promise.all([
        calendarsApi.listAll({}, signal),
        holidaysApi.listAll({}, signal),
        brandsApi.listAll({}, signal),
        processesApi.listAll({}, signal),
        brandProcessesApi.listAll({}, signal),
        podsApi.listAll({}, signal),
      ]);
      if (signal?.aborted) return;
      setCalendars(cRes.items || []);
      setHolidays(hRes.items || []);
      setBrands(bRes.items || []);
      setProcesses(pRes.items || []);
      setBrandProcesses(bpRes.items || []);
      setPods(podRes.items || []);
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return;
      setError(err?.message || 'Failed to load working rules.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll]);

  return {
    calendars,
    holidays,
    brands,
    processes,
    brandProcesses,
    pods,
    loading,
    error,
    refresh: () => loadAll(),
  };
}
