// Live readings for one pot (soil moisture) and its zone (temperature, humidity, light).
import { useEffect, useState } from "react";
import { getApiUrl } from "../config";
import { mockReading, useMockData } from "../mock";

// Any value is null when the backend has nothing for it yet.
export type Reading = {
  soil: number | null; // % (vessel sensor)
  soilTemp: number | null; // °C (vessel sensor, null when its temperature probe is missing)
  temp: number | null; // °C (zone)
  humidity: number | null; // % (zone)
  lux: number | null; // lux (zone)
  at: Date;
};

// Readings are looked up by sensor MAC address, not by vessel/zone id.
//   GET /api/vessels/getData/sensor/{mac} -> { valTimestamp, soilTemperature, rawMoisture, moisturePercent }
//   GET /api/zones/getData/sensor/{mac}   -> { valTimestamp, ambientTemperature, ambientHumidity, lux }
const VESSEL_PATH = "/api/vessels/getData/sensor";
const ZONE_PATH = "/api/zones/getData/sensor";

// The backend sends local timestamps like "2026-10-14T01:35:34.123456" (microseconds, no zone).
// Some JS engines cannot parse more than 3 fractional digits, so trim to milliseconds.
const parseTs = (v: any): Date => {
  const d = new Date(
    typeof v === "string" ? v.replace(/(\.\d{3})\d+/, "$1") : v,
  );
  return isNaN(d.getTime()) ? new Date(0) : d;
};

async function getNewest(path: string, mac: string): Promise<any | null> {
  try {
    const res = await fetch(`${getApiUrl()}${path}/${encodeURIComponent(mac)}`);
    if (!res.ok) return null;
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    const rows: any[] = Array.isArray(data) ? data : data ? [data] : [];
    if (!rows.length) return null;
    return rows.reduce((a, b) =>
      parseTs(b.valTimestamp).getTime() > parseTs(a.valTimestamp).getTime()
        ? b
        : a,
    );
  } catch {
    return null; // backend unreachable: keep showing the last reading
  }
}

// The board reports -127 when the soil temperature probe is not connected.
const validSoilTemp = (c: unknown): number | null =>
  typeof c === "number" && Number.isFinite(c) && c > -100 ? c : null;

// A value stays null when that sensor is not paired or has not reported yet.
async function fetchLatest(
  vesselSensorId?: string,
  zoneSensorId?: string,
): Promise<Reading | null> {
  const [soil, zone] = await Promise.all([
    vesselSensorId ? getNewest(VESSEL_PATH, vesselSensorId) : null,
    zoneSensorId ? getNewest(ZONE_PATH, zoneSensorId) : null,
  ]);
  if (!soil && !zone) return null;
  const when = [soil?.valTimestamp, zone?.valTimestamp]
    .filter(Boolean)
    .map((x) => parseTs(x))
    .sort((a, b) => b.getTime() - a.getTime())[0];
  return {
    soil: soil?.moisturePercent ?? null,
    soilTemp: validSoilTemp(soil?.soilTemperature),
    temp: zone?.ambientTemperature ?? null,
    humidity: zone?.ambientHumidity ?? null,
    lux: zone?.lux ?? null,
    at: when ?? new Date(),
  };
}

export function useReadings(opts: {
  vesselSensorId?: string; // MAC of the pot's soil sensor
  zoneSensorId?: string; // MAC of the zone's room sensor
}) {
  const { vesselSensorId, zoneSensorId } = opts;
  const mock = useMockData(); // made-up readings, never fetched from or sent to the backend
  const [state, setState] = useState<{
    cur: Reading | null;
    prev: Reading | null;
  }>({ cur: null, prev: null });

  // The garden loads from storage after the first render, so the sensor IDs can arrive late
  // and must be tracked, not decided once. With no sensor there is nothing to read.
  useEffect(() => {
    setState({ cur: null, prev: null });
    if (!vesselSensorId && !zoneSensorId) return;
    let alive = true;
    const tick = async () => {
      const next = mock
        ? mockReading(vesselSensorId, zoneSensorId)
        : await fetchLatest(vesselSensorId, zoneSensorId);
      if (!alive) return;
      setState((s) => (next ? { cur: next, prev: s.cur } : s));
    };
    const id = setInterval(tick, 5000);
    tick();
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [vesselSensorId, zoneSensorId, mock]);

  return state; // { cur, prev } (cur is null until the first real reading)
}
