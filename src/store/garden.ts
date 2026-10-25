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
  nickname: string;
  plantName: string;
  species: string;
  photoUrl: string | null;
  size: PotSize;
};

export type GardenZone = {
  id: string;
  serverId?: string;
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
  vesselServerId?: string;
  vesselName: string;
  plant: Plant;
  size: PotSize;
}) {
  const vessel: GardenVessel = {
    id: uid("v"),
    serverId: a.vesselServerId,
    plantId: a.plant.id,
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
              vessels: [...z.vessels, vessel],
            }
          : z,
      )
    : [
        ...zones,
        {
          id: uid("z"),
          serverId: a.zoneServerId,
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
