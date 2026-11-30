import { useId } from 'react';

/** SVG path for the lit part of the moon (phase 0 = new, 0.5 = full). */
export function moonPath(cx: number, cy: number, r: number, phase: number) {
  const k = Math.cos(2 * Math.PI * phase);
  const waxing = phase < 0.5;
  const rx = Math.max(0.01, Math.abs(k) * r);
  const outer = waxing ? 1 : 0;
  const inner = k > 0 ? (waxing ? 0 : 1) : (waxing ? 1 : 0);
  return `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${outer} ${cx} ${cy + r} A ${rx} ${r} 0 0 ${inner} ${cx} ${cy - r} Z`;
}

/** Draws the moon at a given phase (0 = new, 0.5 = full). */
export function MoonIcon({ phase, size = 44 }: { phase: number; size?: number }) {
  const id = useId().replace(/:/g, '');
  const r = 20;
  const d = moonPath(24, 24, r, phase);
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}m`} cx="40%" cy="38%" r="70%">
          <stop offset="0" stopColor="#fffdf2" />
          <stop offset="1" stopColor="#d9d4c2" />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r={r} fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
      <path d={d} fill={`url(#${id}m)`} />
    </svg>
  );
}
