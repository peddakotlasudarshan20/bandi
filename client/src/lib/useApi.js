import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

// Loads `path`, and loads again when it changes. A null path loads nothing.
export function useApi(path) {
  const [state, setState] = useState({ path: null, data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => setState({ path, data, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ path, data: null, error });
      });
    return () => controller.abort();
  }, [path, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const setData = useCallback((data) => setState((s) => ({ ...s, data })), []);
  return { data: state.data, error: state.error, loading: Boolean(path) && state.path !== path, reload, setData };
}
