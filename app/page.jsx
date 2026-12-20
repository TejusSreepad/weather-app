"use client";
import { useEffect, useRef, useState } from "react";
import { WINDOWS, normalizeHours, summarize, commuteAdvice, wearAdvice, dayTone, toF } from "../lib/recommend";

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

export default function Home() {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [city, setCity] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [unit, setUnit] = useState("C");
  const [recent, setRecent] = useState([]);
  const [vote, setVote] = useState(null);
  const timer = useRef();

  useEffect(() => {
    setUnit(store.get("unit", "C"));
    setRecent(store.get("recent", []));
    const last = store.get("lastCity", null);
    if (last) pick(last);
  }, []);

  useEffect(() => {
    clearTimeout(timer.current);
    if (query.trim().length < 2) return setSuggestions([]);
    timer.current = setTimeout(async () => {
      try { setSuggestions(await (await fetch(`/api/search?q=${encodeURIComponent(query)}`)).json()); } catch { setSuggestions([]); }
    }, 250);
    return () => clearTimeout(timer.current);
  }, [query]);

  async function pick(c) {
    const label = typeof c === "string" ? c : c.name;
    const q = typeof c === "string" ? c : `${c.name}, ${c.region || c.country}`;
    setQuery(""); setSuggestions([]); setLoading(true); setError(""); setVote(null);
    try {
      const r = await fetch(`/api/weather?q=${encodeURIComponent(q)}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setData(j); setCity(label);
      store.set("lastCity", q);
      const next = [q, ...store.get("recent", []).filter((x) => x !== q)].slice(0, 4);
      store.set("recent", next); setRecent(next);
    } catch (e) {
      setError(e.message || "Couldn't load the forecast.");
    } finally { setLoading(false); }
  }

  const t = (c) => (unit === "C" ? `${Math.round(c)}°` : `${toF(c)}°`);
  const hours = data ? normalizeHours(data.forecastDay) : [];
  const stops = data ? Object.values(WINDOWS).map((w) => summarize(hours, w)).filter(Boolean) : [];
  const commute = data ? commuteAdvice(hours) : null;
  const wear = data ? wearAdvice(hours) : null;
  const tone = data ? dayTone(hours) : "clear";

  function changeUnit(u) { setUnit(u); store.set("unit", u); }
  function rate(v) { setVote(v); const s = store.get("votes", { up: 0, down: 0 }); s[v]++; store.set("votes", s); }

  return (
    <main data-tone={tone}>
      <header className="top">
        <h1>How's my day</h1>
        <div className="units" role="group" aria-label="Temperature unit">
          {["C", "F"].map((u) => (
            <button key={u} aria-pressed={unit === u} onClick={() => changeUnit(u)}>°{u}</button>
          ))}
        </div>
      </header>

      <div className="search">
        <label htmlFor="city" className="sr">City</label>
        <input id="city" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your city" autoComplete="off"
          onKeyDown={(e) => { if (e.key === "Enter" && query.trim()) pick(suggestions[0] || query.trim()); }} />
        {suggestions.length > 0 && (
          <ul className="suggest">
            {suggestions.map((s) => (
              <li key={s.id}><button onClick={() => pick(s)}>{s.name}<span>{[s.region, s.country].filter(Boolean).join(", ")}</span></button></li>
            ))}
          </ul>
        )}
      </div>

      {recent.length > 0 && (
        <div className="recent">
          {recent.map((r) => <button key={r} onClick={() => pick(r)}>{r.split(",")[0]}</button>)}
        </div>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      {loading && <p className="muted">Checking the sky over your commute…</p>}

      {!data && !loading && !error && (
        <p className="empty">Pick a city and get today's outfit and ride in one glance.</p>
      )}

      {data && !loading && (
        <>
          <section className="line" aria-label={`Today's weather in ${city}`}>
            <p className="where">{data.location.name}, now {t(data.current.temp_c)}, {data.current.condition.text.toLowerCase()}</p>
            <ol>
              {stops.map((s) => (
                <li key={s.label}>
                  <span className="dot" data-wet={s.rain >= 50} />
                  <strong>{s.label}</strong>
                  {s.icon && <img src={s.icon} alt="" width="40" height="40" />}
                  <span className="temp">{t(s.temp)}</span>
                  <span className="meta">{s.text}</span>
                  <span className="meta">{s.rain}% rain · wind {Math.round(s.gust)}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="card wear">
            <h2>What to wear</h2>
            <ul>
              {wear?.map((w) => (
                <li key={w.item}><b>{w.item}</b><span>{w.why}</span></li>
              ))}
            </ul>
          </section>

          {commute && (
            <section className="card ride">
              <h2>{commute.headline}</h2>
              <div className="legs">
                {commute.legs.map((l) => (
                  <div key={l.direction} className="leg" data-mode={l.mode}>
                    <span className="badge">{l.mode === "bike" ? "Bike" : "Metro / bus"}</span>
                    <b>{l.direction}</b>
                    <span>Best time: {l.best}</span>
                    <p>{l.why}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <footer className="vote">
            {vote ? <span>Thanks, noted.</span> : (<>
              <span>Was this useful?</span>
              <button onClick={() => rate("up")} aria-label="Yes, useful">Yes</button>
              <button onClick={() => rate("down")} aria-label="No, not useful">No</button>
            </>)}
          </footer>
        </>
      )}
    </main>
  );
}
