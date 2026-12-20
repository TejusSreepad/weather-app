# How's My Day

What to wear and how to commute today (bike vs metro/bus), based on the weather in your city.

## Run locally
```
cp .env.example .env   # add WEATHER_API_KEY (weatherapi.com)
npm install
npm run dev
npm test               # recommendation rules
```

## Deploy
Import the repo in Vercel and set `WEATHER_API_KEY` as an environment variable. The key is only used server-side in `app/api/*`.
