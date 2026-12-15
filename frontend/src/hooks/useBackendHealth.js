import { useCallback, useEffect, useState } from 'react';
import { fetchHealth } from '../services/api.js';

/**
 * Checks backend connectivity via GET /api/v1/health.
 * Returns distinct states: 'loading' | 'connected' | 'unavailable'.
 */
export function useBackendHealth() {
  const [state, setState] = useState({
    status: 'loading',
    data: null,
    error: null,
  });

  const checkHealth = useCallback(async (signal) => {
    setState((prev) => ({ ...prev, status: 'loading', error: null }));
    try {
      const data = await fetchHealth(signal);
      if (signal?.aborted) return;
      if (data && data.status === 'ok') {
        setState({ status: 'connected', data, error: null });
      } else {
        setState({
          status: 'unavailable',
          data: null,
          error: 'Unexpected health response from backend.',
        });
      }
    } catch (error) {
      if (error?.name === 'AbortError' || signal?.aborted) return;
      setState({
        status: 'unavailable',
        data: null,
        error: error?.message || 'Backend API is unavailable.',
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    checkHealth(controller.signal);
    return () => controller.abort();
  }, [checkHealth]);

  return {
    ...state,
    retry: () => checkHealth(),
  };
}
