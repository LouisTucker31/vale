import { useId, type ReactNode } from 'react';

/** Small dependency-free SVG charts drawn on a 0–24h axis, styled to match Vale. */

const W = 360;
const PAD = { l: 4, r: 40, t: 12, b: 22 };

export interface Pt { x: number; y: number } // x = hour of day (0–24)

export const hourOf = (iso: string) => Number(iso.slice(11, 13)) + Number(iso.slice(14, 16)) / 60;

function niceTicks(min: number, max: number, count = 4) {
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

interface FrameProps {
  height: number;
  min: number;
  max: number;
  fmt: (v: number) => string;
  nowX?: number | null;
  tickCount?: number;
  children: (sx: (x: number) => number, sy: (y: number) => number, ids: { id: string }) => ReactNode;
}

function Frame({ height, min, max, fmt, nowX, tickCount = 4, children }: FrameProps) {
  const id = useId().replace(/:/g, '');
  const { lo, hi, ticks } = niceTicks(min, max, tickCount);
  const x0 = PAD.l, x1 = W - PAD.r, y0 = PAD.t, y1 = height - PAD.b;
  const sx = (x: number) => x0 + (x / 24) * (x1 - x0);
  const sy = (y: number) => y1 - ((y - lo) / (hi - lo || 1)) * (y1 - y0);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${height}`} role="img">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x0} x2={x1} y1={sy(t)} y2={sy(t)} className="chart__grid" />
          <text x={x1 + 6} y={sy(t) + 3.5} className="chart__ylab">{fmt(t)}</text>
        </g>
      ))}
      {[6, 12, 18].map((h) => <line key={h} x1={sx(h)} x2={sx(h)} y1={y0} y2={y1} className="chart__vgrid" />)}
      {[0, 6, 12, 18].map((h) => (
        <text key={h} x={sx(h) + 2} y={height - 6} className="chart__xlab">{String(h).padStart(2, '0')}</text>
      ))}
      {children(sx, sy, { id })}
      {nowX != null && (
        <g>
          <rect x={x0} y={y0} width={Math.max(0, sx(nowX) - x0)} height={y1 - y0} className="chart__past" />
          <line x1={sx(nowX)} x2={sx(nowX)} y1={y0 - 4} y2={y1} className="chart__now" />
        </g>
      )}
      <line x1={x0} x2={x1} y1={y1} y2={y1} className="chart__base" />
    </svg>
  );
}

const path = (pts: Pt[], sx: (x: number) => number, sy: (y: number) => number) =>
  pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');

/* ---------------- Temperature ---------------- */
export function TempChart({ actual, feels, nowX, unit }: { actual: Pt[]; feels?: Pt[]; nowX?: number | null; unit: string }) {
  if (!actual.length) return null;
  const all = [...actual, ...(feels ?? [])].map((p) => p.y);
  const min = Math.min(...all) - 1, max = Math.max(...all) + 1;
  const hiP = actual.reduce((a, b) => (b.y > a.y ? b : a));
  const loP = actual.reduce((a, b) => (b.y < a.y ? b : a));
  return (
    <Frame height={190} min={min} max={max} fmt={(v) => `${Math.round(v)}°`} nowX={nowX}>
      {(sx, sy, { id }) => {
        const line = path(actual, sx, sy);
        const base = 190 - PAD.b;
        const area = `${line}L${sx(actual[actual.length - 1].x)},${base}L${sx(actual[0].x)},${base}Z`;
        return (
          <>
            <defs>
              <linearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f3c9a6" stopOpacity=".45" />
                <stop offset="1" stopColor="#7d8cc4" stopOpacity=".04" />
              </linearGradient>
            </defs>
            <path d={area} fill={`url(#${id}t)`} />
            {feels && feels.length > 0 && <path d={path(feels, sx, sy)} className="chart__line chart__line--dash" />}
            <path d={line} className="chart__line chart__line--temp" />
            <circle cx={sx(hiP.x)} cy={sy(hiP.y)} r="3.5" className="chart__dot" />
            <text x={sx(hiP.x)} y={sy(hiP.y) - 9} className="chart__mark">H {Math.round(hiP.y)}{unit}</text>
            <circle cx={sx(loP.x)} cy={sy(loP.y)} r="3.5" className="chart__dot" />
            <text x={sx(loP.x)} y={sy(loP.y) + 17} className="chart__mark">L {Math.round(loP.y)}{unit}</text>
          </>
        );
      }}
    </Frame>
  );
}

