import type { Forecast } from './types';

/* ---------------- "Rain in 20 minutes" ---------------- */

const WET = 0.05; // mm per 15 min that counts as rain/snow

const intensity = (mm15: number) => (mm15 < 0.25 ? 'Light ' : mm15 < 1 ? '' : 'Heavy ');
const mins = (n: number) => (n <= 10 ? 'a few minutes' : `about ${Math.round(n / 5) * 5} min`);

/** A one-line rain forecast for the next two hours, from the 15-minute data. */
export function nowcast(f: Forecast): string | null {
  const m = f.minutely_15;
  if (!m?.time?.length) return null;
  const now = f.current.time;
  // each 15-minute value covers the quarter-hour ending at its timestamp
  const i = m.time.findIndex((t) => t > now);
  if (i < 0) return null;
  const slots = m.time.slice(i, i + 8).map((t, k) => {
    const rain = m.precipitation[i + k] ?? 0;
    const snow = m.snowfall?.[i + k] ?? 0;
    return { t, amount: rain, snow: snow > 0.02 };
  });
  if (!slots.length) return null;
  const minutesTo = (t: string) =>
    Math.max(0, (Date.parse(t + ':00Z') - Date.parse(now + ':00Z')) / 60000 - 15);
  const what = (s: { amount: number; snow: boolean }) => (s.snow ? 'snow' : 'rain');

  if (slots[0].amount >= WET) {
    // raining now: when does it ease?
    const stop = slots.findIndex((s, k) => s.amount < WET && (slots[k + 1]?.amount ?? 0) < WET);
    const kind = what(slots[0]);
    if (stop < 0) return `${intensity(slots[0].amount)}${kind} for the next 2 hours`.replace(/^./, (c) => c.toUpperCase());
    return `${kind[0].toUpperCase()}${kind.slice(1)} easing in ${mins(minutesTo(slots[stop].t))}`;
  }
  const start = slots.findIndex((s) => s.amount >= WET);
  if (start >= 0) {
    const s = slots[start];
    return `${intensity(s.amount)}${what(s)} starting in ${mins(minutesTo(s.t))}`.replace(/^./, (c) => c.toUpperCase());
  }
  return 'Dry for the next 2 hours';
}

/* ---------------- Thunderstorm potential ---------------- */

export type StormLevel = 0 | 1 | 2 | 3;
export const stormLabel = ['None', 'Low', 'Moderate', 'High'] as const;

/** Storm potential from atmospheric energy (CAPE) plus the chance of rain, for a set of hours. */
export function stormLevel(cape: number, rainChance: number): StormLevel {
  if (rainChance < 20 || cape < 300) return 0;
  if (cape < 800) return 1;
  if (cape < 1800) return 2;
  return 3;
}

/** Worst storm potential in the next 12 hours, and when it peaks. */
export function upcomingStorms(f: Forecast): { level: StormLevel; time: string } | null {
  const H = f.hourly;
  if (!H.cape) return null;
  const start = H.time.findIndex((t) => t.slice(0, 13) === f.current.time.slice(0, 13));
  if (start < 0) return null;
  let best = { level: 0 as StormLevel, time: '' };
  for (let k = start; k < Math.min(H.time.length, start + 12); k++) {
    let lv = stormLevel(H.cape[k] ?? 0, H.precipitation_probability[k] ?? 0);
    if (H.weather_code[k] >= 95) lv = Math.max(lv, 2) as StormLevel; // the model itself forecasts thunder
    if (lv > best.level) best = { level: lv, time: H.time[k] };
  }
  return best.level ? best : null;
}

/** Storm potential across one day (indices of that day's hours). */
export function dayStorms(f: Forecast, idx: number[]): StormLevel {
  const H = f.hourly;
  if (!H.cape) return 0;
  let lv: StormLevel = 0;
  for (const k of idx) {
    let l = stormLevel(H.cape[k] ?? 0, H.precipitation_probability[k] ?? 0);
    if (H.weather_code[k] >= 95) l = Math.max(l, 2) as StormLevel;
    if (l > lv) lv = l;
  }
  return lv;
}

/* ---------------- Moon phase (calculated, no API) ---------------- */

const SYNODIC = 29.530588853;
const NEW_MOON_REF = Date.UTC(2000, 0, 6, 18, 14); // a known new moon

export interface Moon { phase: number; illumination: number; name: string; daysToFull: number; daysToNew: number }

export function moonOn(date: Date): Moon {
  const days = (date.getTime() - NEW_MOON_REF) / 86400000;
  const phase = (((days / SYNODIC) % 1) + 1) % 1; // 0 = new, 0.5 = full
  const illumination = (1 - Math.cos(2 * Math.PI * phase)) / 2;
  const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  const name = names[Math.round(phase * 8) % 8];
  const daysToFull = ((0.5 - phase + 1) % 1) * SYNODIC;
  const daysToNew = ((1 - phase) % 1) * SYNODIC;
  return { phase, illumination, name, daysToFull, daysToNew };
}

/* ---------------- Nearest saved place ---------------- */

export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (bLat - aLat) * r, dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
