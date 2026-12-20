import type { HourPoint, Unit } from './types';
import { capitalize, clockLabel, hourLabel12, round, temp, tempRange } from './format';

export type Verdict = 'bike' | 'maybe' | 'transit';

export type IssueKind = 'storm' | 'rain' | 'wind' | 'cold' | 'heat' | 'ice' | 'snow' | 'fog' | 'uv';

export type Issue = { kind: IssueKind; weight: number; text: string };

export type CommuteWindow = {
  key: 'morning' | 'evening' | 'now' | 'tomorrow';
  label: string;
  verdict: Verdict;
  score: number;
  bestLabel: string | null;
  /** Hour the best window starts, e.g. 16 for 16:00–17:00. Null when the verdict is transit. */
  bestStart: number | null;
  bestEnd: number | null;
  reason: string;
  issues: Issue[];
};

export type CommuteAdvice = {
  headline: string;
  sub: string;
  windows: CommuteWindow[];
  why: string;
  caution: string | null;
  tomorrow: { verdict: Verdict; text: string } | null;
};

const BIKE_THRESHOLD = 65;
const MAYBE_THRESHOLD = 42;

/**
 * Everything about an hour that makes cycling unpleasant or unsafe, weighted by severity.
 * A bike-comfort score is simply 100 minus the sum of these weights.
 */
export function issuesFor(h: HourPoint, unit: Unit): Issue[] {
  const out: Issue[] = [];

  if (h.code >= 95) out.push({ kind: 'storm', weight: 90, text: 'thunderstorms' });
  if (h.code === 66 || h.code === 67) out.push({ kind: 'ice', weight: 85, text: 'freezing rain' });
  if ((h.code >= 71 && h.code <= 77) || h.code === 85 || h.code === 86) {
    out.push({ kind: 'snow', weight: 70, text: 'snow' });
  }

  // Rain
  if (h.precipProb >= 70 || h.precip >= 4) {
    out.push({
      kind: 'rain',
      weight: 70 + Math.min(15, Math.max(0, h.precipProb - 70) / 2),
      text: `heavy rain likely (${h.precipProb}%)`,
    });
  } else if (h.precipProb >= 50 || h.precip >= 1.5) {
    out.push({ kind: 'rain', weight: 50, text: `rain likely (${h.precipProb}%)` });
  } else if (h.precipProb >= 30 || h.precip >= 0.4) {
    out.push({ kind: 'rain', weight: 25, text: `showers possible (${h.precipProb}%)` });
  }

  // Wind
  if (h.gust >= 55) out.push({ kind: 'wind', weight: 88, text: `dangerous gusts to ${round(h.gust)} km/h` });
  else if (h.gust >= 45) out.push({ kind: 'wind', weight: 70, text: `gusts to ${round(h.gust)} km/h` });
  else if (h.gust >= 35) out.push({ kind: 'wind', weight: 38, text: `breezy, gusts to ${round(h.gust)} km/h` });
  else if (h.gust >= 25) out.push({ kind: 'wind', weight: 14, text: `gusts to ${round(h.gust)} km/h` });

  // Cold
  if (h.feels <= -3) out.push({ kind: 'cold', weight: 80, text: `feels like ${temp(h.feels, unit)} — freezing` });
  else if (h.feels <= 1) out.push({ kind: 'cold', weight: 60, text: `feels like ${temp(h.feels, unit)} — risk of ice` });
  else if (h.feels <= 4) out.push({ kind: 'cold', weight: 25, text: `feels like ${temp(h.feels, unit)} — cold` });
  else if (h.feels <= 7) out.push({ kind: 'cold', weight: 10, text: `feels like ${temp(h.feels, unit)} — chilly` });

  // Heat
  if (h.feels >= 38) out.push({ kind: 'heat', weight: 78, text: `feels like ${temp(h.feels, unit)} — dangerously hot` });
  else if (h.feels >= 34) out.push({ kind: 'heat', weight: 52, text: `feels like ${temp(h.feels, unit)} — very hot` });
  else if (h.feels >= 31) out.push({ kind: 'heat', weight: 30, text: `feels like ${temp(h.feels, unit)} — hot` });
  else if (h.feels >= 28) out.push({ kind: 'heat', weight: 12, text: `feels like ${temp(h.feels, unit)} — warm` });

  if (h.uv >= 8) out.push({ kind: 'uv', weight: 8, text: `UV ${round(h.uv)}` });
  if (h.code === 45 || h.code === 48) out.push({ kind: 'fog', weight: 12, text: 'fog — low visibility' });

  return out;
}

