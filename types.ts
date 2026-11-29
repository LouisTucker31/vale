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
}
