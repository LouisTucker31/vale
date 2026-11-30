import { useId, useRef, type ReactNode } from 'react';

/**
 * Simple dependency-free SVG charts on a 0–24h axis, styled to match Vale.
 * Drag across any chart to scrub: the parent receives the hour under your finger.
 */

const W = 360;
const PAD = { l: 2, r: 34, t: 10, b: 20 };

export interface Pt { x: number; y: number } // x = hour of day (0–24)

export const hourOf = (iso: string) => Number(iso.slice(11, 13)) + Number(iso.slice(14, 16)) / 60;

export const nearest = (pts: Pt[], x: number) =>
  pts.reduce<Pt | null>((best, p) => (!best || Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best), null);

function niceTicks(min: number, max: number, count = 3) {
  const span = Math.max(max - min, 1e-6);
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(6));
  return { lo, hi, ticks };
}

export interface ScrubProps {
  cursor: number | null;
  onScrub: (x: number | null) => void;
}

interface FrameProps extends ScrubProps {
  height: number;
  min: number;
  max: number;
  fmt: (v: number) => string;
  nowX?: number | null;
  snap: number; // hours, e.g. 1 or 0.25
  children: (sx: (x: number) => number, sy: (y: number) => number, id: string) => ReactNode;
}

function Frame({ height, min, max, fmt, nowX, snap, cursor, onScrub, children }: FrameProps) {
  const id = useId().replace(/:/g, '');
  const ref = useRef<SVGSVGElement>(null);
  const active = useRef(false);
  const { lo, hi, ticks } = niceTicks(min, max);
  const x0 = PAD.l, x1 = W - PAD.r, y0 = PAD.t, y1 = height - PAD.b;
  const sx = (x: number) => x0 + (x / 24) * (x1 - x0);
  const sy = (y: number) => y1 - ((y - lo) / (hi - lo || 1)) * (y1 - y0);

  const hourAt = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    const h = Math.min(24, Math.max(0, ((px - x0) / (x1 - x0)) * 24));
    return Math.round(h / snap) * snap;
  };
  const down = (e: React.PointerEvent) => { active.current = true; onScrub(hourAt(e.clientX)); };
  const move = (e: React.PointerEvent) => { if (active.current) onScrub(hourAt(e.clientX)); };
  const up = () => { active.current = false; onScrub(null); };

  return (
    <svg ref={ref} className="chart" viewBox={`0 0 ${W} ${height}`} role="img"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x0} x2={x1} y1={sy(t)} y2={sy(t)} className="chart__grid" />
          <text x={x1 + 6} y={sy(t) + 3.5} className="chart__ylab">{fmt(t)}</text>
        </g>
      ))}
      {[0, 6, 12, 18].map((h) => (
        <text key={h} x={sx(h) + 1} y={height - 5} className="chart__xlab">{String(h).padStart(2, '0')}</text>
      ))}
      {children(sx, sy, id)}
      {nowX != null && cursor == null && (
        <line x1={sx(nowX)} x2={sx(nowX)} y1={y0} y2={y1} className="chart__now" />
      )}
      {cursor != null && <line x1={sx(cursor)} x2={sx(cursor)} y1={y0 - 6} y2={y1} className="chart__cursor" />}
      {/* invisible hit area so drags anywhere on the chart scrub */}
      <rect x={x0} y={0} width={x1 - x0} height={height} fill="transparent" />
    </svg>
  );
}

const path = (pts: Pt[], sx: (x: number) => number, sy: (y: number) => number) =>
  pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');

