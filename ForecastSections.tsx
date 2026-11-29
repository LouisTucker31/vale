import { WeatherIcon } from './WeatherIcon';
import { codeIcon } from './weatherCodes';
import { clockLabel, compass, dayLabel, hourLabel, temp, uvLabel, wind, windUnit } from './format';
import type { Forecast, Settings } from './types';

export function currentHourIndex(f: Forecast) {
  const now = f.current.time.slice(0, 13);
  const i = f.hourly.time.findIndex((t) => t.slice(0, 13) === now);
  return i < 0 ? 0 : i;
}

export function HourlyStrip({ f, s }: { f: Forecast; s: Settings }) {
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
    <section className="glass hourly" aria-label="Hourly forecast">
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
}

export function DailyList({ f, s }: { f: Forecast; s: Settings }) {
  return (
    <section className="daily" aria-label="10-day forecast">
      {f.daily.time.map((d, i) => (
        <div key={d} className="day">
          <span className="day__name">{dayLabel(d, i)}</span>
          <span className="day__icon">
            <WeatherIcon kind={codeIcon(f.daily.weather_code[i], true)} size={34} />
            {f.daily.precipitation_probability_max[i] >= 20 && <small>{f.daily.precipitation_probability_max[i]}%</small>}
          </span>
          <span className="day__hi">{temp(f.daily.temperature_2m_max[i], s)}°</span>
          <span className="day__lo">{temp(f.daily.temperature_2m_min[i], s)}°</span>
        </div>
      ))}
    </section>
  );
}

export function Details({ f, s }: { f: Forecast; s: Settings }) {
  const c = f.current;
  const uv = f.daily.uv_index_max[0] ?? 0;
  const items = [
    { label: 'Wind', value: `${wind(c.wind_speed_10m, s)}`, unit: windUnit(s), sub: `${compass(c.wind_direction_10m)} · gusts ${wind(c.wind_gusts_10m, s)}` },
    { label: 'Humidity', value: `${Math.round(c.relative_humidity_2m)}`, unit: '%', sub: c.relative_humidity_2m > 80 ? 'Damp air' : c.relative_humidity_2m < 35 ? 'Dry air' : 'Comfortable' },
    { label: 'UV index', value: `${Math.round(uv)}`, unit: '', sub: `${uvLabel(uv)} today` },
    { label: 'Rain chance', value: `${f.daily.precipitation_probability_max[0] ?? 0}`, unit: '%', sub: `${c.precipitation.toFixed(1)} mm now` },
    { label: 'Sunrise', value: clockLabel(f.daily.sunrise[0]), unit: '', sub: `Sunset ${clockLabel(f.daily.sunset[0])}` },
    { label: 'Pressure', value: `${Math.round(c.pressure_msl)}`, unit: 'hPa', sub: c.pressure_msl >= 1020 ? 'High' : c.pressure_msl <= 1000 ? 'Low' : 'Normal' }
  ];
  return (
    <section className="details" aria-label="Current conditions">
      {items.map((it) => (
        <div key={it.label} className="glass tile">
          <span className="tile__label">{it.label}</span>
          <span className="tile__value">{it.value}<small>{it.unit}</small></span>
          <span className="tile__sub">{it.sub}</span>
        </div>
      ))}
    </section>
  );
}
