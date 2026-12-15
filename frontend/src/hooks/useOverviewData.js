import { useCallback, useEffect, useState } from 'react';
import { demoApi } from '../services/resources.js';
import { overviewApi } from '../services/overview.js';

export function useOverviewData(year, month, rosterId = null) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(
    async (signal) => {
      setLoading(true);
      setError(null);
      try {
        // Idempotently ensure the local demo workspace exists without resetting user data
        await demoApi.initialize('feasible_baseline', false);
        const res = await overviewApi.get({ year, month, rosterId }, signal);
        if (!signal?.aborted) {
          setData(res);
        }
      } catch (err) {
        if (err?.name === 'AbortError' || signal?.aborted) return;
        setError(err?.message || 'Failed to load operations overview.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [year, month, rosterId]
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return { data, loading, error, refresh: () => load() };
}
