'use client';

import { useEffect, useRef, useState } from 'react';
import type { Place } from '@/lib/types';
import { CloseIcon, LocateIcon, SearchIcon } from './Icons';

type Props = {
  open: boolean;
  onClose: () => void;
  onPick: (place: Place) => void;
  recent: Place[];
  onLocate: () => void;
  locating: boolean;
};

function PlaceRow({ place, onPick }: { place: Place; onPick: (p: Place) => void }) {
  const region = [place.admin1, place.country].filter(Boolean).join(', ');
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(place)}
        className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-slate-50 active:bg-slate-100"
      >
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold tracking-wide text-slate-500"
          aria-hidden="true"
        >
          {place.countryCode ? place.countryCode.toUpperCase() : '📍'}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-semibold text-slate-900">{place.name}</span>
          {region && <span className="block truncate text-xs text-slate-500">{region}</span>}
        </span>
      </button>
    </li>
  );
}

export default function SearchSheet({ open, onClose, onPick, recent, onLocate, locating }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset and focus every time the sheet opens.
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setResults([]);
    setError(null);
    setLoading(false);
    const t = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => window.clearTimeout(t);
  }, [open]);

  // Escape closes the sheet.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Debounced autocomplete.
  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        if (!res.ok) throw new Error('failed');
        const data = (await res.json()) as { results?: Place[] };
        setResults(Array.isArray(data.results) ? data.results : []);
        setError(null);
        setLoading(false);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setError('City search is unavailable right now. Try again in a moment.');
        setResults([]);
        setLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  if (!open) return null;

  const q = query.trim();
  const showRecents = q.length < 2;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Close city search"
        onClick={onClose}
        className="animate-fade absolute inset-0 cursor-default bg-slate-900/35 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose a city"
        className="animate-sheet relative z-10 flex max-h-[88dvh] w-full flex-col rounded-t-[28px] bg-white shadow-2xl sm:max-w-md sm:rounded-[28px]"
      >
        <div className="flex items-center justify-between px-5 pb-1 pt-5">
          <h2 className="text-[17px] font-semibold tracking-tight text-slate-900">Where are you commuting?</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 pb-3 pt-3">
          <div className="flex items-center gap-2 rounded-2xl bg-slate-100 px-3.5 py-3 ring-1 ring-transparent focus-within:bg-white focus-within:ring-slate-300">
            <SearchIcon className="h-[18px] w-[18px] shrink-0 text-slate-400" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for a city…"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
              className="w-full bg-transparent text-[15px] text-slate-900 outline-none placeholder:text-slate-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="text-xs font-medium text-slate-400 hover:text-slate-600"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="min-h-[180px] flex-1 overflow-y-auto px-3 pb-6">
          {showRecents && (
            <>
              <button
                type="button"
                onClick={onLocate}
                disabled={locating}
                className="mb-2 flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-slate-50 disabled:opacity-60"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700">
                  <LocateIcon className="h-[18px] w-[18px]" />
                </span>
                <span className="text-[15px] font-semibold text-slate-900">
                  {locating ? 'Finding your city…' : 'Use my current location'}
                </span>
              </button>

              {recent.length > 0 && (
                <>
                  <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                    Recent
                  </p>
                  <ul>
                    {recent.map((p) => (
                      <PlaceRow key={p.id + p.name} place={p} onPick={onPick} />
                    ))}
                  </ul>
                </>
              )}

              <p className="px-3 pt-4 text-center text-xs leading-relaxed text-slate-400">
                Type at least two letters to search cities worldwide.
              </p>
            </>
          )}

          {!showRecents && loading && (
            <ul className="space-y-1" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex items-center gap-3 px-3 py-3">
                  <span className="h-9 w-9 animate-pulse rounded-full bg-slate-100" />
                  <span className="flex-1 space-y-2">
                    <span className="block h-3.5 w-1/2 animate-pulse rounded-full bg-slate-100" />
                    <span className="block h-2.5 w-1/3 animate-pulse rounded-full bg-slate-100" />
                  </span>
                </li>
              ))}
            </ul>
          )}

          {!showRecents && !loading && error && (
            <p className="px-4 py-8 text-center text-sm text-slate-500">{error}</p>
          )}

          {!showRecents && !loading && !error && results.length === 0 && (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-medium text-slate-700">No cities match “{q}”</p>
              <p className="mt-1 text-xs text-slate-500">Check the spelling, or try a nearby larger town.</p>
            </div>
          )}

          {!showRecents && !loading && !error && results.length > 0 && (
            <ul>
              {results.map((p) => (
                <PlaceRow key={p.id + p.name + (p.admin1 ?? '')} place={p} onPick={onPick} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