export function scoreHour(h: HourPoint, unit: Unit): number {
  const penalty = issuesFor(h, unit).reduce((sum, i) => sum + i.weight, 0);
  return Math.max(0, Math.min(100, 100 - penalty));
}

function verdictFor(score: number): Verdict {
  if (score >= BIKE_THRESHOLD) return 'bike';
  if (score >= MAYBE_THRESHOLD) return 'maybe';
  return 'transit';
}

function strongest(list: Issue[], min: number): Issue[] {
  const sorted = [...list].sort((a, b) => b.weight - a.weight);
  const strong = sorted.filter((i) => i.weight >= min);
  return (strong.length ? strong : sorted).slice(0, 2);
}

function reasonFor(
  verdict: Verdict,
  best: HourPoint,
  bestIssues: Issue[],
  worstIssues: Issue[],
  unit: Unit,
): string {
  if (verdict === 'bike') {
    const dry = best.precipProb < 20 ? 'Dry' : `${best.precipProb}% chance of rain`;
    const wind = best.gust >= 25 ? `gusts to ${round(best.gust)} km/h` : 'light wind';
    return `${dry}, ${temp(best.feels, unit)} and ${wind} — an easy ride.`;
  }
  const blockers = verdict === 'maybe' ? bestIssues : worstIssues;
  const text = strongest(blockers, 25)
    .map((i) => i.text)
    .join(' and ');
  if (!text) return 'Conditions are borderline — take the metro if you want the safe option.';
  if (verdict === 'maybe') {
    return `${capitalize(text)} — doable if you're confident, but the metro is the safer call.`;
  }
  return `${capitalize(text)} — leave the bike at home.`;
}

function buildWindow(
  key: CommuteWindow['key'],
  label: string,
  list: HourPoint[],
  unit: Unit,
): CommuteWindow | null {
  if (list.length === 0) return null;

  const scored = list.map((h) => ({ h, s: scoreHour(h, unit) }));
  // Highest score wins; ties go to the hour closest to the typical commute time.
  const target = key === 'evening' ? 17 : key === 'morning' || key === 'tomorrow' ? 8 : list[0].hour;
  let bestIdx = 0;
  let bestVal = -1;
  let bestDist = Infinity;
  for (let i = 0; i < scored.length; i++) {
    const s = scored[i].s;
    const dist = Math.abs(scored[i].h.hour - target);
    if (s > bestVal || (s === bestVal && dist < bestDist)) {
      bestVal = s;
      bestDist = dist;
      bestIdx = i;
    }
  }
  const best = scored[bestIdx];
  const worst = scored.reduce((a, b) => (b.s < a.s ? b : a), scored[0]);
  const verdict = verdictFor(best.s);

  let bestLabel: string | null = null;
  let bestStart: number | null = null;
  let bestEnd: number | null = null;
  if (verdict !== 'transit') {
    // Extend the slot to the next hour if it's nearly as good (up to 2 hours).
    let endIdx = bestIdx;
    while (endIdx + 1 < scored.length && endIdx - bestIdx < 1 && scored[endIdx + 1].s >= best.s - 10) {
      endIdx++;
    }
    bestStart = best.h.hour;
    bestEnd = scored[endIdx].h.hour + 1;
    bestLabel = `${clockLabel(bestStart)}–${clockLabel(bestEnd)}`;
  }

  const bestIssues = issuesFor(best.h, unit).sort((a, b) => b.weight - a.weight);
  const worstIssues = issuesFor(worst.h, unit).sort((a, b) => b.weight - a.weight);

  return {
    key,
    label,
    verdict,
    score: best.s,
    bestLabel,
    bestStart,
    bestEnd,
    reason: reasonFor(verdict, best.h, bestIssues, worstIssues, unit),
    issues: verdict === 'maybe' ? bestIssues : verdict === 'bike' ? bestIssues : worstIssues,
  };
}

