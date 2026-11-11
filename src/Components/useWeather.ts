// Today's weather for the signed-in user's zip code (see services/weather.ts).
// No zip code (an older session) = no weather and no network call.
import { useEffect, useState } from "react";
import { getCurrentZipcode } from "../auth";
import { getWeather } from "../services/weather";
import type { Weather } from "../types/api";

export function useWeather() {
  const zip = getCurrentZipcode();
  const [data, setData] = useState<Weather | null>(null);
  const [loading, setLoading] = useState(!!zip);
  const [stale, setStale] = useState(false);

  useEffect(() => {
    if (!zip) {
      setData(null);
      setStale(false);
      setLoading(false);
      return;
    }
    let live = true;
    setLoading(true);
    getWeather(zip).then((r) => {
      if (!live) return;
      setData(r?.data ?? null);
      setStale(r?.stale ?? false);
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [zip]);

  return { data, loading, stale };
}