/* ---------------- Line (temperature, wind) ---------------- */
interface LineProps extends ScrubProps {
  pts: Pt[];
  nowX?: number | null;
  fmt: (v: number) => string;
  tone: 'warm' | 'mint';
  floor?: number;        // force the axis to include this value (e.g. 0 for wind)
  markHiLo?: boolean;
}
export function LineChart({ pts, nowX, fmt, tone, floor, markHiLo, cursor, onScrub }: LineProps) {
  if (!pts.length) return null;
  const ys = pts.map((p) => p.y);
  const min = Math.min(...ys, floor ?? Infinity) - (floor != null ? 0 : 1);
  const max = Math.max(...ys) + 1;
  const hiP = pts.reduce((a, b) => (b.y > a.y ? b : a));
  const loP = pts.reduce((a, b) => (b.y < a.y ? b : a));
  const at = cursor != null ? nearest(pts, cursor) : null;
  return (
    <Frame height={170} min={min} max={max} fmt={fmt} nowX={nowX} snap={1} cursor={cursor} onScrub={onScrub}>
      {(sx, sy, id) => {
        const line = path(pts, sx, sy);
        const base = 170 - PAD.b;
        const past = nowX != null ? sx(nowX) : null;
        return (
          <>
            <defs>
              <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={tone === 'warm' ? '#f3c9a6' : '#a9e4d6'} stopOpacity=".38" />
                <stop offset="1" stopColor={tone === 'warm' ? '#7d8cc4' : '#a9e4d6'} stopOpacity="0" />
              </linearGradient>
              {past != null && (
                <clipPath id={`${id}p`}><rect x="0" y="0" width={past} height="999" /></clipPath>
              )}
            </defs>
            <path d={`${line}L${sx(pts[pts.length - 1].x)},${base}L${sx(pts[0].x)},${base}Z`} fill={`url(#${id}a)`} />
            <path d={line} className={`chart__line chart__line--${tone}`} />
            {past != null && <path d={line} className="chart__line chart__line--past" clipPath={`url(#${id}p)`} />}
            {markHiLo && cursor == null && (
              <>
                <text x={sx(hiP.x)} y={sy(hiP.y) - 8} className="chart__mark">H</text>
                <text x={sx(loP.x)} y={sy(loP.y) + 16} className="chart__mark">L</text>
              </>
            )}
            {at && <circle cx={sx(at.x)} cy={sy(at.y)} r="5" className="chart__dot" />}
          </>
        );
      }}
    </Frame>
  );
}

/* ---------------- Bars (rain / snow per 15 min) ---------------- */
interface BarProps extends ScrubProps {
  bars: Pt[]; // x = end of the 15-minute interval
  nowX?: number | null;
  snow?: boolean;
}
export function BarChart({ bars, nowX, snow, cursor, onScrub }: BarProps) {
  const peak = Math.max(0, ...bars.map((b) => b.y));
  const max = Math.max(peak * 1.15, 0.5);
  const at = cursor != null ? nearest(bars, cursor) : null;
  return (
    <Frame height={150} min={0} max={max} fmt={(v) => (v === 0 ? '0' : `${+v.toFixed(2)}`)} nowX={nowX} snap={0.25} cursor={cursor} onScrub={onScrub}>
      {(sx, sy, id) => {
        const bw = Math.max(1, sx(0.25) - sx(0) - 1.2);
        const bottom = sy(0);
        return (
          <>
            <defs>
              <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={snow ? '#ffffff' : '#9fd0ff'} />
                <stop offset="1" stopColor={snow ? '#b9c6e0' : '#5a8fe0'} />
              </linearGradient>
            </defs>
            {bars.map((b, i) => b.y > 0 && (
              <rect key={i} x={sx(b.x - 0.25) + 0.6} y={sy(b.y)} width={bw} height={Math.max(1, bottom - sy(b.y))} rx="1"
                fill={`url(#${id}b)`} opacity={at ? (at === b ? 1 : 0.45) : nowX != null && b.x <= nowX ? 0.45 : 1} />
            ))}
            {peak === 0 && (
              <text x={(sx(0) + sx(24)) / 2} y={(sy(max) + bottom) / 2 + 4} className="chart__empty">No {snow ? 'snow' : 'rain'} expected</text>
            )}
          </>
        );
      }}
    </Frame>
  );
}
