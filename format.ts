import type { Settings } from './types';

export const temp = (c: number, s: Settings) => Math.round(s.temp === 'f' ? c * 9 / 5 + 32 : c);
export const wind = (kmh: number, s: Settings) => Math.round(s.wind === 'mph' ? kmh / 1.609 : kmh);
export const windUnit = (s: Settings) => (s.wind === 'mph' ? 'mph' : 'km/h');

/** Open-Meteo returns local times without an offset ("2026-11-29T14:00"). Read them as wall-clock. */
export const hourLabel = (iso: string) => {
  const h = Number(iso.slice(11, 13));
  const suffix = h < 12 ? 'AM' : 'PM';
  return `${h % 12 === 0 ? 12 : h % 12} ${suffix}`;
};
export const clockLabel = (iso: string) => {
  const h = Number(iso.slice(11, 13));
  const m = iso.slice(14, 16);
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
};
export const dayLabel = (isoDate: string, index: number) => {
  if (index === 0) return 'Today';
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short' });
};

export const compass = (deg: number) =>
  ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][
    Math.round(deg / 22.5) % 16
  ];

export const uvLabel = (uv: number) =>
  uv < 3 ? 'Low' : uv < 6 ? 'Moderate' : uv < 8 ? 'High' : uv < 11 ? 'Very high' : 'Extreme';

export const ago = (ts: number) => {
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs > 1 ? 's' : ''} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
};

export const durationLabel = (sec: number) => {
  const m = Math.round(sec / 60);
  const h = Math.floor(m / 60);
  return h ? `${h} hr ${m % 60} min` : `${m} min`;
};
export const visibility = (metres: number, s: Settings) =>
  s.wind === 'mph' ? { value: metres / 1609.34, unit: 'mi' } : { value: metres / 1000, unit: 'km' };
export const visibilityLabel = (metres: number) =>
  metres >= 20000 ? 'Excellent' : metres >= 10000 ? 'Very good' : metres >= 4000 ? 'Good' : metres >= 1000 ? 'Moderate' : 'Poor · fog';
export const fullDayLabel = (isoDate: string) => {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
};
export const amount = (n: number) => (n <= 0 ? '0' : n < 10 ? n.toFixed(1) : String(Math.round(n)));
