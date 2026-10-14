// What the user has created so far: zones and the pots (vessels) inside them.
// Lives in memory (like auth.ts), so it resets when the app reloads.
// Later this can be filled from GET /api/zones/user/{id} and /api/vessels/zone/{id}.
import { useSyncExternalStore } from "react";
import type { Plant } from "../Components/WizardContext";

export type PotSize = "small" | "medium" | "large";

export type GardenVessel = {
  id: string;
  serverId?: string; // backend vessel id, once saved for real
  nickname: string; // the name the user gave the pot
  plantName: string; // catalog common name, e.g. "Spider plant"
  species: string;
  photoUrl: string | null;
  size: PotSize;
};

export type GardenZone = {
  id: string; // local id
  serverId?: string; // backend id, once the zone has been saved for real
  name: string;
  vessels: GardenVessel[];
};

let zones: GardenZone[] = [];
let pendingZone: string | null = null; // zone chosen on the dashboard "+" sheet
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const same = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();
let counter = 0;
const uid = (p: string) => `${p}-${Date.now()}-${counter++}`;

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
}

export const getPendingZone = () => pendingZone;
export const setPendingZone = (name: string | null) => {
  pendingZone = name;
};
export const clearPendingZone = () => {
  pendingZone = null;
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const useZones = () => useSyncExternalStore(subscribe, () => zones);
