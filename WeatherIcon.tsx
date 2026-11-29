import { useId } from 'react';
import type { IconKind } from './weatherCodes';

interface Props {
  kind: IconKind;
  size?: number;
}

/** Soft, slightly 3D weather glyphs drawn in SVG (no image assets → tiny & offline-safe). */
export function WeatherIcon({ kind, size = 36 }: Props) {
  const id = useId().replace(/:/g, '');
  const g = (n: string) => `${id}-${n}`;

  const sun = (cx: number, cy: number, r: number) => (
    <g>
      <circle cx={cx} cy={cy} r={r * 1.55} fill={`url(#${g('glow')})`} />
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i * Math.PI) / 4;
        return (
          <line key={i} x1={cx + Math.cos(a) * r * 1.25} y1={cy + Math.sin(a) * r * 1.25}
            x2={cx + Math.cos(a) * r * 1.55} y2={cy + Math.sin(a) * r * 1.55}
            stroke="#ffc93c" strokeWidth={r * 0.16} strokeLinecap="round" />
        );
      })}
      <circle cx={cx} cy={cy} r={r} fill={`url(#${g('sun')})`} />
    </g>
  );

  const moon = (cx: number, cy: number, r: number) => (
    <g>
      <mask id={g('mmask')}>
        <rect x="0" y="0" width="64" height="64" fill="#fff" />
        <circle cx={cx + r * 0.55} cy={cy - r * 0.35} r={r * 0.9} fill="#000" />
      </mask>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${g('moon')})`} mask={`url(#${g('mmask')})`} />
    </g>
  );

  const cloud = (dx = 0, dy = 0, s = 1, dark = false) => (
    <g transform={`translate(${dx} ${dy}) scale(${s})`} fill={`url(#${g(dark ? 'cloudDark' : 'cloud')})`}>
      <circle cx="23" cy="35" r="9.5" />
      <circle cx="33.5" cy="29" r="12.5" />
      <circle cx="45" cy="36" r="9" />
      <rect x="13.5" y="34" width="41" height="12.5" rx="6.25" />
    </g>
  );

  const drops = (n: number, short = false) => (
    <g stroke="#7fb4ff" strokeWidth="2.2" strokeLinecap="round">
      {[22, 31, 40, 49].slice(0, n).map((x, i) => (
        <line key={x} x1={x} y1={51 + (i % 2) * 2} x2={x - 2.5} y2={short ? 56 + (i % 2) * 2 : 59 + (i % 2) * 2} />
      ))}
    </g>
  );

  const flakes = (
    <g fill="#ffffff">
      {[[22, 53], [32, 57], [42, 53], [27, 60], [37, 61]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="2" />
      ))}
    </g>
  );

  let body: JSX.Element;
  switch (kind) {
    case 'clear-day': body = sun(32, 32, 12); break;
    case 'clear-night': body = moon(32, 32, 14); break;
    case 'partly-day': body = <>{sun(40, 22, 9.5)}{cloud(-3, 4, 1)}</>; break;
    case 'partly-night': body = <>{moon(42, 20, 10)}{cloud(-3, 4, 1)}</>; break;
    case 'cloudy': body = <>{cloud(6, -6, 0.8, true)}{cloud(-2, 4, 1)}</>; break;
    case 'fog':
      body = (
        <>
          {cloud(0, -2, 1)}
          <g stroke="#dfe5ee" strokeWidth="3" strokeLinecap="round" opacity=".9">
            <line x1="14" y1="51" x2="50" y2="51" />
            <line x1="20" y1="57" x2="56" y2="57" />
          </g>
        </>
      );
      break;
    case 'drizzle': body = <>{cloud(0, -2, 1)}{drops(3, true)}</>; break;
    case 'rain': body = <>{cloud(0, -2, 1, true)}{drops(4)}</>; break;
    case 'showers-day': body = <>{sun(42, 18, 8.5)}{cloud(-2, 0, 1)}{drops(3)}</>; break;
    case 'showers-night': body = <>{moon(44, 16, 9)}{cloud(-2, 0, 1)}{drops(3)}</>; break;
    case 'snow': body = <>{cloud(0, -2, 1)}{flakes}</>; break;
    case 'sleet': body = <>{cloud(0, -2, 1)}{drops(2)}<circle cx="36" cy="56" r="2" fill="#fff" /><circle cx="45" cy="58" r="2" fill="#fff" /></>; break;
    case 'storm':
      body = (
        <>
          {cloud(0, -3, 1, true)}
          <path d="M34 44 L26 56 H32 L28 64 L40 50 H34 L38 44 Z" fill="#ffd23f" stroke="#f5a623" strokeWidth=".8" strokeLinejoin="round" />
        </>
      );
      break;
  }

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="wx-icon">
      <defs>
        <radialGradient id={g('sun')} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#fff3b0" />
          <stop offset=".55" stopColor="#ffcf3f" />
          <stop offset="1" stopColor="#ff9f1c" />
        </radialGradient>
        <radialGradient id={g('glow')}>
          <stop offset="0" stopColor="#ffd56a" stopOpacity=".55" />
          <stop offset="1" stopColor="#ffd56a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={g('moon')} cx="35%" cy="35%" r="75%">
          <stop offset="0" stopColor="#fffbe8" />
          <stop offset="1" stopColor="#e6d9a8" />
        </radialGradient>
        <linearGradient id={g('cloud')} x1="0" y1="16" x2="0" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".6" stopColor="#e9eef6" />
          <stop offset="1" stopColor="#b7c2d4" />
        </linearGradient>
        <linearGradient id={g('cloudDark')} x1="0" y1="16" x2="0" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#dfe4ee" />
          <stop offset=".6" stopColor="#b9c3d3" />
          <stop offset="1" stopColor="#8c97ab" />
        </linearGradient>
      </defs>
      {body}
    </svg>
  );
}