function headlineFor(windows: CommuteWindow[]): string {
  const morning = windows.find((w) => w.key === 'morning');
  const evening = windows.find((w) => w.key === 'evening');
  const now = windows.find((w) => w.key === 'now');
  const tomorrow = windows.find((w) => w.key === 'tomorrow');
  const first = morning ?? now;

  // Leaving work early can beat an evening shower — say so when that's the only way to ride home.
  const leaveEarly =
    evening && evening.verdict === 'bike' && evening.bestStart != null && evening.bestStart < 17
      ? evening.bestStart
      : null;

  if (first && evening) {
    const a = first.verdict;
    const b = evening.verdict;
    const aLabel = first.key === 'now' ? 'now' : 'in';
    if (a === 'bike' && b === 'bike') {
      return leaveEarly != null ? `Bike both ways — leave by ${hourLabel12(leaveEarly)}` : 'Bike both ways';
    }
    if (a === 'bike' && b === 'transit') return `Bike ${aLabel}, metro home`;
    if (a === 'bike' && b === 'maybe') return `Bike ${aLabel}, ride home with care`;
    if (a === 'transit' && b === 'bike') return `Metro ${aLabel}, bike home`;
    if (a === 'maybe' && b === 'bike') return 'Bike home if you can, metro in';
    if (a === 'transit' && b === 'transit') return 'Metro or bus today';
    if (a === 'maybe' && b === 'transit') return 'Metro is the safer call today';
    if (a === 'transit' && b === 'maybe') return 'Metro in, bike home if it clears';
    return 'Bike, but keep an eye on the sky';
  }
  if (first) {
    if (first.key === 'morning') {
      return first.verdict === 'bike' ? 'Bike to work' : first.verdict === 'maybe' ? 'Bike, with care' : 'Metro or bus today';
    }
    return first.verdict === 'bike' ? 'Good window to ride' : first.verdict === 'maybe' ? 'Rideable, with care' : 'Metro or bus right now';
  }
  if (evening) {
    if (evening.verdict === 'bike') {
      return leaveEarly != null ? `Bike home — leave by ${hourLabel12(leaveEarly)}` : 'Bike home';
    }
    return evening.verdict === 'maybe' ? 'Bike home, with care' : 'Metro home tonight';
  }
  if (tomorrow) {
    return tomorrow.verdict === 'bike'
      ? 'Bike tomorrow morning'
      : tomorrow.verdict === 'maybe'
        ? 'Maybe bike tomorrow morning'
        : 'Metro tomorrow morning';
  }
  return 'Metro or bus today';
}

function cautionFor(windows: CommuteWindow[]): string | null {
  const blocked = windows.filter((w) => w.verdict === 'transit');
  if (blocked.length === 0) return null;
  const kinds = new Set<IssueKind>();
  for (const w of blocked) {
    for (const i of w.issues) {
      if (i.weight >= 45) kinds.add(i.kind);
    }
  }
  if (kinds.has('storm') || kinds.has('snow') || kinds.has('ice')) {
    return 'Thunderstorms, snow or freezing rain are not biking weather — take the metro and stay safe.';
  }
  if (kinds.has('wind')) {
    return 'Gusts that strong make a bike unstable, and wet roads cut your braking. Metro is the sensible call.';
  }
  if (kinds.has('heat')) {
    return 'Heat like this is a real exhaustion risk on a ride — take the metro and carry water.';
  }
  if (kinds.has('cold')) {
    return 'Ice and freezing wind are a bad mix on two wheels — take the metro.';
  }
  if (kinds.has('rain')) {
    return 'Heavy rain means poor visibility and slick roads — the metro is the safer bet today.';
  }
  return null;
}

