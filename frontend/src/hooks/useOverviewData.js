import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { demoApi } from '../services/resources.js';
import { overviewApi } from '../services/overview.js';

export function useOverviewData(year, month, rosterId = null) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Preserve initialization across dashboard refreshes
  // and changes to the selected month or roster.
  const initializedRef = useRef(false);
  const initializationPromiseRef = useRef(null);

  // Prevent outdated requests from overwriting newer data.
  const requestControllerRef = useRef(null);

  const ensureInitialized = useCallback(async () => {
    if (initializedRef.current) {
      return;
    }

    // Reuse initialization if another request is already
    // initializing the workspace.
    if (!initializationPromiseRef.current) {
      initializationPromiseRef.current = Promise.resolve()
        .then(() => demoApi.initialize('feasible_baseline', false))
        .then(() => {
          initializedRef.current = true;
        })
        .finally(() => {
          initializationPromiseRef.current = null;
        });
    }

    await initializationPromiseRef.current;
  }, []);

  const load = useCallback(async () => {
    // Cancel any previous overview request.
    requestControllerRef.current?.abort();

    const controller = new AbortController();
    const { signal } = controller;

    requestControllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      // Initialize only once during this hook's lifetime.
      await ensureInitialized();

      if (signal.aborted) {
        return;
      }

      const res = await overviewApi.get(
        {
          year,
          month,
          rosterId,
        },
        signal
      );

      if (!signal.aborted) {
        setData(res);
      }
    } catch (err) {
      if (err?.name === 'AbortError' || signal.aborted) {
        return;
      }

      setError(
        err?.message || 'Failed to load operations overview.'
      );
    } finally {
      if (
        !signal.aborted &&
        requestControllerRef.current === controller
      ) {
        setLoading(false);
        requestControllerRef.current = null;
      }
    }
  }, [year, month, rosterId, ensureInitialized]);

  useEffect(() => {
    load();

    return () => {
      requestControllerRef.current?.abort();
    };
  }, [load]);

  const refresh = useCallback(() => {
    return load();
  }, [load]);

  return {
    data,
    loading,
    error,
    refresh,
  };
}
