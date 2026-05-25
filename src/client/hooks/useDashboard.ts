import { useEffect, useState, useCallback } from 'react';
import type { DashboardResponse } from '../../shared/api';

type State = {
  data: DashboardResponse | null;
  loading: boolean;
  error: string | null;
};

export function useDashboard(): State & { refresh: () => void } {
  const [state, setState] = useState<State>({ data: null, loading: true, error: null });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await fetch('/api/dashboard');
      if (!res.ok) {
        setState({ data: null, loading: false, error: `HTTP ${res.status}` });
        return;
      }
      const json = (await res.json()) as DashboardResponse;
      setState({ data: json, loading: false, error: null });
    } catch (err) {
      setState({ data: null, loading: false, error: String(err) });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { ...state, refresh: load };
}
