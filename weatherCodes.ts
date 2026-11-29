export type IconKind =
  | 'clear-day' | 'clear-night'
  | 'partly-day' | 'partly-night'
  | 'cloudy' | 'fog' | 'drizzle' | 'rain'
  | 'showers-day' | 'showers-night'
  | 'snow' | 'sleet' | 'storm';

export type SkyKind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';

interface CodeInfo {
  label: string;
  sky: SkyKind;
  icon: (day: boolean) => IconKind;
}

const s = (k: IconKind) => () => k;
const dn = (d: IconKind, n: IconKind) => (day: boolean) => (day ? d : n);

const CODES: Record<number, CodeInfo> = {
  0: { label: 'Clear', sky: 'clear', icon: dn('clear-day', 'clear-night') },
  1: { label: 'Mainly Clear', sky: 'clear', icon: dn('partly-day', 'partly-night') },
  2: { label: 'Partly Cloudy', sky: 'partly', icon: dn('partly-day', 'partly-night') },
  3: { label: 'Overcast', sky: 'cloudy', icon: s('cloudy') },
  45: { label: 'Fog', sky: 'fog', icon: s('fog') },
  48: { label: 'Freezing Fog', sky: 'fog', icon: s('fog') },
  51: { label: 'Light Drizzle', sky: 'rain', icon: s('drizzle') },
  53: { label: 'Drizzle', sky: 'rain', icon: s('drizzle') },
  55: { label: 'Heavy Drizzle', sky: 'rain', icon: s('drizzle') },
  56: { label: 'Freezing Drizzle', sky: 'rain', icon: s('sleet') },
  57: { label: 'Freezing Drizzle', sky: 'rain', icon: s('sleet') },
  61: { label: 'Light Rain', sky: 'rain', icon: s('rain') },
  63: { label: 'Rain', sky: 'rain', icon: s('rain') },
  65: { label: 'Heavy Rain', sky: 'rain', icon: s('rain') },
  66: { label: 'Freezing Rain', sky: 'rain', icon: s('sleet') },
  67: { label: 'Freezing Rain', sky: 'rain', icon: s('sleet') },
  71: { label: 'Light Snow', sky: 'snow', icon: s('snow') },
  73: { label: 'Snow', sky: 'snow', icon: s('snow') },
  75: { label: 'Heavy Snow', sky: 'snow', icon: s('snow') },
  77: { label: 'Snow Grains', sky: 'snow', icon: s('snow') },
  80: { label: 'Light Showers', sky: 'rain', icon: dn('showers-day', 'showers-night') },
  81: { label: 'Showers', sky: 'rain', icon: dn('showers-day', 'showers-night') },
  82: { label: 'Heavy Showers', sky: 'storm', icon: s('rain') },
  85: { label: 'Snow Showers', sky: 'snow', icon: s('snow') },
  86: { label: 'Heavy Snow Showers', sky: 'snow', icon: s('snow') },
  95: { label: 'Thunderstorm', sky: 'storm', icon: s('storm') },
  96: { label: 'Thunderstorm & Hail', sky: 'storm', icon: s('storm') },
  99: { label: 'Thunderstorm & Hail', sky: 'storm', icon: s('storm') }
};

const UNKNOWN: CodeInfo = { label: '—', sky: 'cloudy', icon: s('cloudy') };

export const codeInfo = (code: number) => CODES[code] ?? UNKNOWN;
export const codeLabel = (code: number) => codeInfo(code).label;
export const codeIcon = (code: number, isDay: boolean) => codeInfo(code).icon(isDay);
export const codeSky = (code: number) => codeInfo(code).sky;
