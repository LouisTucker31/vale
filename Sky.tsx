import { useEffect, useId, useMemo, useState } from 'react';
import type { SkyKind } from './weatherCodes';

interface Props {
  kind: SkyKind;
  isDay: boolean;
  heavy?: boolean; // heavier precipitation
  dim?: boolean;   // darken while scrolled so lists stay readable
}

type Palette = [string, string, string, string];

const DAY: Record<SkyKind, Palette> = {
  clear: ['#3f6fae', '#6f9fd3', '#b9cfe3', '#e9c9a4'],
  partly: ['#3c4a6b', '#6a7698', '#b5a7b3', '#e2b48d'],
  cloudy: ['#3f4658', '#5f6679', '#868b9b', '#a6a2a8'],
  fog: ['#5d6372', '#80848f', '#a3a6ad', '#b8b6b6'],
  rain: ['#2e3548', '#4a5169', '#6f6f86', '#a58d8a'],
  storm: ['#1b202c', '#2c3141', '#454657', '#5d5662'],
  snow: ['#5c6a82', '#8794aa', '#b6bfcc', '#d9dde4']
};
const NIGHT: Palette = ['#070b1c', '#121a35', '#26304f', '#3e3f5c'];

const SUN_GLOW: Record<SkyKind, number> = { clear: 1, partly: 0.95, cloudy: 0.25, fog: 0.35, rain: 0.8, storm: 0.15, snow: 0.4 };
const CLOUD_AMOUNT: Record<SkyKind, number> = { clear: 0, partly: 0.8, cloudy: 1, fog: 0.6, rain: 1, storm: 1, snow: 1 };

// Puffs that make up the hero cloud (viewBox 400 × 860)
const PUFFS: [number, number, number][] = [
  // back row (tops)
  [205, 132, 44], [160, 150, 40], [250, 150, 42], [120, 185, 42], [290, 182, 40],
  // main body
  [180, 185, 62], [235, 190, 58], [140, 220, 55], [280, 225, 50], [95, 250, 42], [320, 255, 38],
  [205, 235, 66], [160, 265, 52], [250, 262, 54], [115, 280, 36], [300, 280, 36],
  // base
  [140, 300, 34], [185, 305, 38], [230, 305, 38], [270, 300, 34], [90, 285, 26], [330, 285, 26],
  // cauliflower detail
  [178, 140, 26], [228, 128, 24], [270, 160, 26], [140, 172, 24], [105, 215, 26], [312, 215, 24]
];

