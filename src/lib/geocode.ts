import type { Place } from './types';

const GEOCODING = 'https://geocoding-api.open-meteo.com/v1/search';
const REVERSE = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = Record<string, any>;

function toPlace(r: Raw): Place | null {
  if (typeof r.latitude !== 'number' || typeof r.longitude !== 'number') return null;
  return {
    id: `${r.latitude.toFixed(3)},${r.longitude.toFixed(3)}`,
    name: String(r.name ?? 'Unknown'),
    admin1: typeof r.admin1 === 'string' ? r.admin1 : undefined,
    country: typeof r.country === 'string' ? r.country : undefined,
    countryCode:
      typeof r.country_code === 'string'
        ? r.country_code
        : typeof r.countryCode === 'string'
          ? r.countryCode
          : undefined,
    latitude: r.latitude,
    longitude: r.longitude,
    timezone: typeof r.timezone === 'string' ? r.timezone : undefined,
  };
}

export async function searchPlaces(query: string): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = new URL(GEOCODING);
  url.searchParams.set('name', q);
  url.searchParams.set('count', '8');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const res = await fetch(url.toString(), {
    next: { revalidate: 86400 },
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error('City search is unavailable right now');
  const data = (await res.json()) as Raw;
  const results: Raw[] = Array.isArray(data.results) ? data.results : [];
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const r of results) {
    const place = toPlace(r);
    if (!place) continue;
    const key = `${place.name}|${place.admin1 ?? ''}|${place.countryCode ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    places.push(place);
  }
  return places;
}

export async function reverseGeocode(lat: number, lon: number): Promise<Place> {
  const fallback: Place = {
    id: `${lat.toFixed(3)},${lon.toFixed(3)}`,
    name: 'My location',
    latitude: lat,
    longitude: lon,
  };
  try {
    const url = `${REVERSE}?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
    const res = await fetch(url, {
      next: { revalidate: 86400 },
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return fallback;
    const d = (await res.json()) as Raw;
    const name =
      (typeof d.city === 'string' && d.city) ||
      (typeof d.locality === 'string' && d.locality) ||
      (typeof d.principalSubdivision === 'string' && d.principalSubdivision) ||
      'My location';
    return {
      id: fallback.id,
      name,
      admin1: typeof d.principalSubdivision === 'string' ? d.principalSubdivision : undefined,
      country: typeof d.countryName === 'string' ? d.countryName : undefined,
      countryCode: typeof d.countryCode === 'string' ? d.countryCode : undefined,
      latitude: lat,
      longitude: lon,
    };
  } catch {
    return fallback;
  }
}
