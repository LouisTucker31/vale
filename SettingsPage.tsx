import { Page } from './Page';
import { ShareIcon } from './Icons';
import { WeatherIcon } from './WeatherIcon';
import { store } from './storage';
import { codeIcon } from './weatherCodes';
import { ago, temp } from './format';
import type { Place, Settings } from './types';

interface Props {
  open: boolean;
  onClose: () => void;
  saved: Place[];
  current: Place | null;
  settings: Settings;
  onSettings: (s: Settings) => void;
  onPick: (p: Place) => void;
  onShare: () => void;
  canShare: boolean;
  fetchedAt: number | null;
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map(([v, label]) => (
        <button key={v} role="radio" aria-checked={value === v} className={value === v ? 'is-on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function SettingsPage(p: Props) {
  return (
    <Page
      open={p.open}
      onClose={p.onClose}
      title="Vale"
      side="left"
      backLabel="Close"
      footer={
        <p className="credits">
          {p.fetchedAt && <>Forecast updated {ago(p.fetchedAt)}.<br /></>}
          Forecast from the UK Met Office model, with gaps filled by Open-Meteo.
          <br />Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> (CC BY 4.0).
          <br />App v{__APP_VERSION__} · updates install automatically
        </p>
      }
    >
      <h3 className="section-label">Saved places</h3>
      {p.saved.length === 0 ? (
        <p className="hint">Use the heart in Search to save places here.</p>
      ) : (
        <ul className="list">
          {p.saved.map((pl) => {
            const c = store.getForecast(pl);
            return (
              <li key={pl.id}>
                <button className={`row ${p.current?.id === pl.id ? 'is-active' : ''}`} onClick={() => p.onPick(pl)}>
                  <span className="row__main">{pl.name}<small>{c ? `Updated ${ago(c.fetchedAt)}` : pl.region}</small></span>
                  {c && (
                    <span className="row__wx">
                      <WeatherIcon kind={codeIcon(c.data.current.weather_code, c.data.current.is_day === 1)} size={28} />
                      {temp(c.data.current.temperature_2m, p.settings)}°
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <h3 className="section-label">Units</h3>
      <div className="settings">
        <div className="setting">
          <span>Temperature</span>
          <Segmented value={p.settings.temp} options={[['c', '°C'], ['f', '°F']]} onChange={(v) => p.onSettings({ ...p.settings, temp: v })} />
        </div>
        <div className="setting">
          <span>Wind</span>
          <Segmented value={p.settings.wind} options={[['mph', 'mph'], ['kmh', 'km/h']]} onChange={(v) => p.onSettings({ ...p.settings, wind: v })} />
        </div>
      </div>

      <div className="settings">
        <label className="setting">
          <span>Open nearest saved place<small>Uses your location only if you've already allowed it</small></span>
          <input type="checkbox" className="switch" checked={p.settings.autoNearest !== false}
            onChange={(e) => p.onSettings({ ...p.settings, autoNearest: e.target.checked })} />
        </label>
      </div>

      {p.canShare && (
        <button className="row row--action" onClick={p.onShare}>
          <span className="row__icon"><ShareIcon /></span>
          <span className="row__main">Share weather card<small>A picture of today's weather for messages or socials</small></span>
        </button>
      )}
    </Page>
  );
}
