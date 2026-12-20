import type { HourPoint, Unit } from './types';
import { hourLabel12, round, temp, tempRange } from './format';

export type WearItem = { emoji: string; label: string; priority: number };

export type WearLevel = 'freezing' | 'cold' | 'chilly' | 'cool' | 'mild' | 'warm' | 'hot';

export type WearAdvice = {
  level: WearLevel;
  headline: string;
  sub: string;
  items: WearItem[];
  notes: string[];
  why: string;
  forTomorrow: boolean;
};

export type WearInput = {
  feelsMin: number;
  /** Median feels-like across the hours you'll actually be outside — what we dress for. */
  feelsTypical: number;
  feelsMax: number;
  precipProb: number;
  precipMm: number;
  gust: number;
  uv: number;
  humidity: number;
  /** First hour (today, local) where rain becomes likely, if any. */
  rainFromHour: number | null;
  cycling: boolean;
  unit: Unit;
  /** True when the advice is for tomorrow (late-evening viewing). */
  forTomorrow: boolean;
};

function levelFor(feels: number): WearLevel {
  if (feels >= 30) return 'hot';
  if (feels >= 24) return 'warm';
  if (feels >= 18) return 'mild';
  if (feels >= 12) return 'cool';
  if (feels >= 6) return 'chilly';
  if (feels >= 0) return 'cold';
  return 'freezing';
}

