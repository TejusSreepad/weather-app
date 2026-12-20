import type { Unit } from './types';

export function toUnit(celsius: number, unit: Unit): number {
  return unit === 'f' ? (celsius * 9) / 5 + 32 : celsius;
}

export function temp(celsius: number, unit: Unit): string {
  return `${Math.round(toUnit(celsius, unit))}°`;
}

export function tempRange(min: number, max: number, unit: Unit): string {
  const a = Math.round(toUnit(min, unit));
  const b = Math.round(toUnit(max, unit));
  return a === b ? `${a}°` : `${a}–${b}°`;
}

export function round(n: number): number {
  return Math.round(n);
}

/** 17 -> "5 pm", 0 -> "12 am", 12 -> "12 pm" */
export function hourLabel12(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h < 12 ? 'am' : 'pm';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve} ${suffix}`;
}

/** 7 -> "7:00", 7.5 -> "7:30" */
export function clockLabel(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  return `${h}:${m < 10 ? '0' : ''}${m}`;
}

export function conditionLabel(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code === 1) return 'Mostly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 55) return 'Drizzle';
  if (code === 56 || code === 57) return 'Freezing drizzle';
  if (code === 61) return 'Light rain';
  if (code === 63) return 'Rain';
  if (code === 65) return 'Heavy rain';
  if (code === 66 || code === 67) return 'Freezing rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code === 80) return 'Light showers';
  if (code === 81 || code === 82) return 'Rain showers';
  if (code === 85 || code === 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Cloudy';
}

export type IconKey =
  | 'sun'
  | 'moon'
  | 'cloud-sun'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'storm';

export function iconFor(code: number, isDay = true): IconKey {
  if (code === 0) return isDay ? 'sun' : 'moon';
  if (code === 1) return isDay ? 'sun' : 'moon';
  if (code === 2) return isDay ? 'cloud-sun' : 'cloud';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if (code >= 71 && code <= 77) return 'snow';
  if (code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'cloud';
}

export function capitalize(s: string): string {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
}

/** Background gradient stop classes chosen from the day's weather. */
export function backdropFor(code: number, isDay: boolean): string {
  if (code >= 95) return 'from-slate-300 via-indigo-100 to-slate-50';
  if (code >= 51 && code <= 67) return 'from-sky-200 via-slate-100 to-white';
  if (code >= 80) return 'from-sky-200 via-slate-100 to-white';
  if (code >= 71 && code <= 86) return 'from-slate-200 via-sky-50 to-white';
  if (code === 45 || code === 48) return 'from-slate-200 via-slate-100 to-white';
  if (code >= 2 && code <= 3) return 'from-slate-200 via-sky-50 to-white';
  if (!isDay) return 'from-indigo-200 via-sky-100 to-white';
  return 'from-sky-200 via-sky-50 to-white';
}
