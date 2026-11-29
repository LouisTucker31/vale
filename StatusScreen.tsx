import { Sky } from './Sky';
import { OfflineCloud, RefreshIcon } from './Icons';
import { store } from './storage';
import { ago } from './format';
import type { Place } from './types';

interface Props {
  mode: 'offline' | 'error' | 'loading';
  message?: string;
  saved: Place[];
  onRetry: () => void;
  onPick: (p: Place) => void;
}

/** Full-screen state for first launch / no connection / failed load — the app shell always renders. */
export function StatusScreen({ mode, message, saved, onRetry, onPick }: Props) {
  const withCache = saved.map((p) => ({ p, c: store.getForecast(p) })).filter((x) => x.c);

  return (
    <div className="status">
      <Sky kind={mode === 'loading' ? 'partly' : 'cloudy'} isDay={mode === 'loading'} />
      <div className="status__inner">
        {mode === 'loading' ? (
          <>
            <span className="spinner" />
            <p className="status__text">Fetching the sky…</p>
          </>
        ) : (
          <>
            <div className="status__icon"><OfflineCloud /></div>
            <h1 className="status__title">{mode === 'offline' ? "You're offline" : 'No forecast'}</h1>
            <p className="status__text">
              {mode === 'offline'
                ? "There's no saved forecast for this place yet. Connect to the internet and it'll load automatically."
                : message || 'Something went wrong loading the weather.'}
            </p>
            <button className="btn" onClick={onRetry}><RefreshIcon /> Try again</button>

            {withCache.length > 0 && (
              <div className="status__saved">
                <h3 className="section-label">Saved forecasts available offline</h3>
                <ul className="list">
                  {withCache.map(({ p, c }) => (
                    <li key={p.id}>
                      <button className="row" onClick={() => onPick(p)}>
                        <span className="row__main">{p.name}<small>Saved {ago(c!.fetchedAt)}</small></span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
