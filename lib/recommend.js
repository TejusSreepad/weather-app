// Rule-based recommendation engine for How's My Day (v1).
// Pure functions: easy to test and tune. All temperatures are °C, speeds km/h.

export const WINDOWS = {
  morning: { label: "Morning", from: 7, to: 9 },
  midday: { label: "Midday", from: 11, to: 14 },
  evening: { label: "Evening", from: 16, to: 19 },
};

const inWindow = (h, w) => h.hour >= w.from && h.hour <= w.to;

export function normalizeHours(forecastDay) {
  return (forecastDay?.hour || []).map((h) => ({
    hour: Number(h.time.slice(11, 13)),
    temp: h.temp_c,
    feels: h.feelslike_c,
    rain: Math.max(h.chance_of_rain || 0, h.chance_of_snow || 0),
    mm: h.precip_mm || 0,
    wind: h.wind_kph,
    gust: h.gust_kph,
    uv: h.uv,
    humidity: h.humidity,
    text: h.condition?.text || "",
    icon: h.condition?.icon ? "https:" + h.condition.icon : "",
  }));
}

export function summarize(hours, w) {
  const hs = hours.filter((h) => inWindow(h, w));
  if (!hs.length) return null;
  const mid = hs[Math.floor(hs.length / 2)];
  return {
    label: w.label,
    hours: hs,
    temp: Math.round(hs.reduce((a, h) => a + h.temp, 0) / hs.length),
    feelsMin: Math.min(...hs.map((h) => h.feels)),
    feelsMax: Math.max(...hs.map((h) => h.feels)),
    rain: Math.max(...hs.map((h) => h.rain)),
    mm: hs.reduce((a, h) => a + h.mm, 0),
    gust: Math.max(...hs.map((h) => h.gust)),
    uv: Math.max(...hs.map((h) => h.uv)),
    text: mid.text,
    icon: mid.icon,
  };
}

// Score one hour for cycling (100 = great). Returns score + plain-language issues.
export function bikeScore(h) {
  let score = 100;
  const issues = [];
  if (h.rain >= 60 || h.mm >= 1) { score -= 50; issues.push(`rain likely (${h.rain}%)`); }
  else if (h.rain >= 30) { score -= 20; issues.push(`a ${h.rain}% chance of rain`); }
  if (h.mm >= 3) { score -= 20; }
  if (h.gust >= 40) { score -= 40; issues.push(`strong gusts (${Math.round(h.gust)} km/h)`); }
  else if (h.gust >= 28) { score -= 15; issues.push(`gusty (${Math.round(h.gust)} km/h)`); }
  if (h.feels <= 2) { score -= 30; issues.push(`near-freezing (feels ${Math.round(h.feels)}°C)`); }
  else if (h.feels <= 6) { score -= 10; issues.push(`cold (feels ${Math.round(h.feels)}°C)`); }
  if (h.feels >= 35) { score -= 40; issues.push(`extreme heat (feels ${Math.round(h.feels)}°C)`); }
  else if (h.feels >= 31) { score -= 20; issues.push(`hot (feels ${Math.round(h.feels)}°C)`); }
  return { score: Math.max(score, 0), issues };
}

export const BIKE_OK = 60;

export function fmtHour(h) {
  const hr = ((h + 11) % 12) + 1;
  return `${hr}:00 ${h < 12 ? "am" : "pm"}`;
}

function leg(hours, w, direction) {
  const hs = hours.filter((h) => inWindow(h, w));
  if (!hs.length) return null;
  const scored = hs.map((h) => ({ h, ...bikeScore(h) }));
  const best = scored.reduce((a, b) => (b.score > a.score ? b : a));
  const worst = scored.reduce((a, b) => (b.score < a.score ? b : a));
  const ok = best.score >= BIKE_OK;
  return {
    direction,
    mode: ok ? "bike" : "transit",
    best: fmtHour(best.h.hour),
    bestScore: best.score,
    why: ok
      ? worst.issues.length && worst.score < BIKE_OK
        ? `Ride at ${fmtHour(best.h.hour)}; it gets worse later (${worst.issues[0]}).`
        : best.issues.length
        ? `Rideable at ${fmtHour(best.h.hour)}, but expect ${best.issues.join(" and ")}.`
        : "Dry, calm and comfortable for cycling."
      : `Skip the bike: ${worst.issues.slice(0, 2).join(" and ") || "conditions are poor"}.`,
  };
}

