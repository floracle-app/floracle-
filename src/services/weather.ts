// Today's weather for a zip code, from GET /api/weather?zip=… (the backend asks Open-Meteo).
// The last reply is saved on the phone: for an hour it is reused with no network call,
// and after that it is still shown when the backend can't be reached.
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Ionicons } from "@expo/vector-icons";
import { getApiUrl } from "../config";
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

// The app shows °F (Settings > Units).
export const toF = (c: number) => Math.round((c * 9) / 5 + 32);

export type WeatherKind = "clear" | "cloudy" | "fog" | "rain" | "snow" | "storm";

// WMO weather codes, as Open-Meteo uses them.
// https://open-meteo.com/en/docs (section "WMO Weather interpretation codes")
export function weatherKind(code: number): WeatherKind {
  if (code <= 1) return "clear"; // 0 clear, 1 mainly clear
  if (code <= 3) return "cloudy"; // 2 partly cloudy, 3 overcast
  if (code === 45 || code === 48) return "fog";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm"; // 95–99 thunderstorm
  return "rain"; // 51–67 drizzle and rain, 80–82 showers
}

const LABEL: Record<WeatherKind, string> = {
  clear: "Clear",
  cloudy: "Cloudy",
  fog: "Fog",
  rain: "Rain",
  snow: "Snow",
  storm: "Storm",
};

type IconName = keyof typeof Ionicons.glyphMap;

// Short label and an Ionicons name for a weather code. Clear and partly cloudy skies
// get a moon at night.
export function describeWeather(
  code: number,
  daytime = true,
): { kind: WeatherKind; label: string; icon: IconName } {
  const kind = weatherKind(code);
  let icon: IconName;
  switch (kind) {
    case "clear":
      icon = daytime ? "sunny-outline" : "moon-outline";
      break;
    case "cloudy":
      icon =
        code === 3
          ? "cloudy-outline"
          : daytime
            ? "partly-sunny-outline"
            : "cloudy-night-outline";
      break;
    case "fog":
      icon = "reorder-three-outline"; // Ionicons has no fog icon; three lines read as haze
      break;
    case "rain":
      icon = "rainy-outline";
      break;
    case "snow":
      icon = "snow-outline";
      break;
    case "storm":
      icon = "thunderstorm-outline";
      break;
  }
  return { kind, label: LABEL[kind], icon };
}
