export interface Place {
  id: string;
  name: string;
  region: string; // country (shown in caps under the name)
  lat: number;
  lon: number;
  isDevice?: boolean; // came from GPS
}

export interface Forecast {
  timezone: string;
  source?: 'ukmo'; // Met Office model was used
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    is_day: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    wind_gusts_10m: number;
    precipitation: number;
    pressure_msl: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    precipitation_probability: number[];
    is_day: number[];
    // detail fields (optional: forecasts cached by older versions won't have them)
    apparent_temperature?: number[];
    precipitation?: number[];
    snowfall?: number[];      // cm
    snow_depth?: number[];    // m
    wind_speed_10m?: number[];
    wind_gusts_10m?: number[];
    wind_direction_10m?: number[];
    visibility?: number[];    // m
    relative_humidity_2m?: number[];
    pressure_msl?: number[];
    cape?: number[];          // J/kg: storm energy
  };
  minutely_15?: {
    time: string[];
    precipitation: number[]; // mm per 15 min
    snowfall: number[];      // cm per 15 min
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    sunrise: string[];
    sunset: string[];
    uv_index_max: number[];
    precipitation_sum?: number[];
    snowfall_sum?: number[];
    sunshine_duration?: number[]; // s
    daylight_duration?: number[]; // s
    wind_speed_10m_max?: number[];
    wind_gusts_10m_max?: number[];
    wind_direction_10m_dominant?: number[];
  };
}

export interface CachedForecast {
  data: Forecast;
  fetchedAt: number;
}

export type TempUnit = 'c' | 'f';
export type WindUnit = 'mph' | 'kmh';

export interface Settings {
  temp: TempUnit;
  wind: WindUnit;
  autoNearest?: boolean; // open the nearest saved place on launch
}
