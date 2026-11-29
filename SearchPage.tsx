import { useEffect, useRef, useState } from 'react';
import { Page } from './Page';
import { HeartIcon, LocateIcon, SearchIcon } from './Icons';
import { WeatherIcon } from './WeatherIcon';
import { searchPlaces, type SearchResult } from './api';
import { store } from './storage';
import { codeIcon } from './weatherCodes';
import { temp } from './format';
import type { Place, Settings } from './types';

interface Props {
  open: boolean;
  online: boolean;
  current: Place | null;
  saved: Place[];
  settings: Settings;
  onClose: () => void;
  onPick: (p: Place) => void;
  onToggleSave: (p: Place) => void;
  onLocate: () => void;
  locating: boolean;
}

export function SearchPage(p: Props) {
  const { open, online } = p;
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isSaved = (pl: Place) => p.saved.some((s) => s.id === pl.id);

  useEffect(() => {
    if (!open) return;
    setQ('');
    setResults([]);
    setErr(null);
  }, [open]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setErr(null);
      return;
    }
    const ac = new AbortController();
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const r = await searchPlaces(term, ac.signal);
        setResults(r);
        setErr(r.length ? null : 'No places found');
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setErr(online ? 'Search failed — try again' : 'Search needs a connection');
      } finally {
        setBusy(false);
      }
    }, 280);
    return () => {
      clearTimeout(t);
      ac.abort();
    };
  }, [q, online]);

  const Heart = ({ place }: { place: Place }) => {
    const on = isSaved(place);
    return (
      <button
        className={`heart-btn ${on ? 'is-on' : ''}`}
        aria-label={on ? `Remove ${place.name} from saved` : `Save ${place.name}`}
        aria-pressed={on}
        onClick={() => p.onToggleSave(place)}
      >
        <HeartIcon filled={on} />
      </button>
    );
  };

  const Row = ({ place, sub }: { place: Place; sub: string }) => {
    const c = store.getForecast(place);
    return (
      <li className="row-wrap">
        <button className={`row ${p.current?.id === place.id ? 'is-active' : ''}`} onClick={() => p.onPick(place)}>
          <span className="row__main">{place.name}<small>{sub}</small></span>
          {c && (
            <span className="row__wx">
              <WeatherIcon kind={codeIcon(c.data.current.weather_code, c.data.current.is_day === 1)} size={28} />
              {temp(c.data.current.temperature_2m, p.settings)}°
            </span>
          )}
        </button>
        <Heart place={place} />
      </li>
    );
  };

  const searching = q.trim().length >= 2;
  const others = p.saved.filter((s) => s.id !== p.current?.id);

  return (
    <Page open={open} onClose={p.onClose} title="Search">
      <form className="search" onSubmit={(e) => { e.preventDefault(); inputRef.current?.blur(); if (results[0]) p.onPick(results[0]); }}>
        <SearchIcon />
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Search city, town or place"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search for a location"
        />
        {busy && <span className="spinner spinner--sm" />}
      </form>

      <button className="row row--action" onClick={p.onLocate} disabled={p.locating}>
        <span className="row__icon"><LocateIcon /></span>
        <span className="row__main">{p.locating ? 'Finding you…' : 'Use current location'}</span>
      </button>

      {!online && <p className="hint">You're offline. Search works again when you reconnect — saved places still open.</p>}
      {err && online && <p className="hint">{err}</p>}

      {searching ? (
        results.length > 0 && (
          <ul className="list">
            {results.map((r) => <Row key={r.id} place={r} sub={r.detail} />)}
          </ul>
        )
      ) : (
        <>
          {p.current && (
            <>
              <h3 className="section-label">Showing now</h3>
              <ul className="list"><Row place={p.current} sub={p.current.region || 'Current location'} /></ul>
            </>
          )}
          {p.saved.length === 0 ? (
            <p className="hint">Tap a heart to save a place. Saved places keep their last forecast for offline use, and you can swipe between them on the home screen.</p>
          ) : others.length > 0 && (
            <>
              <h3 className="section-label">Saved</h3>
              <ul className="list">
                {others.map((s) => <Row key={s.id} place={s} sub={s.region} />)}
              </ul>
            </>
          )}
        </>
      )}
    </Page>
  );
}
