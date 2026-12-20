import type { Place, Unit } from './types';

const KEYS = {
  place: 'hmd.place.v1',
  recent: 'hmd.recent.v1',
  unit: 'hmd.unit.v1',
  feedback: 'hmd.feedback.v1',
} as const;

function read<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage may be unavailable (private mode) — fail quietly */
  }
}

export function loadPlace(): Place | null {
  const p = read<Place>(KEYS.place);
  if (!p || typeof p.name !== 'string' || typeof p.latitude !== 'number' || typeof p.longitude !== 'number') {
    return null;
  }
  return p;
}

export function savePlace(place: Place): void {
  write(KEYS.place, place);
}

export function loadRecent(): Place[] {
  const list = read<Place[]>(KEYS.recent);
  return Array.isArray(list) ? list.slice(0, 6) : [];
}

export function pushRecent(place: Place): Place[] {
  const existing = loadRecent().filter(
    (p) => !(p.name === place.name && Math.abs(p.latitude - place.latitude) < 0.05 && Math.abs(p.longitude - place.longitude) < 0.05),
  );
  const next = [place, ...existing].slice(0, 6);
  write(KEYS.recent, next);
  return next;
}

export function loadUnit(): Unit {
  return read<Unit>(KEYS.unit) === 'f' ? 'f' : 'c';
}

export function saveUnit(unit: Unit): void {
  write(KEYS.unit, unit);
}

export type FeedbackMap = Record<string, 'up' | 'down'>;

export function loadFeedback(): FeedbackMap {
  const map = read<FeedbackMap>(KEYS.feedback);
  return map && typeof map === 'object' ? map : {};
}

export function saveFeedback(map: FeedbackMap): void {
  write(KEYS.feedback, map);
}
