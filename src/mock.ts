// Mock sensor data: a switch (Settings > Mock sensor data, development builds only) that makes
// the app show made-up readings instead of asking the backend. Nothing is sent to the backend.
// While it is on, every plant and zone without a paired sensor gets a pretend one, so all the
// reading screens fill in. The setting is saved on the device, like the session.
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import type { GardenZone } from "./store/garden";

const KEY = "floracle_mock_data_v1";
const PREFIX = "mock-";

let mockOn = false;
const listeners = new Set<() => void>();

export const isMockData = () => mockOn;
export const isMockSensorId = (id?: string) => !!id && id.startsWith(PREFIX);

export const subscribeMockData = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const useMockData = () => useSyncExternalStore(subscribeMockData, isMockData);

export function setMockData(on: boolean) {
  if (on === mockOn) return;
  mockOn = on;
  listeners.forEach((l) => l());
  const value = on ? "1" : "0";
  try {
    if (Platform.OS === "web") localStorage.setItem(KEY, value);
    else SecureStore.setItemAsync(KEY, value).catch(() => {});
  } catch {
    // Not saved: it resets to off on the next launch.
  }
}

// Read once at startup, before any screen renders.
export async function loadMockSetting(): Promise<void> {
  try {
    const v =
      Platform.OS === "web" ? localStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    mockOn = __DEV__ && v === "1";
  } catch {
    mockOn = false;
  }
}

// The garden with a pretend sensor on every plant and zone that has none.
export function withMockSensors(zones: GardenZone[]): GardenZone[] {
  return zones.map((z) => ({
    ...z,
    sensorId: z.sensorId ?? `${PREFIX}zone-${z.id}`,
    vessels: z.vessels.map((v) => ({ ...v, sensorId: v.sensorId ?? `${PREFIX}vessel-${v.id}` })),
  }));
}

// ---- Made-up readings ----
// Each sensor keeps its own values and moves them a little on every tick (a random walk), so
// numbers drift like real ones instead of jumping around, and stay the same across screens.

type SoilState = { moisture: number; soilTemp: number };
type RoomState = { temp: number; humidity: number; lux: number };
const soil = new Map<string, SoilState>();
const room = new Map<string, RoomState>();

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

function nextSoil(id: string): SoilState {
  const s = soil.get(id) ?? { moisture: rand(45, 75), soilTemp: rand(19, 24) };
  // Dries out slowly; once it is dry, it gets "watered" back up.
  let moisture = s.moisture - rand(0.2, 0.8);
  if (moisture < 20) moisture = rand(70, 85);
  const next = {
    moisture: clamp(moisture, 0, 100),
    soilTemp: clamp(s.soilTemp + rand(-0.15, 0.15), 16, 28),
  };
  soil.set(id, next);
  return next;
}

function nextRoom(id: string): RoomState {
  const r = room.get(id) ?? { temp: rand(19, 25), humidity: rand(40, 60), lux: rand(800, 6000) };
  const next = {
    temp: clamp(r.temp + rand(-0.3, 0.3), 14, 32),
    humidity: clamp(r.humidity + rand(-1.5, 1.5), 20, 90),
    lux: clamp(r.lux * rand(0.9, 1.1) + rand(-100, 100), 50, 20000),
  };
  room.set(id, next);
  return next;
}

// Same shape as a real reading in useReadings. A value is null when that sensor isn't there.
export function mockReading(vesselSensorId?: string, zoneSensorId?: string) {
  const s = vesselSensorId ? nextSoil(vesselSensorId) : null;
  const r = zoneSensorId ? nextRoom(zoneSensorId) : null;
  return {
    soil: s ? Math.round(s.moisture) : null,
    soilTemp: s ? round1(s.soilTemp) : null,
    temp: r ? round1(r.temp) : null,
    humidity: r ? Math.round(r.humidity) : null,
    lux: r ? Math.round(r.lux) : null,
    at: new Date(),
  };
}
