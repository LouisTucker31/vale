import { useEffect, useRef, useState } from 'react';
import { Sheet } from './Sheet';
import { LocateIcon, SearchIcon } from './Icons';
import { searchPlaces, type SearchResult } from './api';
import type { Place } from './types';

interface Props {
  open: boolean;
  online: boolean;
  saved: Place[];
  onClose: () => void;
  onPick: (p: Place) => void;
  onLocate: () => void;
  locating: boolean;
}

export function SearchSheet({ open, online, saved, onClose, onPick, onLocate, locating }: Props) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQ('');
      setResults([]);
      setErr(null);
      // focus after the slide-in so iOS raises the keyboard cleanly
      const t = setTimeout(() => inputRef.current?.focus(), 250);
      return () => clearTimeout(t);
    }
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

  return (
    <Sheet open={open} onClose={onClose} title="Search" tall>
      <form className="search" onSubmit={(e) => { e.preventDefault(); if (results[0]) onPick(results[0]); }}>
        <SearchIcon />
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="City, town or place"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search for a location"
        />
        {busy && <span className="spinner spinner--sm" />}
      </form>

      <button className="row row--action" onClick={onLocate} disabled={locating}>
        <span className="row__icon"><LocateIcon /></span>
        <span className="row__main">{locating ? 'Finding you…' : 'Use current location'}</span>
      </button>

      {!online && <p className="hint">You're offline. Search will work again when you reconnect — saved places still open.</p>}
      {err && online && <p className="hint">{err}</p>}

      {results.length > 0 && (
        <ul className="list">
          {results.map((r) => (
            <li key={r.id}>
              <button className="row" onClick={() => onPick(r)}>
                <span className="row__main">{r.name}<small>{r.detail}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {q.trim().length < 2 && saved.length > 0 && (
        <>
          <h3 className="section-label">Saved</h3>
          <ul className="list">
            {saved.map((p) => (
              <li key={p.id}>
                <button className="row" onClick={() => onPick(p)}>
                  <span className="row__main">{p.name}<small>{p.region}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}