export function commuteAdvice(hours) {
  const to = leg(hours, WINDOWS.morning, "To work");
  const back = leg(hours, WINDOWS.evening, "Home");
  if (!to || !back) return null;
  let headline;
  if (to.mode === "bike" && back.mode === "bike") headline = "Take the bike";
  else if (to.mode === "bike") headline = "Bike in, metro or bus home";
  else if (back.mode === "bike") headline = "Metro or bus in, bike home";
  else headline = "Take the metro or bus";
  return { headline, legs: [to, back] };
}

export function wearAdvice(hours) {
  const m = summarize(hours, WINDOWS.morning);
  const e = summarize(hours, WINDOWS.evening);
  const mid = summarize(hours, WINDOWS.midday);
  const parts = [m, mid, e].filter(Boolean);
  if (!parts.length) return null;
  const coldest = Math.min(...parts.map((p) => p.feelsMin));
  const hottest = Math.max(...parts.map((p) => p.feelsMax));
  const rain = Math.max(...parts.map((p) => p.rain));
  const gust = Math.max(...parts.map((p) => p.gust));
  const uv = Math.max(...parts.map((p) => p.uv));
  const items = [];

  if (coldest <= 4) items.push({ item: "Warm coat, gloves and a hat", why: `It feels like ${Math.round(coldest)}°C at the coldest point.` });
  else if (coldest <= 11) items.push({ item: "Warm jacket and long trousers", why: `Feels as low as ${Math.round(coldest)}°C.` });
  else if (coldest <= 17) items.push({ item: "A light jacket or removable layer", why: `Feels around ${Math.round(coldest)}°C when it's coolest.` });
  else if (hottest >= 31) items.push({ item: "Light, breathable clothes", why: `It feels like ${Math.round(hottest)}°C at the hottest point.` });
  else items.push({ item: "T-shirt or light shirt", why: "Mild all day." });

  if (hottest - coldest >= 8 && coldest <= 17) items.push({ item: "Dress in layers", why: `The day swings ${Math.round(hottest - coldest)}°C between coldest and warmest.` });
  if (rain >= 50) items.push({ item: "Rain shell or waterproof jacket", why: `${rain}% chance of rain.` });
  else if (rain >= 30) items.push({ item: "Packable rain jacket", why: `${rain}% chance of rain, in case it turns.` });
  if (gust >= 35) items.push({ item: "Windproof outer layer", why: `Gusts up to ${Math.round(gust)} km/h.` });
  if (uv >= 6) items.push({ item: "Sunscreen, sunglasses and a hat", why: `UV index reaches ${Math.round(uv)}.` });
  if (hottest >= 31) items.push({ item: "Carry water", why: "Hot enough to dehydrate on the way." });
  return items;
}

export function dayTone(hours) {
  const rain = Math.max(0, ...hours.filter((h) => h.hour >= 7 && h.hour <= 19).map((h) => h.rain));
  const gust = Math.max(0, ...hours.map((h) => h.gust));
  const feels = hours.filter((h) => h.hour >= 7 && h.hour <= 19).map((h) => h.feels);
  if (rain >= 60 && gust >= 40) return "storm";
  if (rain >= 50) return "rain";
  if (Math.max(...feels) >= 31) return "hot";
  if (Math.min(...feels) <= 6) return "cold";
  return "clear";
}

export const toF = (c) => Math.round((c * 9) / 5 + 32);
