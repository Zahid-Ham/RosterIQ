import { useCallback, useEffect, useState } from 'react';
import {
  allocationsApi,
  auditEventsApi,
  brandProcessesApi,
  brandsApi,
  calendarsApi,
  employeesApi,
  podsApi,
  processesApi,
} from '../services/resources.js';

export function useBrandManagement() {
  const [brands, setBrands] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [brandProcesses, setBrandProcesses] = useState([]);
  const [pods, setPods] = useState([]);
  const [calendars, setCalendars] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [allocations, setAllocations] = useState([]);

  const [auditEvents, setAuditEvents] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAll = useCallback(async (signal) => {
    setLoading(true);
    setError(null);
    try {
      const [bRes, pRes, bpRes, podRes, calRes, empRes, alcRes] = await Promise.all([
        brandsApi.listAll({}, signal),
        processesApi.listAll({}, signal),
        brandProcessesApi.listAll({}, signal),
        podsApi.listAll({}, signal),
        calendarsApi.listAll({}, signal),
        employeesApi.listAll({}, signal),
        allocationsApi.listAll({}, signal),
      ]);
      if (signal?.aborted) return;
      setBrands(bRes.items || []);
      setProcesses(pRes.items || []);
      setBrandProcesses(bpRes.items || []);
      setPods(podRes.items || []);
      setCalendars(calRes.items || []);
      setEmployees(empRes.items || []);
      setAllocations(alcRes.items || []);
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return;
      setError(err?.message || 'Failed to load brands and processes.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll]);

  const loadAuditForBrand = useCallback(async (brandId, bpIds = []) => {
    if (!brandId) {
      setAuditEvents([]);
      return;
    }
    setAuditLoading(true);
    try {
      const res = await auditEventsApi.list({ pageSize: 100 });
      const bpSet = new Set(bpIds);
      const items = (res.items || []).filter(
        (ev) =>
          ev.entityId === brandId ||
          bpSet.has(ev.entityId) ||
          ev.changedFields?.brandId === brandId
      );
      setAuditEvents(items);
    } catch {
      setAuditEvents([]);
    } finally {
      setAuditLoading(false);
    }
  }, []);

  return {
    brands,
    processes,
    brandProcesses,
    pods,
    calendars,
    employees,
    allocations,
    auditEvents,
    auditLoading,
    loadAuditForBrand,
    loading,
    error,
    refresh: () => loadAll(),
  };
}
