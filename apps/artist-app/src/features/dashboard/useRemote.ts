import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../../../../shared/src/utils/api';
import { t } from '../../i18n';

/** A message that is safe to show: the API's own message, or a plain fallback. */
export const errorText = (err: unknown): string => {
  if (err instanceof ApiError && err.message) return err.message;
  return t('common.errorGeneric');
};

export const isNotVerifiedError = (err: unknown) => err instanceof ApiError && err.code === 'artist_not_verified';

/**
 * Loads one API resource for a screen: first load, pull-to-refresh and retry.
 * `load` may change between renders; the latest one is always used.
 */
export function useRemote<T>(load: () => Promise<T>, deps: ReadonlyArray<unknown> = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const loadRef = useRef(load);
  loadRef.current = load;
  const alive = useRef(true);

  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );

  const run = useCallback(async (mode: 'initial' | 'refresh') => {
    if (mode === 'refresh') setRefreshing(true);
    else setLoading(true);
    try {
      const next = await loadRef.current();
      if (alive.current) {
        setData(next);
        setError(null);
      }
    } catch (err) {
      if (alive.current) setError(errorText(err));
    } finally {
      if (alive.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    run('initial');
    // Callers pass the values that should trigger a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const refresh = useCallback(() => run('refresh'), [run]);
  const reload = useCallback(() => run('initial'), [run]);

  return { data, setData, error, loading, refreshing, refresh, reload };
}
