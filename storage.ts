import type { CachedForecast, Place, Settings } from './types';

const K = {
  places: 'wx:places',
  selected: 'wx:selected',
  settings: 'wx:settings',
  forecast: (p: Pick<Place, 'lat' | 'lon'>) => `wx:fc:${p.lat.toFixed(2)},${p.lon.toFixed(2)}`
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable – app still works */
  }
}

export const store = {
  getPlaces: () => read<Place[]>(K.places, []),
  setPlaces: (p: Place[]) => write(K.places, p),
  getSelected: () => read<Place | null>(K.selected, null),
  setSelected: (p: Place) => write(K.selected, p),
  getSettings: () => read<Settings>(K.settings, { temp: 'c', wind: 'mph' }),
  setSettings: (s: Settings) => write(K.settings, s),
  getForecast: (p: Pick<Place, 'lat' | 'lon'>) => read<CachedForecast | null>(K.forecast(p), null),
  setForecast: (p: Pick<Place, 'lat' | 'lon'>, c: CachedForecast) => write(K.forecast(p), c)
};
