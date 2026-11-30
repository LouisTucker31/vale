import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { WeatherIcon } from './WeatherIcon';
import { BarChart, LineChart, hourOf, nearest, type Pt } from './Charts';
import { codeIcon, codeLabel } from './weatherCodes';
import {
  amount, clockLabel, compass, durationLabel, fullDayLabel, hourLabel, temp, uvLabel,
  visibility, visibilityLabel, wind, windUnit
} from './format';
import { currentHourIndex } from './ForecastSections';
import { haptic } from './haptics';
import { dayStorms, moonOn, stormLabel } from './insights';
import { MoonIcon } from './MoonIcon';
import type { Forecast, Settings } from './types';

interface Props {
  open: boolean;
  day: number;
  onDay: (i: number) => void;
  onClose: () => void;
  f: Forecast;
  s: Settings;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Slide-up day detail: temperature, 15-minute rain (or snow), wind, and condition tiles. */
export function DaySheet({ open, day, onDay, onClose, f, s }: Props) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const [tempMode, setTempMode] = useState<'actual' | 'feels'>('actual');
  const sheetRef = useRef<HTMLElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pickRef = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (open) {
      setMounted(true);
      const r = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(r);
    }
    setShown(false);
    const t = setTimeout(() => setMounted(false), 420);
    return () => clearTimeout(t);
  }, [open]);

  // keep the selected day centred in the picker. (Scroll only the picker itself:
  // scrollIntoView also scrolls every parent, which made the whole app lurch on open.)
  useEffect(() => {
    const strip = pickRef.current;
    const el = strip?.querySelector<HTMLElement>('.is-on');
    if (!strip || !el) return;
    const left = el.offsetLeft - (strip.clientWidth - el.offsetWidth) / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: shown ? 'smooth' : 'auto' });
  }, [day, mounted, shown]);

  /*
   * Swipe-down to dismiss. The sheet follows the finger by writing its transform directly
   * (no React re-render per frame, which is what made it jumpy). Works from the handle/header,
   * and from the content when it is scrolled to the top — like a native iOS sheet.
   */
  useEffect(() => {
    if (!mounted) return;
    const sheet = sheetRef.current, scrim = scrimRef.current, scroller = scrollRef.current;
    if (!sheet || !scrim || !scroller) return;
    let startY = 0, lastY = 0, lastT = 0, vel = 0, dy = 0, tracking = false, dragging = false, fromTop = false;
    let raf = 0;
    const paint = () => {
      raf = 0;
      sheet.style.transform = `translate3d(0, ${dy}px, 0)`;
      scrim.style.opacity = String(Math.max(0, 1 - dy / (sheet.offsetHeight || 800)));
    };
    const onStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('.daypick, .chart, .amounts, .seg')) return; // these scroll/scrub sideways
      fromTop = !!target.closest('.daysheet__top');
      if (!fromTop && scroller.scrollTop > 0) return;
      tracking = true; dragging = false;
      startY = lastY = e.touches[0].clientY; lastT = performance.now(); vel = 0; dy = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      const y = e.touches[0].clientY;
      const d = y - startY;
      if (!dragging) {
        if (d > 2 && (fromTop || scroller.scrollTop <= 0)) {
          dragging = true;
          sheet.style.transition = 'none';
          scrim.style.transition = 'none';
        } else if (d < -2 && !fromTop) { tracking = false; return; } // normal upward scroll
        else return;
      }
      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      vel = (y - lastY) / Math.max(1, now - lastT);
      lastY = y; lastT = now;
      dy = Math.max(0, d);
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const onEnd = () => {
      if (!tracking) return;
      tracking = false;
      if (!dragging) return;
      dragging = false;
      cancelAnimationFrame(raf); raf = 0;
      sheet.style.transition = '';
      scrim.style.transition = '';
      sheet.style.transform = '';
      scrim.style.opacity = '';
      if (dy > 130 || vel > 0.55) closeRef.current();
      dy = 0;
    };
    sheet.addEventListener('touchstart', onStart, { passive: true });
    sheet.addEventListener('touchmove', onMove, { passive: false });
    sheet.addEventListener('touchend', onEnd);
    sheet.addEventListener('touchcancel', onEnd);
    return () => {
      sheet.removeEventListener('touchstart', onStart);
      sheet.removeEventListener('touchmove', onMove);
      sheet.removeEventListener('touchend', onEnd);
      sheet.removeEventListener('touchcancel', onEnd);
      cancelAnimationFrame(raf);
    };
  }, [mounted]);

  const d = useMemo(() => buildDay(f, s, day), [f, s, day]);
  if (!mounted) return null;

  // swipe the summary left/right to change day
  const sStart = (e: React.TouchEvent) => { swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const sEnd = (e: React.TouchEvent) => {
    const st = swipe.current; swipe.current = null;
    if (!st) return;
    const dx = e.changedTouches[0].clientX - st.x, dy = e.changedTouches[0].clientY - st.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    const next = Math.min(f.daily.time.length - 1, Math.max(0, day + (dx < 0 ? 1 : -1)));
    if (next !== day) { haptic(); onDay(next); }
  };

  const pick = (i: number) => { haptic(); onDay(i); scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' }); };
  const unitW = windUnit(s);
  const tempPts = tempMode === 'feels' && d.feels.length ? d.feels : d.temp;

  return (
    <div className={`daysheet-root ${shown ? 'is-open' : ''}`}>
      <div className="daysheet-scrim" ref={scrimRef} onClick={onClose} aria-label="Close" />
      <section className="daysheet" ref={sheetRef} role="dialog" aria-modal="true" aria-label={`Forecast for ${d.title}`}>
        <div className="daysheet__top">
          <span className="daysheet__grab" />
          <h2 className="daysheet__title"><WeatherIcon kind={d.icon} size={30} />{d.short}</h2>
          <div className="daypick" ref={pickRef}>
            {f.daily.time.map((t, i) => {
              const [y, m, dd] = t.split('-').map(Number);
              const wd = new Date(y, m - 1, dd).toLocaleDateString('en-GB', { weekday: 'narrow' });
              return (
                <button key={t} className={`daypick__d ${i === day ? 'is-on' : ''}`} onClick={() => pick(i)} aria-label={fullDayLabel(t)} aria-pressed={i === day}>
                  <small>{wd}</small>
                  <span>{dd}</span>
                </button>
              );
            })}
          </div>
          <p className="daysheet__date">{d.title}</p>
        </div>

        <div className="daysheet__scroll" ref={scrollRef}>
          <div className="daysum" onTouchStart={sStart} onTouchEnd={sEnd}>
            <div className="daysum__temp">{d.bigTemp}<span className="deg">°</span></div>
            <div className="daysum__meta">
              <span className="daysum__label">{d.label}</span>
              <span>H:{d.hi}° L:{d.lo}°</span>
            </div>
            <WeatherIcon kind={d.icon} size={64} />
          </div>

          {!d.detail ? (
            <p className="hint">Connect to the internet once to load the detailed graphs for this place.</p>
          ) : (
            <>
              <ChartCard
                title="Temperature"
                summary={tempMode === 'feels' ? `Feels like · high ${d.feelsHi}° · low ${d.feelsLo}°` : d.hiLoText}
                readout={(x) => {
                  const a = nearest(d.temp, x), fl = nearest(d.feels, x);
                  return `${timeAt(x)} · ${a ? Math.round(a.y) : '–'}°${fl ? ` · feels ${Math.round(fl.y)}°` : ''}`;
                }}
                chart={(cursor, onScrub) => (
                  <LineChart pts={tempPts} nowX={d.nowX} fmt={(v) => `${Math.round(v)}°`} tone="warm" markHiLo cursor={cursor} onScrub={onScrub} />
                )}
                action={
                  <div className="chips" role="radiogroup" aria-label="Temperature type">
                    {(['actual', 'feels'] as const).map((m) => (
                      <button key={m} role="radio" aria-checked={tempMode === m} className={tempMode === m ? 'is-on' : ''} onClick={() => { haptic(); setTempMode(m); }}>
                        {m === 'actual' ? 'Actual' : 'Feels like'}
                      </button>
                    ))}
                  </div>
                }
              />

              <ChartCard
                title={d.snow ? 'Snow' : 'Rain'}
                summary={d.precipSummary}
                readout={(x) => {
                  const b = nearest(d.bars, x);
                  const hr = Math.min(23, Math.floor(Math.max(0, x - 0.01)));
                  const h = d.hours.find((q) => Number(q.t.slice(11, 13)) === hr);
                  return d.snow
                    ? `${timeAt(b?.x ?? x)} · ${amount(b?.y ?? 0)} cm · ${h ? `${Math.round(h.depth)} cm deep` : ''}`
                    : `${timeAt(b?.x ?? x)} · ${amount(b?.y ?? 0)} mm · ${h?.chance ?? 0}% chance`;
                }}
                chart={(cursor, onScrub) => <BarChart bars={d.bars} nowX={d.nowX} snow={d.snow} cursor={cursor} onScrub={onScrub} />}
                footer={
                  <>
                    <p className="card__note">{d.snow ? 'Snowfall' : 'Rain'} every 15 minutes · drag across to see each time</p>
                    <div className="amounts" aria-label={d.snow ? 'Snowfall per hour' : 'Rain per hour'}>
                      {d.hours.map((h) => (
                        <div key={h.t} className={`amt ${h.past ? 'is-past' : ''} ${h.amount > 0 ? 'is-wet' : ''}`}>
                          <span className="amt__t">{h.label}</span>
                          <span className="amt__bar"><i style={{ height: `${Math.min(100, (h.amount / d.amountScale) * 100)}%` }} /></span>
                          <span className="amt__v">{amount(h.amount)}<small>{d.snow ? 'cm' : 'mm'}</small></span>
                          <span className="amt__p">{h.chance}%</span>
                        </div>
                      ))}
                    </div>
                  </>
                }
              />

              <ChartCard
                title="Wind"
                summary={d.windSummary}
                readout={(x) => {
                  const w = nearest(d.wind, x), g = nearest(d.gusts, x), dir = nearest(d.dirsAll, x);
                  return `${timeAt(x)} · ${w ? Math.round(w.y) : '–'} ${unitW} · gusts ${g ? Math.round(g.y) : '–'}${dir ? ` · ${compass(dir.y)}` : ''}`;
                }}
                chart={(cursor, onScrub) => (
                  <LineChart pts={d.wind} nowX={d.nowX} fmt={(v) => `${Math.round(v)}`} tone="mint" floor={0} cursor={cursor} onScrub={onScrub} />
                )}
              />
            </>
          )}

          <section className="details" aria-label="Conditions">
            {d.tiles.map((it) => (
              <div key={it.label} className="glass tile">
                {it.icon && <span className="tile__icon">{it.icon}</span>}
                <span className="tile__label">{it.label}</span>
                <span className="tile__value">{it.value}<small>{it.unit}</small></span>
                <span className="tile__sub">{it.sub}</span>
              </div>
            ))}
          </section>
          <p className="foot">Weather data by Open-Meteo.com</p>
        </div>
      </section>
    </div>
  );
}

/** A chart card whose subtitle turns into a live read-out while you drag across the chart. */
function ChartCard({ title, summary, readout, chart, footer, action }: {
  title: string;
  action?: ReactNode;
  summary: string;
  readout: (x: number) => string;
  chart: (cursor: number | null, onScrub: (x: number | null) => void) => ReactNode;
  footer?: ReactNode;
}) {
  const [cursor, setCursor] = useState<number | null>(null);
  const last = useRef<number | null>(null);
  const onScrub = (x: number | null) => {
    if (x !== null && x !== last.current && last.current !== null) haptic();
    last.current = x;
    setCursor(x);
  };
  return (
    <section className="card">
      <div className="card__head">
        <div className="card__row"><h3>{title}</h3>{action}</div>
        <span className={cursor != null ? 'is-live' : ''}>{cursor != null ? readout(cursor) : summary}</span>
      </div>
      {chart(cursor, onScrub)}
      {footer}
    </section>
  );
}

const timeAt = (x: number) => {
  const total = Math.round(x * 60) % (24 * 60);
  const h = Math.floor(total / 60), m = total % 60;
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};

/* ------------------------------------------------------------------ */

function buildDay(f: Forecast, s: Settings, i: number) {
  const date = f.daily.time[i];
  const isToday = i === 0;
  const H = f.hourly;
  const idx = H.time.map((t, k) => (t.startsWith(date) ? k : -1)).filter((k) => k >= 0);
  const pick = (arr?: number[]) => idx.map((k) => ({ x: hourOf(H.time[k]), y: arr?.[k] ?? 0 }));
  const detail = !!(H.wind_speed_10m && H.precipitation);
  const nowX = isToday ? hourOf(f.current.time) : null;
  const nowIdx = currentHourIndex(f);
  const T = (c: number) => temp(c, s);

  const hi = T(f.daily.temperature_2m_max[i]);
  const lo = T(f.daily.temperature_2m_min[i]);
  const code = isToday ? f.current.weather_code : f.daily.weather_code[i];
  const icon = codeIcon(code, isToday ? f.current.is_day === 1 : true);

  // temperature
  const tempPts: Pt[] = pick(H.temperature_2m).map((p) => ({ x: p.x, y: T(p.y) }));
  const feelsPts: Pt[] = H.apparent_temperature ? pick(H.apparent_temperature).map((p) => ({ x: p.x, y: T(p.y) })) : [];

  // precipitation (rain, or snow when snow is forecast that day)
  const snowSum = f.daily.snowfall_sum?.[i] ?? 0;
  const snow = snowSum > 0;
  const m = f.minutely_15;
  let bars: Pt[];
  if (m && m.time.some((t) => t.startsWith(date))) {
    bars = m.time.map((t, k) => (t.startsWith(date) ? { x: hourOf(t), y: (snow ? m.snowfall : m.precipitation)[k] ?? 0 } : null))
      .filter((p): p is Pt => !!p && p.x > 0);
  } else {
    // fall back: spread each hour's total over four 15-minute bars
    bars = pick(snow ? H.snowfall : H.precipitation).flatMap((p) => [0.25, 0.5, 0.75, 1].map((q) => ({ x: p.x - 1 + q, y: p.y / 4 })))
      .filter((p) => p.x > 0);
  }
  const depth = pick(H.snow_depth).map((p) => ({ x: p.x, y: p.y * 100 })); // m → cm
  const depthPeak = Math.max(0, ...depth.map((p) => p.y));

  const hours = idx.map((k) => {
    const hourAmount = snow ? H.snowfall?.[k] ?? 0 : H.precipitation?.[k] ?? 0;
    return { t: H.time[k], label: hourLabel(H.time[k]).replace(' ', ''), amount: hourAmount, chance: H.precipitation_probability[k] ?? 0, depth: (H.snow_depth?.[k] ?? 0) * 100, past: isToday && k < nowIdx };
  });
  const amountScale = Math.max(snow ? 0.5 : 1, ...hours.map((h) => h.amount));

  const precipSum = f.daily.precipitation_sum?.[i] ?? hours.reduce((a, h) => a + h.amount, 0);
  const precipSummary = snow
    ? `${amount(snowSum)} cm snowfall · depth up to ${Math.round(depthPeak)} cm`
    : `${f.daily.precipitation_probability_max[i] ?? 0}% chance · ${amount(precipSum)} mm total`;

  // wind
  const W = (k: number) => wind(k, s);
  const windPts = pick(H.wind_speed_10m).map((p) => ({ x: p.x, y: W(p.y) }));
  const gustPts = pick(H.wind_gusts_10m).map((p) => ({ x: p.x, y: W(p.y) }));
  const dirsAll = pick(H.wind_direction_10m);
  const windMax = f.daily.wind_speed_10m_max?.[i] ?? Math.max(0, ...(H.wind_speed_10m ? idx.map((k) => H.wind_speed_10m![k]) : [0]));
  const gustMax = f.daily.wind_gusts_10m_max?.[i] ?? Math.max(0, ...(H.wind_gusts_10m ? idx.map((k) => H.wind_gusts_10m![k]) : [0]));
  const domDir = f.daily.wind_direction_10m_dominant?.[i];
  const windSummary = `Max ${W(windMax)} · gusts ${W(gustMax)} ${windUnit(s)}${domDir != null ? ` · from ${compass(domDir)}` : ''}`;

  // thunder potential (atmospheric energy + chance of rain) and the moon for this day
  const storm = dayStorms(f, idx);
  const peakK = H.cape ? idx.reduce((a, k) => ((H.cape![k] ?? 0) > (H.cape![a] ?? 0) ? k : a), idx[0]) : idx[0];
  const stormPeak = idx.length ? hourLabel(H.time[peakK]) : '';
  const [yy, mm, dd] = date.split('-').map(Number);
  const moon = moonOn(new Date(yy, mm - 1, dd, isToday ? new Date().getHours() : 22));

  // tiles (current values for today, day summaries otherwise)
  const c = f.current;
  const dayAvg = (arr?: number[]) => (arr ? avg(idx.map((k) => arr[k]).filter((v) => v != null)) : NaN);
  const hum = isToday ? c.relative_humidity_2m : dayAvg(H.relative_humidity_2m);
  const pres = isToday ? c.pressure_msl : dayAvg(H.pressure_msl);
  const visM = isToday ? H.visibility?.[nowIdx] : dayAvg(H.visibility);
  const vis = visM != null && !Number.isNaN(visM) ? visibility(visM, s) : null;
  const uv = f.daily.uv_index_max[i] ?? 0;
  const sun = f.daily.sunshine_duration?.[i];
  const daylight = f.daily.daylight_duration?.[i];

  const tiles = [
    isToday
      ? { label: 'Wind', value: `${W(c.wind_speed_10m)}`, unit: windUnit(s), sub: `${compass(c.wind_direction_10m)} · gusts ${W(c.wind_gusts_10m)}` }
      : { label: 'Wind', value: `${W(windMax)}`, unit: windUnit(s), sub: `${domDir != null ? `${compass(domDir)} · ` : ''}gusts ${W(gustMax)}` },
    { label: isToday ? 'Humidity' : 'Avg humidity', value: Number.isNaN(hum) ? '—' : `${Math.round(hum)}`, unit: '%', sub: hum > 80 ? 'Damp air' : hum < 35 ? 'Dry air' : 'Comfortable' },
    { label: 'UV index', value: `${Math.round(uv)}`, unit: '', sub: `${uvLabel(uv)}${isToday ? ' today' : ''}` },
    { label: 'Rain chance', value: `${f.daily.precipitation_probability_max[i] ?? 0}`, unit: '%', sub: `${amount(precipSum)} mm expected` },
    { label: 'Visibility', value: vis ? (vis.value >= 10 ? `${Math.round(vis.value)}` : vis.value.toFixed(1)) : '—', unit: vis?.unit ?? '', sub: visM != null && !Number.isNaN(visM) ? visibilityLabel(visM) : 'Not available' },
    { label: 'Sunshine', value: sun != null ? (sun / 3600).toFixed(1) : '—', unit: 'hrs', sub: daylight != null ? `of ${durationLabel(daylight)} daylight` : '' },
    { label: 'Sunrise', value: clockLabel(f.daily.sunrise[i]), unit: '', sub: `Sunset ${clockLabel(f.daily.sunset[i])}` },
    { label: isToday ? 'Pressure' : 'Avg pressure', value: Number.isNaN(pres) ? '—' : `${Math.round(pres)}`, unit: 'hPa', sub: pres >= 1020 ? 'High' : pres <= 1000 ? 'Low' : 'Normal' },
    { label: 'Thunder', value: stormLabel[storm], unit: '', sub: storm ? `Peak around ${stormPeak}` : 'No storms expected' },
    { label: 'Moon', value: `${Math.round(moon.illumination * 100)}`, unit: '% lit', sub: moon.name, icon: <MoonIcon phase={moon.phase} size={30} /> }
  ] as { label: string; value: string; unit: string; sub: string; icon?: ReactNode }[];

  return {
    title: fullDayLabel(date),
    short: isToday ? 'Today' : fullDayLabel(date).split(' ')[0],
    icon, label: codeLabel(code), hi, lo,
    bigTemp: isToday ? T(c.temperature_2m) : hi,
    hiLoText: isToday ? `Now ${T(c.temperature_2m)}° · feels ${T(c.apparent_temperature)}°` : `High ${hi}° · Low ${lo}°`,
    detail, nowX,
    temp: tempPts, feels: feelsPts,
    snow, bars,
    precipSummary, hours, amountScale,
    wind: windPts, gusts: gustPts, dirsAll, windSummary,
    feelsHi: feelsPts.length ? Math.round(Math.max(...feelsPts.map((p) => p.y))) : hi,
    feelsLo: feelsPts.length ? Math.round(Math.min(...feelsPts.map((p) => p.y))) : lo,
    tiles
  };
}
