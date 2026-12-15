import { useCallback, useEffect, useState } from 'react';
import {
  allocationsApi,
  auditEventsApi,
  brandProcessesApi,
  brandsApi,
  employeesApi,
  podsApi,
  processesApi,
} from '../services/resources.js';

export function usePodManagement() {
  const [pods, setPods] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [brands, setBrands] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [brandProcesses, setBrandProcesses] = useState([]);
  const [allocations, setAllocations] = useState([]);

  const [auditEvents, setAuditEvents] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAll = useCallback(async (signal) => {
    setLoading(true);
    setError(null);
    try {
      const [podRes, empRes, brdRes, prcRes, bpRes, alcRes] = await Promise.all([
        podsApi.listAll({}, signal),
        employeesApi.listAll({}, signal),
        brandsApi.listAll({}, signal),
        processesApi.listAll({}, signal),
        brandProcessesApi.listAll({}, signal),
        allocationsApi.listAll({}, signal),
      ]);
      if (signal?.aborted) return;
      setPods(podRes.items || []);
      setEmployees(empRes.items || []);
      setBrands(brdRes.items || []);
      setProcesses(prcRes.items || []);
      setBrandProcesses(bpRes.items || []);
      setAllocations(alcRes.items || []);
    } catch (err) {
      if (err?.name === 'AbortError' || signal?.aborted) return;
      setError(err?.message || 'Failed to load pods and allocations.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll]);

  const loadAuditForPod = useCallback(async (podId) => {
    if (!podId) {
      setAuditEvents([]);
      return;
    }
    setAuditLoading(true);
    try {
      const res = await auditEventsApi.list({ pageSize: 100 });
      const items = (res.items || []).filter(
        (ev) => ev.entityId === podId || ev.changedFields?.podId === podId
      );
      setAuditEvents(items);
    } catch {
      setAuditEvents([]);
    } finally {
      setAuditLoading(false);
    }
  }, []);

  return {
    pods,
    employees,
    brands,
    processes,
    brandProcesses,
    allocations,
    auditEvents,
    auditLoading,
    loadAuditForPod,
    loading,
    error,
    refresh: () => loadAll(),
  };
}
