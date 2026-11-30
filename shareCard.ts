import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WeatherIcon } from './WeatherIcon';
import { DAY, NIGHT } from './Sky';
import { codeIcon, codeInfo } from './weatherCodes';
import { hourLabel, temp } from './format';
import { currentHourIndex } from './ForecastSections';
import { nowcast } from './insights';
import type { Forecast, Place, Settings } from './types';
import serifLight from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-300-normal.woff2?url';

const W = 1080, H = 1440;

function iconImage(kind: ReturnType<typeof codeIcon>, size: number): Promise<HTMLImageElement> {
  const svg = renderToStaticMarkup(createElement(WeatherIcon, { kind, size }))
    .replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/**
 * Canvas can't switch on the serif's full-height (lining) numbers, so the big temperature is
 * drawn as an SVG image with the font embedded and 'lnum' enabled — matching the app's look.
 */
async function bigNumber(text: string, size: number, colour: string): Promise<{ img: HTMLImageElement; width: number }> {
  const buf = await (await fetch(serifLight)).arrayBuffer();
  let bin = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const font = `data:font/woff2;base64,${btoa(bin)}`;
  const w = Math.round(size * 0.62 * text.length + size * 0.2), h = Math.round(size * 1.05);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><style>@font-face{font-family:V;src:url(${font}) format('woff2');font-weight:300}text{font-family:V;font-weight:300;font-size:${size}px;font-feature-settings:'lnum' 1;font-variant-numeric:lining-nums;fill:${colour}}</style><text x="${w / 2}" y="${Math.round(size * 0.86)}" text-anchor="middle">${text}</text></svg>`;
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  // measure the real glyph width for placing the degree ring
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const cx = c.getContext('2d')!; cx.drawImage(img, 0, 0);
  const data = cx.getImageData(0, 0, w, h).data;
  let minX = w, maxX = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 40) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
  return { img, width: maxX > minX ? maxX - minX : size * 0.5 * text.length };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws a 1080×1440 share image of the current weather in Vale's style. */
export async function makeShareCard(f: Forecast, place: Place, s: Settings): Promise<Blob> {
  await Promise.all([
    document.fonts.load('300 100px "Cormorant Garamond"'),
    document.fonts.load('500 100px "Cormorant Garamond"'),
    document.fonts.load('400 40px "Inter"'),
    document.fonts.load('500 40px "Inter"')
  ]).catch(() => {});

  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  const info = codeInfo(f.current.weather_code);
  const isDay = f.current.is_day === 1;
  const pal = isDay ? DAY[info.sky] : NIGHT;
  const SERIF = '"Cormorant Garamond", Georgia, serif';
  const SANS = 'Inter, -apple-system, sans-serif';

  // sky
  const g = ctx.createLinearGradient(0, 0, 0, H);
  [0, 0.35, 0.62, 1].forEach((o, i) => g.addColorStop(o, pal[i]));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(780, 330, 0, 780, 330, 620);
  glow.addColorStop(0, isDay ? 'rgba(255,233,176,0.75)' : 'rgba(223,229,255,0.22)');
  glow.addColorStop(1, 'rgba(255,200,140,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  // soft hills
  ctx.fillStyle = 'rgba(30,34,52,0.55)';
  ctx.beginPath(); ctx.moveTo(0, 1180); ctx.bezierCurveTo(250, 1080, 420, 1140, 600, 1100); ctx.bezierCurveTo(800, 1060, 950, 1110, W, 1090); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
  const shade = ctx.createLinearGradient(0, H * 0.55, 0, H);
  shade.addColorStop(0, 'rgba(12,15,28,0)'); shade.addColorStop(1, 'rgba(12,15,28,0.6)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6f1ea';
  // place
  ctx.font = `500 84px ${SERIF}`;
  ctx.fillText(place.name, W / 2, 170);
  if (place.region) {
    ctx.font = `500 26px ${SANS}`;
    ctx.fillStyle = 'rgba(246,241,234,0.75)';
    ctx.letterSpacing = '9px';
    ctx.fillText(place.region.toUpperCase(), W / 2 + 4, 222);
    ctx.letterSpacing = '0px';
  }

  // big icon
  const big = await iconImage(codeIcon(f.current.weather_code, isDay), 330);
  ctx.drawImage(big, W / 2 - 165, 250, 330, 330);

  // temperature (full-height numerals) + degree ring
  const t = String(temp(f.current.temperature_2m, s));
  try {
    const num = await bigNumber(t, 300, '#fff6ec');
    ctx.drawImage(num.img, W / 2 - 14 - num.img.width / 2, 600);
    ctx.lineWidth = 6; ctx.strokeStyle = '#fff6ec';
    ctx.beginPath(); ctx.arc(W / 2 - 14 + num.width / 2 + 40, 672, 21, 0, Math.PI * 2); ctx.stroke();
  } catch {
    ctx.fillStyle = '#fff6ec'; ctx.font = `300 300px ${SERIF}`; ctx.fillText(`${t}°`, W / 2, 880);
  }

  ctx.font = `400 76px ${SERIF}`;
  ctx.fillText(info.label, W / 2, 985);
  const di = 0;
  ctx.font = `400 34px ${SANS}`;
  ctx.fillStyle = 'rgba(246,241,234,0.8)';
  ctx.fillText(`Feels like ${temp(f.current.apparent_temperature, s)}° · H ${temp(f.daily.temperature_2m_max[di], s)}°  L ${temp(f.daily.temperature_2m_min[di], s)}°`, W / 2, 1045);
  const line = nowcast(f);
  if (line) { ctx.fillStyle = '#cfe3ff'; ctx.fillText(line, W / 2, 1098); }

  // next hours strip
  const x0 = 70, y0 = 1150, w = W - 140, h = 210;
  roundRect(ctx, x0, y0, w, h, 44);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; ctx.stroke();
  const start = currentHourIndex(f);
  const cols = 5;
  for (let k = 0; k < cols; k++) {
    const i = start + k;
    if (i >= f.hourly.time.length) break;
    const cx = x0 + (w / cols) * (k + 0.5);
    ctx.fillStyle = '#f6f1ea';
    ctx.font = `500 30px ${SANS}`;
    ctx.fillText(k === 0 ? 'Now' : hourLabel(f.hourly.time[i]), cx, y0 + 52);
    const ic = await iconImage(codeIcon(k === 0 ? f.current.weather_code : f.hourly.weather_code[i], (k === 0 ? f.current.is_day : f.hourly.is_day[i]) === 1), 74);
    ctx.drawImage(ic, cx - 37, y0 + 66, 74, 74);
    ctx.font = `400 38px ${SANS}`;
    ctx.fillText(`${temp(k === 0 ? f.current.temperature_2m : f.hourly.temperature_2m[i], s)}°`, cx, y0 + 182);
  }

  ctx.font = `500 24px ${SANS}`;
  ctx.fillStyle = 'rgba(246,241,234,0.55)';
  ctx.fillText('Vale  ·  Weather data by Open-Meteo.com', W / 2, H - 34);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not draw card'))), 'image/png'));
}

/** Opens the iOS share sheet with the card (or downloads it where sharing files isn't supported). */
export async function shareCard(f: Forecast, place: Place, s: Settings) {
  const blob = await makeShareCard(f, place, s);
  const file = new File([blob], `${place.name.toLowerCase().replace(/\W+/g, '-')}-weather.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: `Weather in ${place.name}` });
    return 'shared';
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
