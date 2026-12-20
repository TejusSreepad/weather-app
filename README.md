# How's My Day

**Tell urban commuters what to wear and how to get to work, based on today's weather in their city.**

One screen, under 10 seconds, no interpretation required. Built for people who bike, bus or take the metro — and who can't just "drive through" bad weather.

---

## What it does

Open the app, pick a city (or let it use your location) and get:

1. **Today at a glance** — current conditions plus a morning / midday / evening strip (temperature, icon, rain chance).
2. **What to wear** — a plain-language outfit call with specific items, driven by feels-like temperature, rain, wind, UV and humidity.
3. **How to commute** — bike vs metro/bus, with the best departure window for each commute window and a one-line reason, plus a safety note when conditions are genuinely risky.
4. **Why?** — every recommendation explains itself in plain language, and each card has a 👍/👎 feedback control.

Unit toggle (°C/°F), city search with autocomplete, recent cities, and last-used city are all remembered locally. No account needed.

## Example outputs (from the rule engines)

| Weather | What to wear | How to commute |
| --- | --- | --- |
| 6°C, feels 3°C, dry, light wind | Warm jacket and gloves · _layers, you'll warm up on the bike_ | **Bike both ways** · best window 8:00–10:00 |
| 16°C, dry until 4 pm, 70% rain 5–8 pm | A jacket over a long-sleeve top, plus a packable rain shell | **Bike both ways — leave by 4 pm** · Rain from 5 pm (75%) |
| 34°C, feels 39°C, UV 9 | Loose, light-coloured clothes, plus sun protection | **Bike both ways** · best windows before 10 am and after 6 pm |
| 12°C, gusts 48 km/h, heavy rain all day | A warm mid-layer under a waterproof shell | **Metro or bus today** · safety caution shown |
| 21°C, sunny, light breeze | A T-shirt or light shirt · sunglasses | **Bike both ways** · Dry |

## Stack

- **Next.js 16** (App Router, TypeScript, Turbopack) + **React 19**
- **Tailwind CSS 4**
- **[Open-Meteo](https://open-meteo.com/)** for hourly forecasts and city geocoding — free, no API key
- **[BigDataCloud](https://www.bigdatacloud.com/)** free reverse geocoding for "use my location"
- No database, no accounts. Preferences live in `localStorage`.

## How the recommendations work

All logic lives in `src/lib/` and is pure, deterministic and unit-testable.

### Clothing — `src/lib/clothing.ts`

- **Base outfit** comes from the *median* feels-like temperature across daylight hours (6 am–9 pm), so one cool morning doesn't make you over-dress for a mild day.
- **Rain gear** depends on *when* rain arrives: rain late in the day means pack a shell; rain during the day means wear waterproofs (and a shell replaces the outer jacket rather than stacking on top of it).
- **Extras** are added for wind gusts (≥ 30 / ≥ 45 km/h), UV (≥ 3 / ≥ 6 / ≥ 8) and hot humid days.
- **Notes** call out big temperature swings, the extra heat you generate cycling, humidity and rain timing.

### Commute — `src/lib/commute.ts`

Every hour gets a **bike-comfort score out of 100**, starting at 100 and subtracting weighted penalties:

| Factor | Penalty |
| --- | --- |
| Heavy rain likely (≥ 70% or ≥ 4 mm) | 70–85 |
| Rain likely (≥ 50%) | 50 |
| Showers possible (≥ 30%) | 25 |
| Gusts 55+ / 45+ / 35+ / 25+ km/h | 88 / 70 / 38 / 14 |
| Feels like ≤ −3° / ≤ 1° / ≤ 4° / ≤ 7° | 80 / 60 / 25 / 10 |
| Feels like ≥ 38° / ≥ 34° / ≥ 31° / ≥ 28° | 78 / 52 / 30 / 12 |
| Thunderstorm / freezing rain / snow | 90 / 85 / 70 |
| UV ≥ 8 / fog | 8 / 12 |

- **Score ≥ 65 → Bike**, **42–64 → Bike with care**, **< 42 → Metro or bus**.
- The **best hour** inside each commute window wins (ties go to the hour nearest the typical commute time), and the departure window extends up to 2 hours while the next hour is nearly as good.
- The time of day shapes the windows: morning + evening before 10 am, "next few hours" + evening during the day, evening only after 3 pm, and tomorrow morning after 9 pm.
- The headline combines both windows, e.g. *"Bike in, metro home"*, *"Bike both ways — leave by 4 pm"*, *"Metro is the safer call today"*.
- Safety framing is deliberately conservative: a caution line is shown whenever biking is blocked by wind, heat, cold or heavy rain.

## Project structure

```
src/
  app/
    layout.tsx            Root layout + metadata
    page.tsx              The single-screen experience (client component)
    globals.css           Tailwind entry + animation utilities
    icon.svg              Favicon
    api/
      weather/route.ts    GET /api/weather?lat=&lon=   → normalised forecast
      geocode/route.ts    GET /api/geocode?q=          → city search
      reverse/route.ts    GET /api/reverse?lat=&lon=   → city for coordinates
  components/
    Icons.tsx             Weather + UI icons (inline SVG)
    SearchSheet.tsx       City search overlay with autocomplete + recents
    WearCard.tsx          "What to wear" card
    CommuteCard.tsx       "How to commute" card
    bits.tsx              Card shell, eyebrow, Why box, feedback buttons
  lib/
    types.ts              Shared domain types
    weather.ts            Open-Meteo client + forecast normalisation
    geocode.ts            Forward + reverse geocoding
    clothing.ts           Rule-based clothing engine
    commute.ts            Rule-based commute engine + scoring
    format.ts             Units, condition labels, icons, helpers
    storage.ts            localStorage helpers (place, recents, unit, feedback)
```

## Local development

Requires Node.js 20.9+.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run start      # serve the production build
```

No environment variables are needed to run the app — the weather and geocoding APIs are keyless.

## Deployment

Designed for Vercel. Either connect the GitHub repository in the Vercel dashboard, or deploy from the CLI:

```bash
npx vercel --prod
```

## Environment variables (deployment tooling only)

Real tokens live in `.env`, which is **gitignored** and never committed. See `.env.example` for the template.

| Variable | Purpose |
| --- | --- |
| `GITHUB_TOKEN` | Fine-grained PAT with contents read/write on the repo |
| `GITHUB_REPO` | `owner/repo` |
| `VERCEL_TOKEN` | Vercel access token for CLI/API deploys |
| `VERCEL_PROJECT` | Vercel project name |

## Out of scope for v1

Live transit data, route planning, accounts, personalised wardrobe, multi-day planning, notifications, other transport modes, air quality/pollen, social features, monetisation, offline mode, localisation beyond English, and unit customisation beyond °C/°F.

## Data & privacy

City, recent cities, unit preference and feedback are stored only on the device in `localStorage`. Forecasts are fetched server-side and cached for 10 minutes; geocoding results are cached for a day.