function tomorrowHint(tomorrowHours: HourPoint[], unit: Unit): { verdict: Verdict; text: string } | null {
  const list = tomorrowHours.filter((h) => h.hour >= 5 && h.hour <= 10);
  if (list.length === 0) return null;
  const best = list.reduce((a, b) => (scoreHour(b, unit) > scoreHour(a, unit) ? b : a), list[0]);
  const verdict = verdictFor(scoreHour(best, unit));
  const rainTxt =
    best.precipProb < 20 ? 'dry' : best.precipProb >= 50 ? `rain likely (${best.precipProb}%)` : `${best.precipProb}% rain`;
  const label = verdict === 'bike' ? 'Bike' : verdict === 'maybe' ? 'Maybe bike' : 'Metro';
  return { verdict, text: `Tomorrow morning: ${label} · ${temp(best.feels, unit)}, ${rainTxt}` };
}

export function buildCommuteAdvice(
  hours: HourPoint[],
  nowHour: number,
  today: string,
  tomorrow: string,
  unit: Unit,
): CommuteAdvice {
  const todayHours = hours.filter((h) => h.date === today);
  const tomorrowHours = hours.filter((h) => h.date === tomorrow);

  const specs: { key: CommuteWindow['key']; label: string; list: HourPoint[] }[] = [];

  if (nowHour >= 21) {
    specs.push({
      key: 'tomorrow',
      label: 'Tomorrow morning',
      list: tomorrowHours.filter((h) => h.hour >= 5 && h.hour <= 10),
    });
  } else if (nowHour >= 15) {
    specs.push({
      key: 'evening',
      label: 'This evening',
      list: todayHours.filter((h) => h.hour >= Math.max(15, nowHour) && h.hour <= 19),
    });
  } else if (nowHour >= 10) {
    specs.push({
      key: 'now',
      label: 'Next few hours',
      list: todayHours.filter((h) => h.hour >= nowHour && h.hour <= Math.min(nowHour + 3, 14)),
    });
    specs.push({
      key: 'evening',
      label: 'This evening',
      list: todayHours.filter((h) => h.hour >= 15 && h.hour <= 19),
    });
  } else {
    specs.push({
      key: 'morning',
      label: 'This morning',
      list: todayHours.filter((h) => h.hour >= Math.max(5, nowHour) && h.hour <= 10),
    });
    specs.push({
      key: 'evening',
      label: 'This evening',
      list: todayHours.filter((h) => h.hour >= 15 && h.hour <= 19),
    });
  }

  const windows = specs
    .map((s) => buildWindow(s.key, s.label, s.list, unit))
    .filter((w): w is CommuteWindow => w !== null);

  // Plain-language summary of what's still ahead today (or tomorrow morning after 9 pm).
  const focus =
    nowHour < 21
      ? todayHours.filter((h) => h.hour >= nowHour && h.hour <= 21)
      : tomorrowHours.filter((h) => h.hour >= 5 && h.hour <= 12);
  const rel = focus.length ? focus : hours;
  const maxGust = Math.max(...rel.map((h) => h.gust));
  const maxProb = Math.max(...rel.map((h) => h.precipProb));
  const feels = rel.map((h) => h.feels);

  const wet = rel.find((h) => h.precipProb >= 50);
  let sub: string;
  if (maxGust >= 45) sub = `Gusts up to ${round(maxGust)} km/h`;
  else if (maxProb >= 60) sub = wet ? `Rain from ${hourLabel12(wet.hour)} (${maxProb}%)` : `Rain likely (${maxProb}%)`;
  else if (maxProb >= 30) {
    sub = wet ? `Showers from ${hourLabel12(wet.hour)} (${maxProb}%)` : `Showers possible (${maxProb}%)`;
  } else sub = `Dry · feels like ${tempRange(Math.min(...feels), Math.max(...feels), unit)}`;

  return {
    headline: headlineFor(windows),
    sub,
    windows,
    caution: cautionFor(windows),
    why:
      'Every hour gets a bike-comfort score from rain, wind, feels-like temperature and UV. We pick the best hour inside each commute window — and if even the best hour scores poorly, we point you to the metro or bus instead.',
    tomorrow: nowHour < 21 ? tomorrowHint(tomorrowHours, unit) : null,
  };
}
