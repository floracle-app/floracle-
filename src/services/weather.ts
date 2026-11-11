// Today's weather for a zip code, from GET /api/weather?zip=… (the backend asks Open-Meteo).
// The last reply is saved on the phone: for an hour it is reused with no network call,
// and after that it is still shown when the backend can't be reached.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApiUrl } from "../config";
import type { WeatherArtKey } from "../Components/weather/weatherArt";
import type { Weather } from "../types/api";

const CACHE_KEY = "floracle_weather_v1";
const FRESH_MS = 60 * 60 * 1000; // 1 hour

// fetchedAt is when this phone got the reply (its own clock, in ms), not the backend's
// data.fetchedAt, so a server clock that is off can't keep old data "fresh".
type Cached = { zip: string; fetchedAt: number; data: Weather };

export type WeatherResult = {
  data: Weather;
  stale: boolean; // true = an old saved copy, because the backend couldn't be reached
};

async function readCache(zip: string): Promise<Cached | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    const c = raw ? (JSON.parse(raw) as Cached) : null;
    return c && c.zip === zip ? c : null; // a different zip: the old entry doesn't count
  } catch {
    return null;
  }
}

// Null only when the request fails and nothing is saved for this zip.
export async function getWeather(zip: string): Promise<WeatherResult | null> {
  const cached = await readCache(zip);
  if (cached && Date.now() - cached.fetchedAt < FRESH_MS) {
    return { data: cached.data, stale: false };
  }
  try {
    const res = await fetch(
      `${getApiUrl()}/api/weather?zip=${encodeURIComponent(zip)}`,
    );
    if (!res.ok) throw new Error(`/api/weather failed (${res.status})`);
    const data: Weather = await res.json();
    const entry: Cached = { zip, fetchedAt: Date.now(), data };
    try {
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(entry));
    } catch {}
    return { data, stale: false };
  } catch (e) {
    console.warn("Weather not loaded:", String(e));
    return cached ? { data: cached.data, stale: true } : null;
  }
}

// Temperatures come in Celsius; convert only when the user's unit is °F.
export const toUnit = (c: number, unit: "C" | "F") =>
  Math.round(unit === "F" ? (c * 9) / 5 + 32 : c);

// WMO weather codes, as Open-Meteo uses them.
// https://open-meteo.com/en/docs (section "WMO Weather interpretation codes")
const isRain = (c: number) => (c >= 51 && c <= 67) || (c >= 80 && c <= 82);
const isSnow = (c: number) => (c >= 71 && c <= 77) || c === 85 || c === 86;
const isStorm = (c: number) => c >= 95 && c <= 99;
const isFog = (c: number) => c === 45 || c === 48;

const LABEL: Record<WeatherArtKey, string> = {
  clear_day: "Clear day",
  clear_night: "Clear night",
  partly_day: "Partly cloudy",
  partly_night: "Partly cloudy",
  cloudy: "Cloudy",
  fog: "Fog",
  rain: "Rain",
  snow: "Snow",
  storm: "Thunderstorm",
};

// Which illustration (assets/weather/wx_<key>.svg) and words to show for a weather code.
// Only clear and partly cloudy have day and night versions.
export function weatherLook(
  code: number,
  daytime: boolean,
): { art: WeatherArtKey; label: string } {
  let art: WeatherArtKey;
  if (code === 0) art = daytime ? "clear_day" : "clear_night";
  else if (code === 1 || code === 2)
    art = daytime ? "partly_day" : "partly_night";
  else if (isFog(code)) art = "fog";
  else if (isRain(code)) art = "rain";
  else if (isSnow(code)) art = "snow";
  else if (isStorm(code)) art = "storm";
  else art = "cloudy"; // 3, and any code Open-Meteo adds later
  return { art, label: LABEL[art] };
}

// One short line of plant advice from today's weather. No network call.
// The most urgent rule comes first: frost beats everything.
export function plantTip(w: Weather): string {
  const code = w.weatherCode;
  const wet = isRain(code) || isFog(code) || isStorm(code);
  if (Math.min(w.lowC, w.temperatureC) < 2)
    return "Freezing tonight. Bring outdoor plants inside.";
  if (w.temperatureC < 12 && wet)
    return "Cool and damp. Keep the soil on the dry side.";
  if (Math.max(w.highC, w.temperatureC) > 30)
    return "Hot today. Check the soil and keep plants out of midday sun.";
  if (isRain(code) || isStorm(code))
    return "Rain on the way. Skip watering outdoor plants today.";
  return w.daytime
    ? "Calm weather today. A good time to check your soil."
    : "A calm evening. A good time to check your soil.";
}
