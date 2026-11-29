import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchForecast } from './api';
import { store } from './storage';
import type { Forecast, Place } from './types';

const STALE_MS = 10 * 60 * 1000;

interface State {
  data: Forecast | null;
  fetchedAt: number | null;
  loading: boolean;
  error: string | null;
}

export function useWeather(place: Place | null, online: boolean) {
  const [state, setState] = useState<State>(() => {
    const c = place ? store.getForecast(place) : null;
    return { data: c?.data ?? null, fetchedAt: c?.fetchedAt ?? null, loading: false, error: null };
  });
  const ctrl = useRef<AbortController | null>(null);
  const fetchedAtRef = useRef<number | null>(state.fetchedAt);
  fetchedAtRef.current = state.fetchedAt;

  const refresh = useCallback(async () => {
    if (!place) return;
    if (!navigator.onLine) {
      setState((s) => ({ ...s, loading: false }));
      return;
    }
    ctrl.current?.abort();
    const ac = new AbortController();
    ctrl.current = ac;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fetchForecast(place.lat, place.lon, ac.signal);
      const fetchedAt = Date.now();
      store.setForecast(place, { data, fetchedAt });
      setState({ data, fetchedAt, loading: false, error: null });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      setState((s) => ({ ...s, loading: false, error: (e as Error).message || 'Could not load weather' }));
    }
  }, [place?.lat, place?.lon]); // eslint-disable-line react-hooks/exhaustive-deps

  // Place changed: show cached data instantly, then fetch fresh
  useEffect(() => {
    if (!place) return;
    const c = store.getForecast(place);
    setState({ data: c?.data ?? null, fetchedAt: c?.fetchedAt ?? null, loading: false, error: null });
    refresh();
    return () => ctrl.current?.abort();
  }, [refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  // Back online: refresh immediately
  useEffect(() => {
    if (online) refresh();
  }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  // Returning to the app from the background: refresh if stale
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'visible') return;
      const t = fetchedAtRef.current;
      if (!t || Date.now() - t > STALE_MS) refresh();
    };
    document.addEventListener('visibilitychange', onVis);
    const timer = setInterval(onVis, STALE_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      clearInterval(timer);
    };
  }, [refresh]);

  return { ...state, refresh };
}
