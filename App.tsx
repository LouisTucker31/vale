import { useCallback, useEffect, useRef, useState } from 'react';
import { Sky } from './Sky';
import { MenuIcon, PinIcon, SearchIcon } from './Icons';
import { DailyList, HourlyStrip } from './ForecastSections';
import { DaySheet } from './DaySheet';
import { SearchPage } from './SearchPage';
import { SettingsPage } from './SettingsPage';
import { StatusScreen } from './StatusScreen';
import { useOnline } from './useOnline';
import { useWeather } from './useWeather';
import { getDevicePosition, reverseGeocode } from './api';
import { store } from './storage';
import { codeInfo } from './weatherCodes';
import { ago, temp } from './format';
import { haptic } from './haptics';
import { onSwMessage } from './sw';
import type { Place, Settings } from './types';

const FALLBACK: Place = { id: '2643743', name: 'London', region: 'United Kingdom', lat: 51.5085, lon: -0.1257 };
const PULL_TRIGGER = 72;

export default function App() {
  const online = useOnline();
  const [place, setPlace] = useState<Place | null>(() => store.getSelected());
  const [saved, setSaved] = useState<Place[]>(() => store.getPlaces());
  const [settings, setSettings] = useState<Settings>(() => store.getSettings());
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dayOpen, setDayOpen] = useState(false);
  const [day, setDay] = useState(0);
  const openDay = (i: number) => { haptic(); setDay(i); setDayOpen(true); };
  const [locating, setLocating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { data, fetchedAt, loading, error, refresh } = useWeather(place, online);

  const toastTimer = useRef<number>();
  const showToast = useCallback((m: string) => {
    setToast(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);
  useEffect(() => onSwMessage(showToast), [showToast]);

  const choose = useCallback((p: Place) => {
    haptic();
    setPlace(p);
    store.setSelected(p);
    setSearchOpen(false);
    setMenuOpen(false);
  }, []);

  const locate = useCallback(async (silent = false) => {
    setLocating(true);
    try {
      const pos = await getDevicePosition();
      const { latitude: lat, longitude: lon } = pos.coords;
      const named = navigator.onLine ? await reverseGeocode(lat, lon) : { name: 'My Location', region: '' };
      choose({ id: 'device', name: named.name, region: named.region, lat, lon, isDevice: true });
    } catch {
      if (!silent) showToast('Location unavailable — check Location Services');
      if (!store.getSelected()) choose(FALLBACK);
    } finally {
      setLocating(false);
    }
  }, [choose, showToast]);

  // First launch: try GPS, otherwise fall back to London
  useEffect(() => {
    if (!place) locate(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- favourites (managed from the Search page) ----
  const toggleSaved = (p: Place) => {
    haptic();
    const on = saved.some((x) => x.id === p.id);
    const next = on ? saved.filter((x) => x.id !== p.id) : [...saved, p];
    setSaved(next);
    store.setPlaces(next);
    showToast(on ? `Removed ${p.name}` : `Saved ${p.name}`);
  };
  const updateSettings = (s: Settings) => {
    haptic();
    setSettings(s);
    store.setSettings(s);
  };

  // ---- share ----
  const canShare = typeof navigator.share === 'function';
  const share = async () => {
    if (!data || !place) return;
    try {
      await navigator.share({
        title: `Weather in ${place.name}`,
        text: `${temp(data.current.temperature_2m, settings)}° and ${codeInfo(data.current.weather_code).label.toLowerCase()} in ${place.name} right now.`
      });
    } catch { /* cancelled */ }
  };

  // ---- pull to refresh + swipe between saved places ----
  const scroller = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number; pulling: boolean; axis: 'x' | 'y' | null } | null>(null);
  const [pull, setPull] = useState(0);
  const [scrolled, setScrolled] = useState(false);   // dims the sky

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY, pulling: (scroller.current?.scrollTop ?? 0) <= 0, axis: null };
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const s = touch.current;
    if (!s) return;
    const t = e.touches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (!s.axis && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (s.axis === 'y' && s.pulling && dy > 0) {
      const p = Math.min(120, dy * 0.5);
      if (p >= PULL_TRIGGER && pull < PULL_TRIGGER) haptic();
      setPull(p);
    }
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current;
    touch.current = null;
    if (!s) return;
    if (pull >= PULL_TRIGGER) {
      if (online) refresh();
      else showToast("You're offline — showing saved forecast");
    }
    setPull(0);
    // horizontal swipe on the hero cycles through saved places
    const dx = e.changedTouches[0].clientX - s.x;
    const inHero = (e.target as HTMLElement).closest('.hero');
    if (s.axis === 'x' && inHero && Math.abs(dx) > 60 && saved.length > 1) {
      const idx = place ? saved.findIndex((p) => p.id === place.id) : -1;
      const next = dx < 0 ? (idx + 1) % saved.length : (idx - 1 + saved.length) % saved.length;
      choose(saved[next]);
    }
  };

  // ---- states without data ----
  if (!data) {
    if (!online) return <><StatusScreen mode="offline" saved={saved} onRetry={refresh} onPick={choose} />{toast && <div className="toast">{toast}</div>}</>;
    if (error) return <StatusScreen mode="error" message={error} saved={saved} onRetry={refresh} onPick={choose} />;
    return <StatusScreen mode="loading" saved={saved} onRetry={refresh} onPick={choose} />;
  }

  const info = codeInfo(data.current.weather_code);
  const isDay = data.current.is_day === 1;
  const heavy = [65, 82, 75, 86, 99].includes(data.current.weather_code);
  const savedIdx = place ? saved.findIndex((p) => p.id === place.id) : -1;

  return (
    <div className="app">
      <Sky kind={info.sky} isDay={isDay} heavy={heavy} dim={scrolled} />


      <main
        ref={scroller}
        className="scroll"
        onScroll={(e) => {
          const y = (e.target as HTMLElement).scrollTop;
          setScrolled(y > 140);
        }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div className="ptr" style={{ height: pull, opacity: pull / PULL_TRIGGER }}>
          <span className={`spinner spinner--sm ${pull >= PULL_TRIGGER ? 'is-ready' : ''}`} style={{ transform: `rotate(${pull * 4}deg)` }} />
        </div>
        {loading && pull === 0 && <div className="loading-bar" />}

        <header className="topbar">
          <button className="icon-btn" aria-label="Menu" onClick={() => { haptic(); setMenuOpen(true); }}>
            <MenuIcon />
          </button>
          <button className="place" onClick={() => { haptic(); setSearchOpen(true); }} aria-label="Change location">
            <span className="place__name"><PinIcon />{place?.name}</span>
            {place?.region && <span className="place__region">{place.region}</span>}
          </button>
          <button className="icon-btn" aria-label="Search locations" onClick={() => { haptic(); setSearchOpen(true); }}>
            <SearchIcon size={25} />
          </button>
        </header>

        {!online && fetchedAt && (
          <div className="banner">Offline · showing forecast from {ago(fetchedAt)}</div>
        )}

        <section className="hero">
          <div className="hero__temp">{temp(data.current.temperature_2m, settings)}<span aria-label="degrees" /></div>
          <div className="hero__label">{info.label}</div>
          <div className="hero__feels">Feels like {temp(data.current.apparent_temperature, settings)}°</div>
          {saved.length > 1 && savedIdx >= 0 && (
            <div className="dots" aria-hidden="true">
              {saved.map((p, i) => <span key={p.id} className={i === savedIdx ? 'is-on' : ''} />)}
            </div>
          )}
        </section>

        <HourlyStrip f={data} s={settings} onOpen={() => openDay(0)} />
        <DailyList f={data} s={settings} onSelect={openDay} />

        <footer className="foot">
          {fetchedAt && <>Updated {ago(fetchedAt)} · </>}
          Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a>
        </footer>
      </main>

      <SearchPage
        open={searchOpen}
        online={online}
        current={place}
        saved={saved}
        settings={settings}
        onClose={() => setSearchOpen(false)}
        onPick={choose}
        onToggleSave={toggleSaved}
        onLocate={() => locate(false)}
        locating={locating}
      />
      <SettingsPage
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        saved={saved}
        current={place}
        settings={settings}
        onSettings={updateSettings}
        onPick={choose}
        onShare={share}
        canShare={canShare}
        fetchedAt={fetchedAt}
      />

      <DaySheet open={dayOpen} day={day} onDay={setDay} onClose={() => setDayOpen(false)} f={data} s={settings} />

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
