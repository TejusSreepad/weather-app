import { NextResponse } from "next/server";

const BASE = "https://api.weatherapi.com/v1";

export async function GET(req) {
  const q = new URL(req.url).searchParams.get("q")?.trim();
  if (!q) return NextResponse.json({ error: "Pick a city to see the forecast." }, { status: 400 });
  const key = process.env.WEATHER_API_KEY;
  if (!key) return NextResponse.json({ error: "Weather service isn't configured." }, { status: 500 });
  try {
    const r = await fetch(`${BASE}/forecast.json?key=${key}&q=${encodeURIComponent(q)}&days=1&aqi=no&alerts=no`, { next: { revalidate: 600 } });
    const data = await r.json();
    if (!r.ok) return NextResponse.json({ error: data?.error?.message || "Couldn't load the forecast." }, { status: r.status });
    return NextResponse.json({
      location: data.location,
      current: data.current,
      forecastDay: data.forecast.forecastday[0],
    });
  } catch {
    return NextResponse.json({ error: "Couldn't reach the weather service. Try again." }, { status: 502 });
  }
}
