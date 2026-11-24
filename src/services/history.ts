import { getApiUrl } from "../config";

export type HistoryReading = {
  timestamp: string; // local date-time from the server, e.g. "2026-11-24T10:21:59.806"
  moisturePercent: number | null;
  rawMoisture: number | null;
  soilTemperature: number | null;
};

// TEMPORARY: set to false before committing. Draws made-up readings instead of calling the server.
const USE_FAKE_DATA = false;

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const localIso = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
};

// Soil that dries about 0.9 points an hour and gets "watered" (+42) when it falls under 20%.
function fakeHistory(days: number): HistoryReading[] {
  const out: HistoryReading[] = [];
  const step = 10 * 60 * 1000;
  const now = Date.now();
  let v = 58;
  for (let t = now - days * 86400000; t <= now; t += step) {
    v -= (0.9 * step) / 3600000;
    if (v < 20) v += 42;
    const noisy = Math.round(v + (Math.random() - 0.5) * 1.5);
    out.push({
      timestamp: localIso(t),
      moisturePercent: noisy,
      rawMoisture: 0,
      soilTemperature: 22,
    });
  }
  return out;
}

// vesselId is the backend id (GardenVessel.serverId), not the app's local "v-..." id.
// The server returns the last `days` days, or every reading it has if that window is empty.
export async function fetchHistory(
  vesselId: string,
  days: number,
): Promise<HistoryReading[]> {
  if (USE_FAKE_DATA) return fakeHistory(days);
  const res = await fetch(
    `${getApiUrl()}/api/vessels/${vesselId}/history?days=${days}`,
  );
  if (!res.ok) throw new Error(`Could not load the history (${res.status})`);
  return res.json();
}