function joinAnd(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** Convert a temperature *difference* (not an absolute) to the display unit. */
function delta(celsiusDelta: number, unit: Unit): number {
  return Math.round(unit === 'f' ? (celsiusDelta * 9) / 5 : celsiusDelta);
}

/** First hour at or after `fromHour` where rain becomes likely (>= 50%). */
export function firstWetHour(hours: HourPoint[], fromHour: number): number | null {
  for (const h of hours) {
    if (h.hour >= fromHour && h.precipProb >= 50) return h.hour;
  }
  return null;
}

export function buildWearAdvice(input: WearInput): WearAdvice {
  const {
    feelsMin,
    feelsTypical,
    feelsMax,
    precipProb,
    precipMm,
    gust,
    uv,
    humidity,
    rainFromHour,
    cycling,
    unit,
    forTomorrow,
  } = input;

  const level = levelFor(feelsTypical);

  // Rain that only arrives late in the day is something to pack, not wear all morning.
  const rainStartsLate = rainFromHour != null && rainFromHour > 12;
  const heavyRain = (precipProb >= 65 && !rainStartsLate) || precipMm >= 3;
  const someRain = precipProb >= 40 || precipMm >= 1;
  const maybeRain = precipProb >= 20;
  // In heavy rain the shell *is* the outer layer, so don't also recommend a jacket.
  const shellReplacesOuter =
    heavyRain && (level === 'chilly' || level === 'cool' || level === 'mild' || level === 'warm');

  const items: WearItem[] = [];
  const push = (emoji: string, label: string, priority: number) => {
    if (!items.some((i) => i.label === label)) items.push({ emoji, label, priority });
  };

  // --- Base outfit, driven by the typical feels-like temperature ---
  let baseShort: string;
  switch (level) {
    case 'freezing':
      baseShort = 'Heavy coat, thermals and gloves';
      push('🧥', 'Heavy insulated coat', 1);
      push('🧣', 'Scarf + beanie', 4);
      push('🧤', 'Warm gloves', 3);
      push('👖', 'Thermal base layer + warm trousers', 6);
      push('🥾', 'Warm socks and boots', 7);
      break;
    case 'cold':
      baseShort = 'Warm jacket and gloves';
      push('🧥', 'Insulated jacket', 1);
      push('🧶', 'Warm mid-layer', 5);
      push('🧤', 'Gloves', 3);
      push('👖', 'Long trousers', 6);
      break;
    case 'chilly':
      if (shellReplacesOuter) {
        baseShort = 'A warm mid-layer under a waterproof shell';
        push('🧶', 'Warm mid-layer', 1);
        push('👖', 'Long trousers', 6);
        push('🧤', 'Light gloves (optional)', 8);
      } else {
        baseShort = 'A warm jacket over layers';
        push('🧥', 'Warm jacket or fleece', 1);
        push('👕', 'Long-sleeve top', 5);
        push('👖', 'Long trousers', 6);
        push('🧤', 'Light gloves (optional)', 8);
      }
      break;
    case 'cool':
      if (shellReplacesOuter) {
        baseShort = 'A warm layer under a waterproof shell';
        push('👕', 'Long-sleeve top', 1);
        push('👖', 'Jeans or long trousers', 6);
      } else {
        baseShort = 'A jacket over a long-sleeve top';
        push('🧥', 'Jacket or thick overshirt', 1);
        push('👕', 'Long-sleeve top', 5);
        push('👖', 'Jeans or long trousers', 6);
      }
      break;
    case 'mild':
      if (shellReplacesOuter) {
        baseShort = 'A T-shirt under a waterproof shell';
        push('👕', 'T-shirt or light shirt', 1);
        push('👖', 'Light trousers', 6);
      } else {
        baseShort = 'A T-shirt or light shirt';
        push('👕', 'T-shirt or light shirt', 1);
        push('👖', 'Light trousers', 6);
        push('🧥', 'Light layer for the evening', 8);
      }
      break;
    case 'warm':
      baseShort = shellReplacesOuter ? 'Light clothes under a waterproof shell' : 'Breathable, light clothes';
      push('👕', 'Breathable T-shirt', 1);
      push('🩳', 'Shorts or light trousers', 6);
      break;
    case 'hot':
    default:
      baseShort = 'Loose, light-coloured clothes';
      push('👕', 'Loose, light-coloured top', 1);
      push('🩳', 'Shorts or a light skirt', 6);
      push('💧', 'Water bottle', 6);
      break;
  }

  // --- Rain ---
  let rainShort: string | null = null;
  if (heavyRain) {
    if (!shellReplacesOuter) rainShort = 'waterproofs';
    push('🧥', 'Waterproof jacket', 2);
    if (cycling) {
      push('👖', 'Waterproof over-trousers', 4);
      push('🥾', 'Waterproof shoes', 7);
    } else {
      push('☂️', 'Umbrella', 3);
      push('🥾', 'Waterproof shoes', 7);
    }
  } else if (someRain) {
    rainShort = 'a packable rain shell';
    push('🎒', 'Packable rain shell', 2);
    if (!cycling && precipProb >= 55) push('☂️', 'Umbrella', 4);
  } else if (maybeRain && cycling) {
    rainShort = 'a just-in-case shell';
    push('🎒', 'Packable rain shell', 4);
  }

  // --- Wind (a waterproof shell is already windproof) ---
  let windShort: string | null = null;
  if (gust >= 45 && !heavyRain) {
    windShort = 'a windproof layer';
    push('💨', 'Windproof outer layer', 4);
  } else if (gust >= 30 && !heavyRain) {
    push('💨', 'Windproof jacket', 5);
  }

  // --- Sun ---
  let sunShort: string | null = null;
  if (uv >= 6) {
    sunShort = uv >= 8 ? 'sun protection' : null;
    push('🧴', 'Sunscreen SPF 30+', 2);
    push('🕶️', 'Sunglasses', 5);
    if (uv >= 8) push('🧢', 'Hat', 4);
  } else if (uv >= 3) {
    push('🕶️', 'Sunglasses', 5);
  }

  // --- Assemble ---
  const extras: string[] = [];
  if (rainShort) extras.push(rainShort);
  if (sunShort) extras.push(sunShort);
  if (windShort) extras.push(windShort);
  const headline = extras.length ? `${baseShort}, plus ${joinAnd(extras)}` : baseShort;

  items.sort((a, b) => a.priority - b.priority);

  const subParts = [`Feels like ${tempRange(feelsMin, feelsMax, unit)}`];
  if (precipProb >= 20) {
    subParts.push(`${precipProb}% rain${rainFromHour != null ? ` from ${hourLabel12(rainFromHour)}` : ''}`);
  }
  if (gust >= 30) subParts.push(`gusts ${round(gust)} km/h`);
  if (uv >= 6) subParts.push(`UV ${round(uv)}`);

  const notes: string[] = [];
  const swing = feelsMax - feelsMin;
  if (swing >= 8) {
    notes.push(
      `A ${delta(swing, unit)}° swing (${tempRange(feelsMin, feelsMax, unit)}) — layers you can shed beat one heavy coat.`,
    );
  }
  if (cycling) {
    notes.push(`You'll warm up about ${delta(4, unit)}° on the bike — start a touch cooler than feels right.`);
  }
  if (humidity >= 78 && feelsMax >= 26) {
    notes.push('Humid — loose, breathable fabrics; the train will feel hotter than the forecast.');
  }
  if (rainFromHour != null && rainFromHour >= 15 && precipProb >= 50) {
    notes.push(`Rain holds off until about ${hourLabel12(rainFromHour)} — pack the shell rather than wearing it all day.`);
  }
  if (uv >= 8) {
    notes.push(`UV hits ${round(uv)} around midday — sunscreen and shade if you're out at lunch.`);
  }

  const first = `Feels like ${temp(feelsMin, unit)} to ${temp(feelsMax, unit)} across the day.`;
  const rain =
    precipProb < 20
      ? 'No rain expected.'
      : rainFromHour != null
        ? `Rain is likely from about ${hourLabel12(rainFromHour)} (${precipProb}%).`
        : `${precipProb}% chance of rain during the day.`;
  const wind =
    gust >= 45
      ? ` Gusts to ${round(gust)} km/h, so a windproof layer earns its place.`
      : gust >= 30
        ? ` It'll be breezy, with gusts to ${round(gust)} km/h.`
        : '';

  return {
    level,
    headline,
    sub: subParts.join(' · '),
    items: items.slice(0, 6),
    notes: notes.slice(0, 3),
    why: `${first} ${rain}${wind}`,
    forTomorrow,
  };
}
