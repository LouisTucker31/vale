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

// Older saves may hold official long country names; show the everyday one instead
const LONG_NAMES: Record<string, string> = {
  'United Kingdom of Great Britain and Northern Ireland': 'United Kingdom',
  'United Kingdom of Great Britain and Northern Ireland (the)': 'United Kingdom',
  'United States of America': 'United States',
  'United States of America (the)': 'United States',
  'Russian Federation': 'Russia',
  'Korea (the Republic of)': 'South Korea',
  'Netherlands (the)': 'Netherlands',
  'Viet Nam': 'Vietnam'
};
const tidy = <T extends Place | null>(p: T): T => (p && LONG_NAMES[p.region] ? { ...p, region: LONG_NAMES[p.region] } : p);

export const store = {
  getPlaces: () => read<Place[]>(K.places, []).map(tidy),
  setPlaces: (p: Place[]) => write(K.places, p),
  getSelected: () => tidy(read<Place | null>(K.selected, null)),
  setSelected: (p: Place) => write(K.selected, p),
  getSettings: () => ({ temp: 'c', wind: 'mph', autoNearest: true, ...read<Partial<Settings>>(K.settings, {}) }) as Settings,
  setSettings: (s: Settings) => write(K.settings, s),
  getForecast: (p: Pick<Place, 'lat' | 'lon'>) => read<CachedForecast | null>(K.forecast(p), null),
  setForecast: (p: Pick<Place, 'lat' | 'lon'>, c: CachedForecast) => write(K.forecast(p), c)
};
