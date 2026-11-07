// Live readings for one pot (soil moisture) and its zone (temperature, humidity, light).
import { useEffect, useState } from "react";
import { getApiUrl } from "../config";

// Any value is null when the backend has nothing for it yet.
export type Reading = {
  soil: number | null; // % (vessel sensor)
  temp: number | null; // °C (zone)
  humidity: number | null; // % (zone)
  lux: number | null; // lux (zone)
  at: Date;
};

const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));
const wobble = (n: number, step: number, lo: number, hi: number) =>
  clamp(n + (Math.random() * 2 - 1) * step, lo, hi);

function mockNext(r: Reading): Reading {
  return {
    soil: Math.round(wobble(r.soil ?? 50, 2, 5, 95)),
    temp: Math.round(wobble(r.temp ?? 22, 0.3, 10, 35) * 10) / 10,
    humidity: Math.round(wobble(r.humidity ?? 50, 1, 20, 90)),
    lux: Math.round(wobble(r.lux ?? 8000, 400, 500, 40000) / 10) * 10,
    at: new Date(),
  };
}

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
    temp: zone?.ambientTemperature ?? null,
    humidity: zone?.ambientHumidity ?? null,
    lux: zone?.lux ?? null,
    at: when ?? new Date(),
  };
}

export function useReadings(opts: {
  vesselSensorId?: string; // MAC of the pot's soil sensor
  zoneSensorId?: string; // MAC of the zone's room sensor
  seed: { soil: number; temp: number; humidity: number; lux: number };
}) {
  const { vesselSensorId, zoneSensorId } = opts;
  // A pot with no sensor at all shows simulated readings. The garden loads from storage after
  // the first render, so the sensor IDs can arrive late and must be tracked, not decided once.
  const mock = !vesselSensorId && !zoneSensorId;
  const [state, setState] = useState<{
    cur: Reading | null;
    prev: Reading | null;
  }>(() => ({
    cur: mock ? { ...opts.seed, at: new Date() } : null,
    prev: null,
  }));

  useEffect(() => {
    let alive = true;
    setState({ cur: mock ? { ...opts.seed, at: new Date() } : null, prev: null });
    const tick = async () => {
      const next = mock ? null : await fetchLatest(vesselSensorId, zoneSensorId);
      if (!alive) return;
      setState((s) => {
        if (mock) return s.cur ? { cur: mockNext(s.cur), prev: s.cur } : s;
        return next ? { cur: next, prev: s.cur } : s;
      });
    };
    const id = setInterval(tick, mock ? 2000 : 5000);
    tick();
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [mock, vesselSensorId, zoneSensorId]);

  return state; // { cur, prev } (cur is null until the first real reading)
}
