import { useEffect, useMemo, useRef, useState } from 'react';
import { WeatherIcon } from './WeatherIcon';
import { CloseIcon } from './Icons';
import { PrecipChart, TempChart, WindChart, hourOf, type Pt } from './Charts';
import { codeIcon, codeLabel } from './weatherCodes';
import {
  amount, clockLabel, compass, durationLabel, fullDayLabel, hourLabel, temp, uvLabel,
  visibility, visibilityLabel, wind, windUnit
} from './format';
import { currentHourIndex } from './ForecastSections';
import { haptic } from './haptics';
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
  const [dragY, setDragY] = useState(0);
  const drag = useRef<number | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const pickRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const r = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(r);
    }
    setShown(false);
    const t = setTimeout(() => setMounted(false), 380);
    return () => clearTimeout(t);
  }, [open]);

  // keep the selected day visible in the picker
  useEffect(() => {
    const el = pickRef.current?.querySelector<HTMLElement>('.is-on');
    el?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: shown ? 'smooth' : 'auto' });
  }, [day, mounted, shown]);

  const d = useMemo(() => buildDay(f, s, day), [f, s, day]);
  if (!mounted) return null;

  // drag the handle/header down to dismiss
  const onDown = (e: React.PointerEvent) => { drag.current = e.clientY; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); };
  const onMove = (e: React.PointerEvent) => { if (drag.current != null) setDragY(Math.max(0, e.clientY - drag.current)); };
  const onUp = () => { if (drag.current == null) return; drag.current = null; if (dragY > 120) onClose(); setDragY(0); };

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

  return (
    <div className={`daysheet-root ${shown ? 'is-open' : ''}`}>
      <div className="daysheet-scrim" onClick={onClose} />
      <section className="daysheet" role="dialog" aria-modal="true" aria-label={`Forecast for ${d.title}`}
        style={dragY ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}>
        <div className="daysheet__top" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <span className="daysheet__grab" />
          <div className="daysheet__head">
            <button className="round-btn" aria-label="Close" onPointerDown={(e) => e.stopPropagation()} onClick={onClose}><CloseIcon /></button>
            <h2><WeatherIcon kind={d.icon} size={30} />{d.short}</h2>
            <span className="round-btn round-btn--ghost" />
          </div>
          <div className="daypick" ref={pickRef} onPointerDown={(e) => e.stopPropagation()}>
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
              <section className="card">
                <div className="card__head">
                  <h3>Temperature</h3>
                  <span>{d.hiLoText}</span>
                </div>
                <TempChart actual={d.temp} feels={d.feels} nowX={d.nowX} unit="°" />
                <div className="legend"><i className="lg lg--temp" />Actual <i className="lg lg--dash" />Feels like</div>
              </section>

              <section className="card">
                <div className="card__head">
                  <h3>{d.snow ? 'Snow' : 'Rain'}</h3>
                  <span>{d.precipSummary}</span>
                </div>
                <PrecipChart bars={d.bars} line={d.precipLine} lineMax={d.precipLineMax} unit={d.snow ? 'cm' : 'mm'} nowX={d.nowX} snow={d.snow} />
                <div className="legend">
                  <i className={`lg ${d.snow ? 'lg--snowbar' : 'lg--bar'}`} />{d.snow ? 'Snowfall per 15 min (cm)' : 'Rain per 15 min (mm)'}
                  <i className={`lg ${d.snow ? 'lg--depth' : 'lg--chance'}`} />{d.snow ? 'Snow depth' : 'Chance'}
                </div>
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
              </section>

              <section className="card">
                <div className="card__head">
                  <h3>Wind</h3>
                  <span>{d.windSummary}</span>
                </div>
                <WindChart speed={d.wind} gusts={d.gusts} dirs={d.dirs} nowX={d.nowX} unit={windUnit(s)} />
                <div className="legend"><i className="lg lg--wind" />Wind <i className="lg lg--gust" />Gusts <i className="lg lg--arrow">➤</i>Direction</div>
              </section>
            </>
          )}

          <section className="details" aria-label="Conditions">
            {d.tiles.map((it) => (
              <div key={it.label} className="glass tile">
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
  const chance = pick(H.precipitation_probability);
  const depth = pick(H.snow_depth).map((p) => ({ x: p.x, y: p.y * 100 })); // m → cm
  const depthPeak = Math.max(0, ...depth.map((p) => p.y));
  const maxDepth = Math.max(1, depthPeak);

  const hours = idx.map((k) => {
    const hourAmount = snow ? H.snowfall?.[k] ?? 0 : H.precipitation?.[k] ?? 0;
    return { t: H.time[k], label: hourLabel(H.time[k]).replace(' ', ''), amount: hourAmount, chance: H.precipitation_probability[k] ?? 0, past: isToday && k < nowIdx };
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
  const dirs = pick(H.wind_direction_10m).filter((p) => Math.round(p.x) % 3 === 0 && p.x < 24);
  const windMax = f.daily.wind_speed_10m_max?.[i] ?? Math.max(0, ...(H.wind_speed_10m ? idx.map((k) => H.wind_speed_10m![k]) : [0]));
  const gustMax = f.daily.wind_gusts_10m_max?.[i] ?? Math.max(0, ...(H.wind_gusts_10m ? idx.map((k) => H.wind_gusts_10m![k]) : [0]));
  const domDir = f.daily.wind_direction_10m_dominant?.[i];
  const windSummary = `Max ${W(windMax)} · gusts ${W(gustMax)} ${windUnit(s)}${domDir != null ? ` · from ${compass(domDir)}` : ''}`;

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
    { label: isToday ? 'Pressure' : 'Avg pressure', value: Number.isNaN(pres) ? '—' : `${Math.round(pres)}`, unit: 'hPa', sub: pres >= 1020 ? 'High' : pres <= 1000 ? 'Low' : 'Normal' }
  ];

  return {
    title: fullDayLabel(date),
    short: isToday ? 'Today' : fullDayLabel(date).split(' ')[0],
    icon, label: codeLabel(code), hi, lo,
    bigTemp: isToday ? T(c.temperature_2m) : hi,
    hiLoText: isToday ? `Now ${T(c.temperature_2m)}° · feels ${T(c.apparent_temperature)}°` : `High ${hi}° · Low ${lo}°`,
    detail, nowX,
    temp: tempPts, feels: feelsPts,
    snow, bars,
    precipLine: snow ? depth : chance,
    precipLineMax: snow ? maxDepth * 1.2 : 100,
    precipSummary, hours, amountScale,
    wind: windPts, gusts: gustPts, dirs, windSummary,
    tiles
  };
}
