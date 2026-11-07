// What the user has created so far: zones and the pots (vessels) inside them.
// Persisted to AsyncStorage so data survives logout and app restarts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from "react";
import type { Plant } from "../Components/WizardContext";

export type PotSize = "small" | "medium" | "large";

export type GardenVessel = {
  id: string;
  serverId?: string;
  plantId?: string;       // backend UUID; absent on vessels saved before this field existed
  sensorId?: string;      // MAC of the soil sensor paired over BLE; absent if none was paired
  nickname: string;
  plantName: string;
  species: string;
  photoUrl: string | null;
  size: PotSize;
};

export type GardenZone = {
  id: string;
  serverId?: string;
  sensorId?: string;      // MAC of the room sensor (temperature, humidity, light); the backend does not link it to the zone
  name: string;
  vessels: GardenVessel[];
};

const STORAGE_KEY = 'floracle_garden_v1';

let zones: GardenZone[] = [];
let pendingZone: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const same = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();
let counter = 0;
const uid = (p: string) => `${p}-${Date.now()}-${counter++}`;

// ── Persistence ──────────────────────────────────────────────────────────────

async function persist() {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(zones));
  } catch {}
}

// Load from storage on first module import. Fires-and-forgets; any component
// subscribed via useSyncExternalStore will re-render when the data arrives.
(async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      zones = JSON.parse(raw) as GardenZone[];
      emit();
    }
  } catch {}
})();

// ── Mutations ────────────────────────────────────────────────────────────────

export const findZone = (name: string) => zones.find((z) => same(z.name, name));

export function addToGarden(a: {
  zoneName: string;
  zoneServerId?: string;
  zoneSensorId?: string;
  vesselServerId?: string;
  vesselSensorId?: string;
  vesselName: string;
  plant: Plant;
  size: PotSize;
}) {
  const vessel: GardenVessel = {
    id: uid("v"),
    serverId: a.vesselServerId,
    plantId: a.plant.id,
    sensorId: a.vesselSensorId,
    nickname: a.vesselName.trim() || a.plant.common_name,
    plantName: a.plant.common_name,
    species: a.plant.species,
    photoUrl: a.plant.photo_url,
    size: a.size,
  };
  const existing = findZone(a.zoneName);
  zones = existing
    ? zones.map((z) =>
        z === existing
          ? {
              ...z,
              serverId: z.serverId ?? a.zoneServerId,
              sensorId: z.sensorId ?? a.zoneSensorId, // never replace a sensor the zone already has
              vessels: [...z.vessels, vessel],
            }
          : z,
      )
    : [
        ...zones,
        {
          id: uid("z"),
          serverId: a.zoneServerId,
          sensorId: a.zoneSensorId,
          name: a.zoneName.trim(),
          vessels: [vessel],
        },
      ];
  emit();
  persist();
}

export const getPendingZone = () => pendingZone;
export const setPendingZone = (name: string | null) => { pendingZone = name; };
export const clearPendingZone = () => { pendingZone = null; };

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => { listeners.delete(l); };
};
export const useZones = () => useSyncExternalStore(subscribe, () => zones);

// A paired sensor and what it measures, for the Sensor devices screens.
export type GardenSensor = {
  sensorId: string;
  kind: "vessel" | "zone";
  title: string;    // vessel nickname or zone name
  subtitle: string; // "Plant sensor in Kitchen" or "Room sensor"
};

export function listSensors(all: GardenZone[]): GardenSensor[] {
  return all.flatMap((z) => [
    ...(z.sensorId
      ? [{ sensorId: z.sensorId, kind: "zone" as const, title: z.name, subtitle: "Room sensor" }]
      : []),
    ...z.vessels.flatMap((v) =>
      v.sensorId
        ? [{
            sensorId: v.sensorId,
            kind: "vessel" as const,
            title: v.nickname,
            subtitle: `Plant sensor in ${z.name}`,
          }]
        : [],
    ),
  ]);
}