export function Sky({ kind, isDay, heavy, dim }: Props) {
  const u = useId().replace(/:/g, '');
  const pal = isDay ? DAY[kind] : NIGHT;
  const glow = isDay ? SUN_GLOW[kind] : 0;
  const cloudAmt = CLOUD_AMOUNT[kind];
  const night = !isDay;
  const stars = night && (kind === 'clear' || kind === 'partly');
  const precip = kind === 'rain' || kind === 'storm' ? 'rain' : kind === 'snow' ? 'snow' : null;

  const particles = useMemo(() => {
    const n = precip === 'snow' ? 45 : heavy || kind === 'storm' ? 90 : 55;
    return Array.from({ length: n }, (_, i) => ({
      left: (i * 37.3) % 100,
      delay: -((i * 0.731) % 2.5),
      dur: precip === 'snow' ? 6 + ((i * 1.7) % 5) : 0.7 + ((i * 0.13) % 0.5),
      op: 0.25 + ((i * 0.17) % 0.5),
      top: 26 + ((i * 3.1) % 12)
    }));
  }, [precip, heavy, kind]);

  const starField = useMemo(
    () => Array.from({ length: 60 }, (_, i) => ({ x: (i * 67.1) % 400, y: (i * 41.7) % 420, r: 0.4 + ((i * 7) % 10) / 12, d: (i % 5) * 0.8 })),
    []
  );

  const cloudBase = night ? ['#4a5170', '#262c45'] : kind === 'storm' ? ['#6b6d80', '#2f3242'] : kind === 'clear' ? ['#ffffff', '#c9d4e4'] : ['#e7e9f2', '#5d6580'];
  const rim = night ? '#9aa3c7' : '#ffd79a';

  return (
    <div className={`sky sky--${kind} ${night ? 'sky--night' : ''}`} aria-hidden="true">
      <svg className="sky__svg" viewBox="0 0 400 860" preserveAspectRatio="xMidYMin slice">
        <defs>
          <linearGradient id={`${u}skyBg`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={pal[0]} />
            <stop offset=".35" stopColor={pal[1]} />
            <stop offset=".62" stopColor={pal[2]} />
            <stop offset="1" stopColor={pal[3]} />
          </linearGradient>
          <radialGradient id={`${u}sunGlow`} cx="285" cy="185" r="260" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffe9b0" stopOpacity=".95" />
            <stop offset=".25" stopColor="#ffc777" stopOpacity=".55" />
            <stop offset=".6" stopColor="#f2a174" stopOpacity=".15" />
            <stop offset="1" stopColor="#f2a174" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${u}sunDisc`} cx="45%" cy="40%" r="60%">
            <stop offset="0" stopColor="#fffbe6" />
            <stop offset="1" stopColor="#ffd88a" />
          </radialGradient>
          <radialGradient id={`${u}moonGlow`} cx="290" cy="170" r="150" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#dfe5ff" stopOpacity=".28" />
            <stop offset="1" stopColor="#dfe5ff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${u}moonDisc`} cx="40%" cy="38%" r="65%">
            <stop offset="0" stopColor="#fffdf2" />
            <stop offset="1" stopColor="#d8d4c4" />
          </radialGradient>
          <linearGradient id={`${u}cloudFill`} x1="0" y1="110" x2="0" y2="350" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={cloudBase[0]} />
            <stop offset="1" stopColor={cloudBase[1]} />
          </linearGradient>
          <radialGradient id={`${u}puffHi`} cx="38%" cy="30%" r="70%">
            <stop offset="0" stopColor="#ffffff" stopOpacity={night ? 0.12 : 0.55} />
            <stop offset=".55" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#1e2335" stopOpacity={night ? 0.18 : 0.1} />
          </radialGradient>
          <radialGradient id={`${u}cloudRim`} cx="300" cy="175" r="190" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={rim} stopOpacity=".95" />
            <stop offset=".55" stopColor={rim} stopOpacity=".35" />
            <stop offset="1" stopColor={rim} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${u}hillBack`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={night ? '#2a3050' : '#5b6178'} stopOpacity=".85" />
            <stop offset="1" stopColor={night ? '#1a1f36' : '#3c4157'} />
          </linearGradient>
          <linearGradient id={`${u}hillFront`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={night ? '#1b2038' : '#3e4459'} />
            <stop offset="1" stopColor={night ? '#0b0e1c' : '#262a3a'} />
          </linearGradient>
          <filter id={`${u}soft`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
          <filter id={`${u}mist`} x="-30%" y="-50%" width="160%" height="200%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>

        <rect width="400" height="860" fill={`url(#${u}skyBg)`} />

        {stars && (
          <g className="sky__stars">
            {starField.map((s, i) => (
              <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" style={{ animationDelay: `${s.d}s` }} />
            ))}
          </g>
        )}

        {glow > 0 && (
          <g opacity={glow}>
            <circle cx="285" cy="185" r="260" fill={`url(#${u}sunGlow)`} />
            <circle cx="285" cy="185" r="46" fill={`url(#${u}sunDisc)`} opacity={kind === 'clear' || kind === 'partly' ? 1 : 0.85} />
          </g>
        )}
        {night && (
          <g>
            <circle cx="290" cy="170" r="150" fill={`url(#${u}moonGlow)`} />
            <circle cx="290" cy="170" r="32" fill={`url(#${u}moonDisc)`} opacity={kind === 'clear' || kind === 'partly' ? 1 : 0.35} />
          </g>
        )}

        {cloudAmt > 0 && (
          <g className="sky__cloud" opacity={cloudAmt}>
          <g transform="translate(0 -28)" filter={`url(#${u}soft)`}>
            <g fill={`url(#${u}cloudFill)`}>
              {PUFFS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
            </g>
            <g fill={`url(#${u}puffHi)`}>
              {PUFFS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
            </g>
            {(glow > 0.3 || night) && (
              <g fill={`url(#${u}cloudRim)`} opacity={night ? 0.35 : glow * 0.9}>
                {PUFFS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
              </g>
            )}
          </g>
          </g>
        )}

        {/* Misty hills */}
        <g className="sky__hills">
          <path d="M-20 560 C40 520 90 505 140 528 C190 548 220 500 270 492 C320 485 360 520 420 505 L420 860 L-20 860 Z" fill={`url(#${u}hillBack)`} opacity=".75" />
          <ellipse className="sky__mist sky__mist--a" cx="120" cy="560" rx="220" ry="34" fill="#c7c9d6" opacity=".28" filter={`url(#${u}mist)`} />
          <path d="M-20 640 C50 600 110 590 170 612 C230 632 280 585 340 590 C380 594 400 610 420 605 L420 860 L-20 860 Z" fill={`url(#${u}hillFront)`} />
          <ellipse className="sky__mist sky__mist--b" cx="300" cy="640" rx="240" ry="38" fill="#c7c9d6" opacity=".22" filter={`url(#${u}mist)`} />
          <ellipse className="sky__mist sky__mist--a" cx="80" cy="720" rx="260" ry="40" fill="#b9bccb" opacity=".16" filter={`url(#${u}mist)`} />
        </g>
      </svg>

      {precip && (
        <div className={`precip precip--${precip}`}>
          {particles.map((p, i) => (
            <span key={i} style={{ left: `${p.left}%`, top: `${p.top}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, opacity: p.op }} />
          ))}
        </div>
      )}
      {kind === 'storm' && <div className="flash" />}
      {kind === 'fog' && <div className="fog-veil" />}
      <div className="sky__shade" />
      <div className={`sky__dim ${dim ? 'is-on' : ''}`} />
    </div>
  );
}

/** Cross-fades between skies when the conditions (or the place) change. */
export function SkyStack(props: Props) {
  const key = `${props.kind}-${props.isDay}-${!!props.heavy}`;
  const [layers, setLayers] = useState([{ key, props }]);
  useEffect(() => {
    setLayers((l) => (l[l.length - 1].key === key ? l.map((x, i) => (i === l.length - 1 ? { key, props } : x)) : [...l.slice(-1), { key, props }]));
    const t = setTimeout(() => setLayers((l) => l.slice(-1)), 900);
    return () => clearTimeout(t);
  }, [key, props.dim]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {layers.map((l, i) => (
        <div key={l.key + i} className={`sky-layer ${i > 0 ? 'sky-layer--in' : ''}`}>
          <Sky {...l.props} dim={props.dim} />
        </div>
      ))}
    </>
  );
}
