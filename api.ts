import type { Forecast, Place } from './types';

const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search';
// Free, keyless client-side reverse geocoder (used only to name your GPS location)
const REVERSE = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

const CURRENT = [
  'temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'is_day', 'weather_code',
  'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m', 'precipitation', 'pressure_msl'
];
const HOURLY = [
  'temperature_2m', 'weather_code', 'precipitation_probability', 'is_day', 'apparent_temperature',
  'precipitation', 'snowfall', 'snow_depth', 'wind_speed_10m', 'wind_gusts_10m', 'wind_direction_10m',
  'visibility', 'relative_humidity_2m', 'pressure_msl', 'cape'
];
const DAILY = [
  'weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max', 'sunrise', 'sunset',
  'uv_index_max', 'precipitation_sum', 'snowfall_sum', 'sunshine_duration', 'daylight_duration',
  'wind_speed_10m_max', 'wind_gusts_10m_max', 'wind_direction_10m_dominant'
];

function request(lat: number, lon: number, model: string | null, signal?: AbortSignal) {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    current: CURRENT.join(','),
    hourly: HOURLY.join(','),
    minutely_15: 'precipitation,snowfall',
    daily: DAILY.join(','),
    timezone: 'auto',
    forecast_days: model ? '7' : '10',
    wind_speed_unit: 'kmh'
  });
  if (model) params.set('models', model);
  return fetch(`${FORECAST}?${params}`, { signal }).then((res) => {
    if (!res.ok) throw new Error(`Forecast request failed (${res.status})`);
    return res.json();
  });
}

type Series = Record<string, unknown[]> & { time: string[] };

/** Overlay `top` onto `base`, time-step by time-step: use top's value wherever it has one. */
function overlay(base: Series | undefined, top: Series | undefined) {
  if (!base || !top?.time) return base;
  const at = new Map(top.time.map((t, i) => [t, i]));
  for (const key of Object.keys(base)) {
    if (key === 'time' || !Array.isArray(top[key])) continue;
    const src = top[key] as unknown[];
    base[key] = base[key].map((v, i) => {
      const j = at.get(base.time[i]);
      const u = j == null ? null : src[j];
      return u == null ? v : u;
    });
  }
  return base;
}

/**
 * Forecast = UK Met Office model (UKMO, 7 days) wherever it has a value, with Open-Meteo's
 * best-match forecast filling any gaps (e.g. chance of rain) and days 8–10.
 */
export async function fetchForecast(lat: number, lon: number, signal?: AbortSignal): Promise<Forecast> {
  const [base, ukmo] = await Promise.all([
    request(lat, lon, null, signal),
    request(lat, lon, 'ukmo_seamless', signal).catch(() => null) // never let the Met Office call break the app
  ]);
  if (ukmo) {
    overlay(base.hourly, ukmo.hourly);
    overlay(base.daily, ukmo.daily);
    overlay(base.minutely_15, ukmo.minutely_15);
    if (ukmo.current) {
      for (const k of CURRENT) if (ukmo.current[k] != null) base.current[k] = ukmo.current[k];
    }
    base.source = 'ukmo';
  }
  return base;
}

interface GeoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  admin1?: string;
}

export interface SearchResult extends Place {
  detail: string;
}

/** Short, friendly country names ("United Kingdom", not the full official name). */
export function countryName(code?: string, fallback = ''): string {
  try {
    if (code) return new Intl.DisplayNames(['en-GB'], { type: 'region' }).of(code.toUpperCase()) ?? fallback;
  } catch { /* older browsers */ }
  return fallback;
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<SearchResult[]> {
  const params = new URLSearchParams({ name: query, count: '8', language: 'en', format: 'json' });
  const res = await fetch(`${GEOCODE}?${params}`, { signal });
  if (!res.ok) throw new Error('Search failed');
  const json: { results?: GeoResult[] } = await res.json();
  return (json.results ?? []).map((r) => ({
    id: String(r.id),
    name: r.name,
    region: countryName(r.country_code, r.country ?? ''),
    lat: r.latitude,
    lon: r.longitude,
    detail: [r.admin1, countryName(r.country_code, r.country ?? '')].filter(Boolean).join(', ')
  }));
}

export async function reverseGeocode(lat: number, lon: number): Promise<{ name: string; region: string }> {
  try {
    const params = new URLSearchParams({ latitude: String(lat), longitude: String(lon), localityLanguage: 'en' });
    const res = await fetch(`${REVERSE}?${params}`);
    if (!res.ok) throw new Error();
    const j = await res.json();
    return { name: j.city || j.locality || 'My Location', region: countryName(j.countryCode, j.countryName) };
  } catch {
    return { name: 'My Location', region: '' };
  }
}

export function getDevicePosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('Location not supported'));
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 10 * 60 * 1000
    });
  });
}
