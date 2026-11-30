import { useCallback, useEffect, useRef, useState } from 'react';
import { SkyStack } from './Sky';
import { MenuIcon, PinIcon, SearchIcon } from './Icons';
import { DailyList, HourlyStrip } from './ForecastSections';
import { DaySheet } from './DaySheet';
import { SearchPage } from './SearchPage';
import { SettingsPage } from './SettingsPage';
import { StatusScreen } from './StatusScreen';
import { useOnline } from './useOnline';
import { useWeather } from './useWeather';
import { usePullToRefresh } from './usePullToRefresh';
import { useSwipePlaces } from './useSwipePlaces';
import { getDevicePosition, reverseGeocode } from './api';
import { store } from './storage';
import { codeInfo } from './weatherCodes';
import { distanceKm, moonOn, nowcast, stormLabel, upcomingStorms } from './insights';
import { ago, hourLabel, temp } from './format';
import { haptic } from './haptics';
import { onSwMessage } from './sw';
import type { Place, Settings } from './types';

const FALLBACK: Place = { id: '2643743', name: 'London', region: 'United Kingdom', lat: 51.5085, lon: -0.1257 };

export default function App() {
  const online = useOnline();
  const [place, setPlace] = useState<Place | null>(() => store.getSelected());
  const [saved, setSaved] = useState<Place[]>(() => store.getPlaces());
  const [settings, setSettings] = useState<Settings>(() => store.getSettings());
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dayOpen, setDayOpen] = useState(false);
  const [day, setDay] = useState(0);
  const openDay = useCallback((i: number) => { haptic(); setDay(i); setDayOpen(true); }, []);
  const openToday = useCallback(() => openDay(0), [openDay]);

  // While a page or the day panel covers the home screen, pause the sky's animation (saves the GPU)
  const covered = searchOpen || menuOpen || dayOpen;
  useEffect(() => {
    if (!covered) { document.documentElement.classList.remove('is-covered'); return; }
    const t = setTimeout(() => document.documentElement.classList.add('is-covered'), 450); // after the slide-in
    return () => clearTimeout(t);
  }, [covered]);
  const [locating, setLocating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { data, fetchedAt, loading, error, pending, refresh } = useWeather(place, online);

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

  // ---- share: a picture card of the current weather ----
  const canShare = true;
  const share = async () => {
    if (!data || !place) return;
    try {
      const { shareCard } = await import('./shareCard'); // loaded only when needed
      const how = await shareCard(data, place, settings);
      if (how === 'downloaded') showToast('Weather card saved');
    } catch { /* cancelled */ }
  };

  // ---- open the nearest saved place (only if location access was already granted: never prompts) ----
  const lastAuto = useRef(0);
  const autoNearest = useCallback(async () => {
    if (!settings.autoNearest || !navigator.onLine) return;
    lastAuto.current = Date.now();
    try {
      const perm = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
      if (perm?.state !== 'granted') return;
      const pos = await getDevicePosition();
      const { latitude: lat, longitude: lon } = pos.coords;
      const cur = store.getSelected();
      const near = store.getPlaces()
        .map((p) => ({ p, d: distanceKm(lat, lon, p.lat, p.lon) }))
        .sort((a, b) => a.d - b.d)[0];
      if (near && near.d <= 25) {
        if (near.p.id !== cur?.id) {
          setPlace(near.p); store.setSelected(near.p);
          showToast(`Showing ${near.p.name} · nearest saved place`);
        }
      } else if (cur?.isDevice && distanceKm(lat, lon, cur.lat, cur.lon) > 2) {
        const named = await reverseGeocode(lat, lon);
        const p = { ...cur, name: named.name, region: named.region, lat, lon };
        setPlace(p); store.setSelected(p);
      }
    } catch { /* location unavailable: stay put */ }
  }, [settings.autoNearest, showToast]);
  useEffect(() => {
    const t = setTimeout(autoNearest, 1200);
    const onVis = () => { if (document.visibilityState === 'visible' && Date.now() - lastAuto.current > 20 * 60 * 1000) autoNearest(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', onVis); };
  }, [autoNearest]);

  // ---- pull to refresh (native-feeling, no re-render per frame) ----
  const doRefresh = useCallback(async () => {
    if (!navigator.onLine) { showToast("You're offline — showing saved forecast"); return; }
    await refresh();
  }, [refresh, showToast]);
  const { scrollRef: scroller, contentRef, indicatorRef } = usePullToRefresh(doRefresh, [!!data]);
  const [scrolled, setScrolled] = useState(false);   // dims the sky
  const scrolledRef = useRef(false);

  // ---- swipe left/right between saved places (animated) ----
  const swipeTo = (dir: 1 | -1) => {
    if (saved.length < 2) return;
    const idx = place ? saved.findIndex((p) => p.id === place.id) : -1;
    const next = dir === 1 ? (idx + 1) % saved.length : (idx - 1 + saved.length) % saved.length;
    setPlace(saved[next]);
    store.setSelected(saved[next]);
  };
  const heroRef = useRef<HTMLDivElement>(null);
  useSwipePlaces(scroller, heroRef, saved.length, swipeTo, !!data);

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
  const rainLine = nowcast(data);
  const storm = upcomingStorms(data);
  const moon = moonOn(new Date());

  return (
    <div className="app">
      <SkyStack kind={info.sky} isDay={isDay} heavy={heavy} dim={scrolled} moonPhase={Math.round(moon.phase * 100) / 100} />


      <main
        ref={scroller}
        className="scroll"
        onScroll={(e) => {
          const y = (e.target as HTMLElement).scrollTop;
          if ((y > 140) !== scrolledRef.current) { scrolledRef.current = y > 140; setScrolled(y > 140); } // re-render only when crossing
        }}
      >
        <div className="ptr" ref={indicatorRef} aria-hidden="true">
          <svg viewBox="0 0 28 28" width="28" height="28">
            <circle cx="14" cy="14" r="11" className="ptr__track" />
            <circle cx="14" cy="14" r="11" className="ptr__arc" strokeDasharray={2 * Math.PI * 11} strokeDashoffset={2 * Math.PI * 11} />
          </svg>
        </div>
        {loading && <div className="loading-bar" />}
        <div className={`scroll__inner ${pending ? 'is-pending' : ''}`} ref={contentRef}>

        <header className="topbar">
          <button className="icon-btn" aria-label="Menu" onClick={() => { haptic(); setMenuOpen(true); }}>
            <MenuIcon />
          </button>
          <button className="place" onClick={() => { haptic(); setSearchOpen(true); }} aria-label="Change location">
            <span key={place?.id} className="place__name fade-in"><PinIcon />{place?.name}</span>
            {place?.region && <span className="place__region">{place.region}</span>}
          </button>
          <button className="icon-btn" aria-label="Search locations" onClick={() => { haptic(); setSearchOpen(true); }}>
            <SearchIcon size={25} />
          </button>
        </header>

        {!online && pending && place && (
          <div className="banner">Offline · no saved forecast for {place.name} yet</div>
        )}
        {online && pending && error && place && (
          <div className="banner">Couldn't load {place.name} · pull down to retry</div>
        )}
        {!online && !pending && fetchedAt && (
          <div className="banner">Offline · showing forecast from {ago(fetchedAt)}</div>
        )}

        <section className="hero">
          {/* only this block slides when you swipe between places */}
          <div className="hero__slide" ref={heroRef}>
            <div className="hero__temp">{temp(data.current.temperature_2m, settings)}<span aria-label="degrees" /></div>
            <div className="hero__label">{info.label}</div>
            <div className="hero__feels">Feels like {temp(data.current.apparent_temperature, settings)}°</div>
            {rainLine && <div className="hero__now">{rainLine}</div>}
            {storm && (
              <div className={`storm storm--${storm.level}`}>
                <svg width="12" height="16" viewBox="0 0 12 16" aria-hidden="true"><path d="M7 0 L1 9 H5 L4 16 L11 6 H7 L8 0Z" fill="currentColor" /></svg>
                {stormLabel[storm.level]} chance of thunder · {hourLabel(storm.time) === hourLabel(data.current.time) ? 'now' : `around ${hourLabel(storm.time)}`}
              </div>
            )}
          </div>
          {saved.length > 1 && savedIdx >= 0 && (
            <div className="dots" aria-hidden="true">
              {saved.map((p, i) => <span key={p.id} className={i === savedIdx ? 'is-on' : ''} />)}
            </div>
          )}
        </section>

        {/* the rest stays in place and gently fades to the new place's forecast */}
        <div key={place?.id} className="fade-in">
          <HourlyStrip f={data} s={settings} onOpen={openToday} />
          <DailyList f={data} s={settings} onSelect={openDay} />
        </div>

        <footer className="foot">
          {fetchedAt && <>Updated {ago(fetchedAt)} · </>}
          Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a>
        </footer>
        </div>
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
