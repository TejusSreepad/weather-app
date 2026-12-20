export type Unit = 'c' | 'f';

export type Place = {
  id: string;
  name: string;
  admin1?: string;
  country?: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
};

export type HourPoint = {
  /** Local ISO time without offset, e.g. "2026-12-20T06:00" */
  iso: string;
  date: string;
  hour: number;
  temp: number;
  feels: number;
  precipProb: number;
  precip: number;
  code: number;
  wind: number;
  gust: number;
  uv: number;
  humidity: number;
  isDay: boolean;
};

export type SegmentKey = 'morning' | 'midday' | 'evening';

export type Segment = {
  key: SegmentKey;
  label: string;
  hours: HourPoint[];
  temp: number;
  feelsMin: number;
  feelsMax: number;
  precipProb: number;
  gust: number;
  uv: number;
  code: number;
  isDay: boolean;
};

export type Current = {
  temp: number;
  feels: number;
  code: number;
  wind: number;
  gust: number;
  precip: number;
  humidity: number;
  isDay: boolean;
};

export type Forecast = {
  timezone: string;
  nowIso: string;
  nowHour: number;
  today: string;
  tomorrow: string;
  current: Current;
  segments: Segment[];
  /** All hours returned by the provider (today + tomorrow). */
  hours: HourPoint[];
  todayHours: HourPoint[];
  tomorrowHours: HourPoint[];
  sunrise: string;
  sunset: string;
  todayMax: number;
  todayMin: number;
};
