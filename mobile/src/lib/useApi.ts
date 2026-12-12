import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from './api';

/** Small data hook: { data, loading, error, refreshing, reload, refresh, setData }. */
export function useApi<T>(fetcher: () => Promise<T>, deps: unknown[] = [], opts: { enabled?: boolean } = {}) {
  const enabled = opts.enabled !== false;
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  const run = useCallback(
    async (mode: 'load' | 'refresh' = 'load') => {
      if (!enabled) return;
      if (mode === 'refresh') setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await fetcher();
        if (alive.current) setData(result);
      } catch (e) {
        if (alive.current) setError(errorMessage(e));
      } finally {
        if (alive.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabled, ...deps],
  );

  useEffect(() => {
    alive.current = true;
    run('load');
    return () => {
      alive.current = false;
    };
  }, [run]);

  return {
    data,
    setData,
    loading,
    error,
    refreshing,
    reload: () => run('load'),
    refresh: () => run('refresh'),
  };
}