/* ---------------- Rain / snow ---------------- */
interface PrecipProps {
  bars: Pt[];          // 15-min amounts (x = end of interval)
  line?: Pt[];         // rain: chance % (0–100) · snow: depth (cm)
  lineMax?: number;    // scale for the line (100 for %)
  unit: string;        // 'mm' | 'cm'
  nowX?: number | null;
  snow?: boolean;
}
export function PrecipChart({ bars, line, lineMax = 100, unit, nowX, snow }: PrecipProps) {
  const peak = Math.max(0, ...bars.map((b) => b.y));
  const max = Math.max(peak * 1.15, snow ? 0.5 : 0.5);
  return (
    <Frame height={170} min={0} max={max} fmt={(v) => (v === 0 ? '0' : `${+v.toFixed(2)}`)} nowX={nowX} tickCount={3}>
      {(sx, sy, { id }) => {
        const bw = Math.max(1, sx(0.25) - sx(0) - 1.2);
        const top = sy(max);
        const bottom = sy(0);
        const ly = (v: number) => bottom - (Math.min(v, lineMax) / (lineMax || 1)) * (bottom - top);
        const linePts = line?.map((p) => `${sx(p.x).toFixed(1)},${ly(p.y).toFixed(1)}`) ?? [];
        return (
          <>
            <defs>
              <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={snow ? '#ffffff' : '#8ec5ff'} />
                <stop offset="1" stopColor={snow ? '#b9c6e0' : '#4f86d9'} />
              </linearGradient>
            </defs>
            {bars.map((b, i) => b.y > 0 && (
              <rect key={i} x={sx(b.x - 0.25) + 0.6} y={sy(b.y)} width={bw} height={Math.max(1, bottom - sy(b.y))} rx="1" fill={`url(#${id}p)`} />
            ))}
            {linePts.length > 1 && (
              <polyline points={linePts.join(' ')} className={`chart__line ${snow ? 'chart__line--depth' : 'chart__line--chance'}`} />
            )}
            {snow && line && line.length > 0 && (() => {
              const peakPt = line.reduce((a, b) => (b.y > a.y ? b : a));
              return peakPt.y > 0 ? (
                <text x={Math.min(sx(peakPt.x), sx(22))} y={ly(peakPt.y) - 7} className="chart__mark">{Math.round(peakPt.y)} cm deep</text>
              ) : null;
            })()}
            {peak === 0 && (
              <text x={(sx(0) + sx(24)) / 2} y={(top + bottom) / 2 + 4} className="chart__empty">
                No {snow ? 'snow' : 'rain'} expected · {unit}
              </text>
            )}
          </>
        );
      }}
    </Frame>
  );
}

/* ---------------- Wind ---------------- */
export function WindChart({ speed, gusts, dirs, nowX, unit }: { speed: Pt[]; gusts: Pt[]; dirs: Pt[]; nowX?: number | null; unit: string }) {
  if (!speed.length) return null;
  const max = Math.max(5, ...gusts.map((g) => g.y), ...speed.map((s) => s.y)) * 1.1;
  return (
    <Frame height={190} min={0} max={max} fmt={(v) => `${Math.round(v)}`} nowX={nowX} tickCount={4}>
      {(sx, sy, { id }) => {
        const line = path(speed, sx, sy);
        const area = `${line}L${sx(speed[speed.length - 1].x)},${sy(0)}L${sx(speed[0].x)},${sy(0)}Z`;
        return (
          <>
            <defs>
              <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#a9e4d6" stopOpacity=".42" />
                <stop offset="1" stopColor="#a9e4d6" stopOpacity=".02" />
              </linearGradient>
            </defs>
            <path d={area} fill={`url(#${id}w)`} />
            <path d={path(gusts, sx, sy)} className="chart__line chart__line--gust" />
            <path d={line} className="chart__line chart__line--wind" />
            {dirs.map((d) => (
              <g key={d.x} transform={`translate(${sx(d.x)} ${PAD.t + 2}) rotate(${d.y + 180})`}>
                <path d="M0,-5 L3.5,4 L0,2 L-3.5,4 Z" className="chart__arrow" />
              </g>
            ))}
            <text x={sx(24) + 6} y={sy(0) + 14} className="chart__ylab">{unit}</text>
          </>
        );
      }}
    </Frame>
  );
}
