'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Forecast, Place, Unit } from '@/lib/types';
import { backdropFor, conditionLabel, temp } from '@/lib/format';
import { buildWearAdvice, firstWetHour } from '@/lib/clothing';
import { buildCommuteAdvice } from '@/lib/commute';
import {
  loadFeedback,
  loadPlace,
  loadRecent,
  loadUnit,
  pushRecent,
  saveFeedback,
  savePlace,
  saveUnit,
  type FeedbackMap,
} from '@/lib/storage';
import { ChevronDown, WeatherIcon } from '@/components/Icons';
import SearchSheet from '@/components/SearchSheet';
import WearCard from '@/components/WearCard';
import CommuteCard from '@/components/CommuteCard';
import { Card, Eyebrow } from '@/components/bits';

const DEFAULT_PLACE: Place = {
  id: '-37.814,144.963',
  name: 'Melbourne',
  admin1: 'Victoria',
  country: 'Australia',
  countryCode: 'AU',
  latitude: -37.814,
  longitude: 144.9633,
};

type Status = 'loading' | 'ready' | 'error';

export default function Home() {
  const [ready, setReady] = useState(false);
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  const [unit, setUnit] = useState<Unit>('c');
  const [recent, setRecent] = useState<Place[]>([]);
  const [feedback, setFeedback] = useState<FeedbackMap>({});

  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [reloadKey, setReloadKey] = useState(0);

  const [searchOpen, setSearchOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Restore locally-stored preferences after mount (no accounts in v1).
  useEffect(() => {
    const savedPlace = loadPlace();
    setRecent(loadRecent());
    setFeedback(loadFeedback());
    setUnit(loadUnit());
    if (savedPlace) setPlace(savedPlace);
    setReady(true);
  }, []);

  // Fetch today's forecast whenever the city changes.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const controller = new AbortController();
    setStatus('loading');
    setForecast(null);

    (async () => {
      try {
        const res = await fetch(`/api/weather?lat=${place.latitude}&lon=${place.longitude}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('weather');
        const data = (await res.json()) as Forecast;
        if (cancelled) return;
        setForecast(data);
        setStatus('ready');
      } catch (err) {
        if (cancelled || (err as Error).name === 'AbortError') return;
        setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [ready, place, reloadKey]);

  // Auto-dismiss toasts.
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const pickPlace = (p: Place) => {
    setPlace(p);
    savePlace(p);
    setRecent(pushRecent(p));
    setSearchOpen(false);
  };

  const changeUnit = (u: Unit) => {
    setUnit(u);
    saveUnit(u);
  };

  const locate = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setToast('Location is not available on this device.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(`/api/reverse?lat=${latitude}&lon=${longitude}`);
          const data = (await res.json()) as { place?: Place };
          const p: Place =
            data.place ?? { id: `${latitude.toFixed(3)},${longitude.toFixed(3)}`, name: 'My location', latitude, longitude };
          pickPlace(p);
        } catch {
          setToast('Could not work out your city. Search for it instead.');
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setToast('Location permission was denied. Search for your city instead.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
    );
  };

  // --- Rule engines -------------------------------------------------------
  const advice = useMemo(() => {
    if (!forecast) return null;
    const { nowHour, today, tomorrow, hours, todayHours, tomorrowHours } = forecast;
    const late = nowHour >= 21;

    // Clothing covers the daylight hours ahead: today, or tomorrow if today is done.
    const pool = late ? tomorrowHours : todayHours;
    const wearHours = pool.filter((h) => h.hour >= 6 && h.hour <= 21);
    const wh = wearHours.length ? wearHours : pool;

    const commute = buildCommuteAdvice(hours, nowHour, today, tomorrow, unit);

    // If any window is bikeable, tune the clothing for cycling (you warm up, rain hits harder).
    const cycling = commute.windows.some((w) => w.verdict === 'bike' || w.verdict === 'maybe');
    const rainFromHour = firstWetHour(pool, late ? 0 : nowHour);

    const feels = wh.map((h) => h.feels).sort((a, b) => a - b);
    const median = feels[Math.floor(feels.length / 2)];
    const wear = buildWearAdvice({
      feelsMin: feels[0],
      feelsTypical: median,
      feelsMax: feels[feels.length - 1],
      precipProb: Math.max(...wh.map((h) => h.precipProb)),
      precipMm: wh.reduce((sum, h) => sum + h.precip, 0),
      gust: Math.max(...wh.map((h) => h.gust)),
      uv: Math.max(...wh.map((h) => h.uv)),
      humidity: Math.max(...wh.map((h) => h.humidity)),
      rainFromHour,
      cycling,
      unit,
      forTomorrow: late,
    });

    return { wear, commute };
  }, [forecast, unit]);

  const feedbackKey = (card: string) => `${place.id}|${forecast?.today ?? ''}|${card}`;

  const recordFeedback = (card: string, value: 'up' | 'down') => {
    const key = feedbackKey(card);
    const next = { ...feedback, [key]: value };
    setFeedback(next);
    saveFeedback(next);
  };

  const bg = forecast ? backdropFor(forecast.current.code, forecast.current.isDay) : 'from-sky-100 via-sky-50 to-white';
  const region = [place.admin1, place.country].filter((v) => v && v !== place.name).join(', ');
  const loading = status === 'loading' || !forecast || !advice;

  return (
    <main className={`relative min-h-dvh bg-gradient-to-b ${bg} transition-colors duration-700`}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(70%_60%_at_50%_0%,rgba(255,255,255,0.85),transparent)]"
      />

      <div className="relative mx-auto w-full max-w-md px-4 pb-12 pt-6 sm:max-w-lg">
        {/* Header */}
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-slate-900/70" aria-hidden="true" />
              How&rsquo;s My Day
            </div>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="mt-1.5 flex max-w-full items-center gap-1.5 text-left"
              aria-label="Change city"
            >
              <span className="truncate text-[22px] font-semibold leading-tight tracking-tight text-slate-900">
                {place.name}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
            {region && <p className="truncate text-xs text-slate-500">{region}</p>}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="flex rounded-full bg-white/70 p-0.5 ring-1 ring-slate-900/[0.06] backdrop-blur">
              {(['c', 'f'] as Unit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => changeUnit(u)}
                  aria-pressed={unit === u}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                    unit === u ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  °{u.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Loading */}
        {loading && status !== 'error' && (
          <div className="mt-5 space-y-4" aria-busy="true" aria-label="Loading today's forecast">
            <Card className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-3">
                  <div className="h-3 w-20 animate-pulse rounded-full bg-slate-200/80" />
                  <div className="h-14 w-36 animate-pulse rounded-2xl bg-slate-200/80" />
                  <div className="h-3.5 w-28 animate-pulse rounded-full bg-slate-200/70" />
                  <div className="h-3 w-44 animate-pulse rounded-full bg-slate-200/60" />
                </div>
                <div className="h-20 w-20 animate-pulse rounded-full bg-slate-200/70" />
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-100" />
                ))}
              </div>
            </Card>
            <Card className="h-56 animate-pulse p-5" />
            <Card className="h-64 animate-pulse p-5" />
          </div>
        )}

        {/* Error */}
        {status === 'error' && (
          <Card className="mt-6 p-6 text-center">
            <p className="text-3xl" aria-hidden="true">
              🌥️
            </p>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">We couldn&rsquo;t load today&rsquo;s weather</h2>
            <p className="mt-1 text-sm text-slate-500">
              The forecast service didn&rsquo;t answer. Check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="mt-4 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.98]"
            >
              Try again
            </button>
          </Card>
        )}

        {/* Content */}
        {forecast && advice && !loading && (
          <>
            {/* Today at a glance */}
            <Card className="animate-rise mt-5 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <Eyebrow>Right now</Eyebrow>
                  <div className="mt-1 text-[64px] font-semibold leading-none tracking-[-0.04em] text-slate-900">
                    {temp(forecast.current.temp, unit)}
                  </div>
                  <p className="mt-2 text-[15px] font-medium text-slate-800">{conditionLabel(forecast.current.code)}</p>
                  <p className="mt-0.5 text-sm text-slate-500">
                    Feels like {temp(forecast.current.feels, unit)} · H {temp(forecast.todayMax, unit)} · L{' '}
                    {temp(forecast.todayMin, unit)}
                  </p>
                </div>
                <WeatherIcon
                  code={forecast.current.code}
                  isDay={forecast.current.isDay}
                  className="h-20 w-20 shrink-0 drop-shadow-sm"
                />
              </div>

              <div className="mt-5 grid grid-cols-3 divide-x divide-slate-900/[0.06] rounded-2xl bg-slate-50/80 py-1">
                {forecast.segments.map((seg) => (
                  <div key={seg.key} className="flex flex-col items-center gap-1 px-2 py-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{seg.label}</span>
                    <WeatherIcon code={seg.code} isDay={seg.isDay} className="h-8 w-8" />
                    <span className="text-base font-semibold leading-none text-slate-900">{temp(seg.temp, unit)}</span>
                    <span className="text-[11px] font-medium text-slate-500">{seg.precipProb}% rain</span>
                  </div>
                ))}
              </div>
            </Card>

            <div className="mt-4">
              <WearCard
                advice={advice.wear}
                feedback={feedback[feedbackKey('wear')]}
                onFeedback={(v) => recordFeedback('wear', v)}
              />
            </div>

            <div className="mt-4">
              <CommuteCard
                advice={advice.commute}
                feedback={feedback[feedbackKey('commute')]}
                onFeedback={(v) => recordFeedback('commute', v)}
              />
            </div>

            <footer className="mt-6 px-2 text-center text-[11px] leading-relaxed text-slate-400">
              Weather data by Open-Meteo
              <br />
              Guidance only — trust your own judgement on the road.
            </footer>
          </>
        )}
      </div>

      <SearchSheet
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onPick={pickPlace}
        recent={recent}
        onLocate={locate}
        locating={locating}
      />

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
          <div className="animate-rise max-w-sm rounded-full bg-slate-900 px-4 py-2.5 text-center text-[13px] font-medium text-white shadow-xl">
            {toast}
          </div>
        </div>
      )}
    </main>
  );
}
