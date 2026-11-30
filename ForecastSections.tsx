import { memo } from 'react';
import { WeatherIcon } from './WeatherIcon';
import { codeIcon } from './weatherCodes';
import { dayLabel, hourLabel, temp } from './format';
import type { Forecast, Settings } from './types';

export function currentHourIndex(f: Forecast) {
  const now = f.current.time.slice(0, 13);
  const i = f.hourly.time.findIndex((t) => t.slice(0, 13) === now);
  return i < 0 ? 0 : i;
}

export const HourlyStrip = memo(function HourlyStrip({ f, s, onOpen }: { f: Forecast; s: Settings; onOpen: () => void }) {
  const start = currentHourIndex(f);
  const hours = f.hourly.time.slice(start, start + 25).map((t, k) => {
    const i = start + k;
    return {
      key: t,
      label: k === 0 ? 'Now' : hourLabel(t),
      code: k === 0 ? f.current.weather_code : f.hourly.weather_code[i],
      day: (k === 0 ? f.current.is_day : f.hourly.is_day[i]) === 1,
      t: k === 0 ? f.current.temperature_2m : f.hourly.temperature_2m[i],
      pop: f.hourly.precipitation_probability[i] ?? 0
    };
  });

  return (
    <section className="glass hourly" aria-label="Hourly forecast — tap for today's detail" role="button" tabIndex={0} onClick={onOpen}>
      <div className="hourly__track">
        {hours.map((h, k) => (
          <div key={h.key} className={`hour ${k === 0 ? 'hour--now' : ''}`}>
            <span className="hour__label">{h.label}</span>
            <WeatherIcon kind={codeIcon(h.code, h.day)} size={40} />
            <span className="hour__pop">{h.pop >= 20 ? `${h.pop}%` : ' '}</span>
            <span className="hour__temp">{temp(h.t, s)}°</span>
          </div>
        ))}
      </div>
    </section>
  );
});

export const DailyList = memo(function DailyList({ f, s, onSelect }: { f: Forecast; s: Settings; onSelect: (i: number) => void }) {
  const days = f.daily.time.slice(0, 7);
  return (
    <section className="daily" aria-label="7-day forecast">
      {days.map((d, i) => (
        <button key={d} className="day" onClick={() => onSelect(i)} aria-label={`${dayLabel(d, i)} details`}>
          <span className="day__name">{dayLabel(d, i)}</span>
          <span className="day__icon">
            <WeatherIcon kind={codeIcon(f.daily.weather_code[i], true)} size={34} />
            {f.daily.precipitation_probability_max[i] >= 20 && <small>{f.daily.precipitation_probability_max[i]}%</small>}
          </span>
          <span className="day__hi">{temp(f.daily.temperature_2m_max[i], s)}°</span>
          <span className="day__lo">{temp(f.daily.temperature_2m_min[i], s)}°</span>
          <span className="day__chev" aria-hidden="true">›</span>
        </button>
      ))}
    </section>
  );
});
