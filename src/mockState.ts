// Pure per-user mock-sensor state engine (no native imports so `node --test` can run directly).

export interface MockStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export type SoilState = { moisture: number; soilTemp: number };
export type RoomState = { temp: number; humidity: number; lux: number };
export type MockGardenZoneLike = {
  id: string;
  sensorId?: string;
  vessels: { id: string; sensorId?: string }[];
};

const KEY_PREFIX = "floracle_mock_data_v1_";
export const MOCK_SENSOR_PREFIX = "mock-";

// SecureStore keys must only contain alphanumeric characters, ".", "-", and "_".
export function mockStorageKey(userId: string): string {
  const safe = userId.trim().replace(/[^A-Za-z0-9._-]/g, "_");
  return `${KEY_PREFIX}${safe}`;
}

export const isMockSensorId = (id?: string) => !!id && id.startsWith(MOCK_SENSOR_PREFIX);

export function withMockSensors<
  V extends { id: string; sensorId?: string },
  Z extends { id: string; sensorId?: string; vessels: V[] },
>(zones: Z[]): Z[] {
  return zones.map((z) => ({
    ...z,
    sensorId: z.sensorId ?? `${MOCK_SENSOR_PREFIX}zone-${z.id}`,
    vessels: z.vessels.map((v) => ({
      ...v,
      sensorId: v.sensorId ?? `${MOCK_SENSOR_PREFIX}vessel-${v.id}`,
    })),
  }));
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

export function createMockStore(storage: MockStorage, isDev: () => boolean) {
  let mockOn = false;
  let activeUserId: string | null = null;
  let loadSeq = 0;
  const listeners = new Set<() => void>();
  const soil = new Map<string, SoilState>();
  const room = new Map<string, RoomState>();

  const emit = () => listeners.forEach((l) => l());

  const clearReadings = () => {
    soil.clear();
    room.clear();
  };

  function isMockData() {
    return mockOn;
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function reset() {
    loadSeq++;
    const changed = mockOn || activeUserId !== null || soil.size > 0 || room.size > 0;
    mockOn = false;
    activeUserId = null;
    clearReadings();
    if (changed) emit();
  }

  async function loadForUser(userId?: string | null): Promise<void> {
    const seq = ++loadSeq;
    const normalized = userId?.trim() || null;

    // Immediately drop previous user's mock toggle & simulated readings before async storage resolves.
    if (activeUserId !== normalized || !normalized) {
      mockOn = false;
      activeUserId = normalized;
      clearReadings();
      emit();
    }

    if (!normalized || !isDev()) {
      return;
    }

    let stored: string | null = null;
    try {
      stored = await storage.getItem(mockStorageKey(normalized));
    } catch {
      stored = null;
    }

    // Ignore stale reads if another account signed in or signed out meanwhile.
    if (seq !== loadSeq || activeUserId !== normalized) return;

    const next = isDev() && stored === "1";
    if (next !== mockOn) {
      mockOn = next;
      if (!next) clearReadings();
      emit();
    }
  }

  function setEnabled(on: boolean, explicitUserId?: string | null) {
    const targetUser = (explicitUserId ?? activeUserId)?.trim() || null;
    const next = !!on && isDev() && targetUser !== null;
    if (next === mockOn && targetUser === activeUserId) return;

    activeUserId = targetUser;
    mockOn = next;
    if (!next) clearReadings();
    emit();

    if (targetUser) {
      storage.setItem(mockStorageKey(targetUser), next ? "1" : "0").catch(() => {});
    }
  }

  function nextSoil(id: string): SoilState {
    const s = soil.get(id) ?? { moisture: rand(45, 75), soilTemp: rand(19, 24) };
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

  function nextReading(vesselSensorId?: string, zoneSensorId?: string) {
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

  return {
    isMockData,
    subscribe,
    reset,
    loadForUser,
    setEnabled,
    nextReading,
    getActiveUserId: () => activeUserId,
  };
}
