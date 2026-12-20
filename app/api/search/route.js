import { NextResponse } from "next/server";

export async function GET(req) {
  const q = new URL(req.url).searchParams.get("q")?.trim();
  const key = process.env.WEATHER_API_KEY;
  if (!q || q.length < 2 || !key) return NextResponse.json([]);
  try {
    const r = await fetch(`https://api.weatherapi.com/v1/search.json?key=${key}&q=${encodeURIComponent(q)}`);
    const data = await r.json();
    return NextResponse.json(Array.isArray(data) ? data.slice(0, 6).map((c) => ({ id: c.id, name: c.name, region: c.region, country: c.country })) : []);
  } catch {
    return NextResponse.json([]);
  }
}
