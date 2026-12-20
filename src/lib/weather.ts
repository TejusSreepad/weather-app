import type { Current, Forecast, HourPoint, Segment, SegmentKey } from './types';

const API = 'https://api.open-meteo.com/v1/forecast';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = Record<string, any>;

const SEGMENT_SPECS: { key: SegmentKey; label: string; from: number; to: number }[] = [
  { key: 'morning', label: 'Morning', from: 6, to: 11 },
  { key: 'midday', label: 'Midday', from: 11, to: 16 },
  { key: 'evening', label: 'Evening', from: 16, to: 21 },
];

function num(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Add days to a YYYY-MM-DD string without timezone surprises. */
export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function mapHours(raw: Raw): HourPoint[] {
  const h: Raw = raw.hourly ?? {};
  const times: string[] = Array.isArray(h.time) ? h.time : [];
  return times.map((iso, i) => {
    const temp = num(h.temperature_2m?.[i]);
    return {
      iso,
      date: iso.slice(0, 10),
      hour: Number(iso.slice(11, 13)),
      temp,
      feels: num(h.apparent_temperature?.[i], temp),
      precipProb: Math.round(num(h.precipitation_probability?.[i])),
      precip: num(h.precipitation?.[i]),
      code: Math.round(num(h.weather_code?.[i])),
      wind: num(h.wind_speed_10m?.[i]),
      gust: num(h.wind_gusts_10m?.[i], num(h.wind_speed_10m?.[i])),
      uv: num(h.uv_index?.[i]),
      humidity: Math.round(num(h.relative_humidity_2m?.[i])),
      isDay: num(h.is_day?.[i], 1) === 1,
    };
  });
}

function pickCode(list: HourPoint[]): number {
  if (list.length === 0) return 0;
  const middle = list[Math.floor(list.length / 2)];
  const wettest = list.reduce((a, b) => (b.precipProb > a.precipProb ? b : a), list[0]);
  // If rain is a real signal (>= 40%), represent the segment with the wet hour's icon.
  return wettest.precipProb >= 40 ? wettest.code : middle.code;
}

function buildSegment(all: HourPoint[], date: string, spec: (typeof SEGMENT_SPECS)[number]): Segment {
  const list = all.filter((h) => h.date === date && h.hour >= spec.from && h.hour < spec.to);
  const middle = list[Math.floor(list.length / 2)] ?? all[0];
  const feels = list.map((h) => h.feels);
  const maxBy = (fn: (h: HourPoint) => number) => (list.length ? Math.max(...list.map(fn)) : 0);
  return {
    key: spec.key,
    label: spec.label,
    hours: list,
    temp: middle ? middle.temp : 0,
    feelsMin: feels.length ? Math.min(...feels) : 0,
    feelsMax: feels.length ? Math.max(...feels) : 0,
    precipProb: maxBy((h) => h.precipProb),
    gust: maxBy((h) => h.gust),
    uv: maxBy((h) => h.uv),
    code: pickCode(list),
    isDay: middle ? middle.isDay : true,
  };
}

export function mapForecast(raw: Raw): Forecast {
  const hours = mapHours(raw);
  const nowIso: string = typeof raw.current?.time === 'string' ? raw.current.time : (hours[0]?.iso ?? '');
  const today = nowIso.slice(0, 10);
  const tomorrow = addDays(today, 1);
  const todayHours = hours.filter((h) => h.date === today);
  const tomorrowHours = hours.filter((h) => h.date === tomorrow);

  const c = raw.current ?? {};
  const nowTemp = num(c.temperature_2m, todayHours[0]?.temp ?? 0);
  const current: Current = {
    temp: nowTemp,
    feels: num(c.apparent_temperature, nowTemp),
    code: Math.round(num(c.weather_code)),
    wind: num(c.wind_speed_10m),
    gust: num(c.wind_gusts_10m, num(c.wind_speed_10m)),
    precip: num(c.precipitation),
    humidity: Math.round(num(c.relative_humidity_2m)),
    isDay: num(c.is_day, 1) === 1,
  };

  const d = raw.daily ?? {};
  const dailyMax = Array.isArray(d.temperature_2m_max) ? num(d.temperature_2m_max[0]) : 0;
  const dailyMin = Array.isArray(d.temperature_2m_min) ? num(d.temperature_2m_min[0]) : 0;

  return {
    timezone: typeof raw.timezone === 'string' ? raw.timezone : 'auto',
    nowIso,
    nowHour: Number(nowIso.slice(11, 13)) || 0,
    today,
    tomorrow,
    current,
    segments: SEGMENT_SPECS.map((spec) => buildSegment(hours, today, spec)),
    hours,
    todayHours,
    tomorrowHours,
    sunrise: typeof d.sunrise?.[0] === 'string' ? d.sunrise[0] : '',
    sunset: typeof d.sunset?.[0] === 'string' ? d.sunset[0] : '',
    todayMax: dailyMax || Math.max(...todayHours.map((h) => h.temp), 0),
    todayMin: dailyMin || Math.min(...todayHours.map((h) => h.temp), 0),
  };
}

export async function fetchForecast(lat: number, lon: number): Promise<Forecast> {
  const url = new URL(API);
  const p = url.searchParams;
  p.set('latitude', lat.toFixed(4));
  p.set('longitude', lon.toFixed(4));
  p.set('timezone', 'auto');
  p.set('forecast_days', '2');
  p.set('wind_speed_unit', 'kmh');
  p.set(
    'current',
    'temperature_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,wind_gusts_10m,precipitation,relative_humidity_2m',
  );
  p.set(
    'hourly',
    'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,uv_index,relative_humidity_2m,is_day',
  );
  p.set('daily', 'sunrise,sunset,temperature_2m_max,temperature_2m_min');

  const res = await fetch(url.toString(), {
    next: { revalidate: 600 },
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Weather service responded with ${res.status}`);
  }
  const raw = (await res.json()) as Raw;
  if (!raw || !raw.hourly || !Array.isArray(raw.hourly.time)) {
    throw new Error('Weather service returned an unexpected payload');
  }
  return mapForecast(raw);
}
