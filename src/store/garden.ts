// The signed-in user's zones and the pots (vessels) inside them.
// The backend is the source of truth: loadGarden() fetches it after sign-in.
// A copy is kept on the phone per user, so the garden shows instantly and works offline.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from "react";
import { fetchPlantById } from "../Components/searchPlants";
import type { Plant } from "../Components/WizardContext";
import { getApiUrl } from "../config";
import { isMockData, isMockSensorId, subscribeMockData, withMockSensors } from "../mock";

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

// One key per user. The old shared key 'floracle_garden_v1' is no longer read:
// it mixed every account that signed in on this phone.
const storageKey = (userId: string) => `floracle_garden_v1:${userId}`;

let zones: GardenZone[] = [];
let owner: string | null = null; // user the garden in memory belongs to
let loadRun = 0;                 // bumped on every load/reset, so a stale load never lands
let pendingZone: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const same = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();
let counter = 0;
const uid = (p: string) => `${p}-${Date.now()}-${counter++}`;

// ── Persistence ──────────────────────────────────────────────────────────────

async function persist() {
  if (!owner) return;
  try {
    await AsyncStorage.setItem(storageKey(owner), JSON.stringify(zones));
  } catch {}
}

// ── Backend sync ─────────────────────────────────────────────────────────────

type ServerZone = { id: string; name: string; sensor?: { id: string } | null };
type ServerVessel = {
  id: string;
  plantId?: string | null;
  vesselLabel?: string | null;
  vesselSize?: number | null; // pot diameter in inches
  photoUrl?: string | null;
  sensor?: { id: string } | null;
};

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${getApiUrl()}${path}`);
  if (!res.ok) throw new Error(`${path} failed (${res.status})`);
  return res.json();
}

const sizeFromInches = (n?: number | null): PotSize =>
  !n ? "medium" : n <= 5 ? "small" : n <= 10 ? "medium" : "large";

// A vessel that exists on the backend but not on this phone (new device, reinstall).
async function vesselFromServer(v: ServerVessel): Promise<GardenVessel> {
  let plant: Plant | null = null;
  if (v.plantId) {
    try {
      plant = await fetchPlantById(v.plantId, new AbortController().signal);
    } catch {}
  }
  return {
    id: uid("v"),
    serverId: v.id,
    plantId: v.plantId ?? undefined,
    sensorId: v.sensor?.id ?? undefined,
    nickname: v.vesselLabel || plant?.common_name || "Pot",
    plantName: plant?.common_name ?? "Unknown plant",
    species: plant?.species ?? "",
    photoUrl: v.photoUrl ?? plant?.photo_url ?? null,
    size: sizeFromInches(v.vesselSize),
  };
}

// Backend zones and vessels win. Details only the phone knows (plant name, photo,
// room sensor) are kept from the local copy. Items never saved to the backend
// (no serverId) are kept; items whose serverId is gone from the backend are dropped.
// A sensor belongs to one pot or zone. Reusing it elsewhere moves it on the backend, so an
// older local copy that still lists it loses it (see keepSensor).
async function mergeWithServer(local: GardenZone[], userId: string): Promise<GardenZone[]> {
  const remoteZones = await getJson<ServerZone[]>(`/api/zones/user/${userId}`);
  const zoneSensorOwner = new Map<string, string>(); // sensor ID -> server zone ID
  const vesselSensorOwner = new Map<string, string>(); // sensor ID -> server vessel ID
  const merged = await Promise.all(
    remoteZones.map(async (rz) => {
      if (rz.sensor?.id) zoneSensorOwner.set(rz.sensor.id, rz.id);
      const lz =
        local.find((z) => z.serverId === rz.id) ??
        local.find((z) => !z.serverId && same(z.name, rz.name));
      const remoteVessels = await getJson<ServerVessel[]>(`/api/vessels/zone/${rz.id}`);
      const vessels = await Promise.all(
        remoteVessels.map(async (rv) => {
          if (rv.sensor?.id) vesselSensorOwner.set(rv.sensor.id, rv.id);
          const lv = lz?.vessels.find((v) => v.serverId === rv.id);
          return lv
            ? { ...lv, plantId: lv.plantId ?? rv.plantId ?? undefined, sensorId: rv.sensor?.id ?? lv.sensorId }
            : vesselFromServer(rv);
        }),
      );
      return {
        id: lz?.id ?? uid("z"),
        serverId: rz.id,
        sensorId: rz.sensor?.id ?? lz?.sensorId,
        name: rz.name,
        vessels: [...vessels, ...(lz?.vessels.filter((v) => !v.serverId) ?? [])],
      };
    }),
  );
  const used = new Set(merged.map((z) => z.id));
  const localOnly = local.filter((z) => !z.serverId && !used.has(z.id));
  // The backend says who owns each sensor. A local copy keeps a sensor the backend does not know
  // about (a pairing that never reached it), but not one the backend gave to something else.
  const keepSensor = (owner: Map<string, string>, sensorId?: string, serverId?: string) =>
    sensorId && owner.has(sensorId) && owner.get(sensorId) !== serverId ? undefined : sensorId;
  return [...merged, ...localOnly].map((z) => ({
    ...z,
    sensorId: keepSensor(zoneSensorOwner, z.sensorId, z.serverId),
    vessels: z.vessels.map((v) => ({
      ...v,
      sensorId: keepSensor(vesselSensorOwner, v.sensorId, v.serverId),
    })),
  }));
}

// Call right after sign-in. Shows this user's phone copy at once, then replaces it
// with the backend's version. Offline: the phone copy stays.
export async function loadGarden(userId: string) {
  const run = ++loadRun;
  owner = userId;
  zones = [];
  emit();
  try {
    const raw = await AsyncStorage.getItem(storageKey(userId));
    if (run !== loadRun) return;
    if (raw) {
      zones = JSON.parse(raw) as GardenZone[];
      emit();
    }
  } catch {}
  try {
    const merged = await mergeWithServer(zones, userId);
    if (run !== loadRun) return;
    zones = merged;
    emit();
    persist();
  } catch (e) {
    console.warn("Garden sync failed, showing the copy on this phone:", String(e));
  }
}

// Call on sign-out, so the next account starts from its own garden.
export function resetGarden() {
  loadRun++;
  owner = null;
  zones = [];
  pendingZone = null;
  emit();
}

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
  photoUrl?: string | null; // the user's own photo, if they scanned the plant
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
    photoUrl: a.photoUrl ?? a.plant.photo_url,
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

// Saves a zone with no plants on the backend and adds it to the garden. Plants can be added
// to it later from the dashboard. Throws if the name is taken or the backend refuses.
export async function createEmptyZone(a: { userId: string; name: string; sensorId?: string }) {
  const name = a.name.trim();
  if (findZone(name)) throw new Error("You already have a zone with that name.");
  const res = await fetch(`${getApiUrl()}/api/zones/create`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: a.userId, name, sensorId: a.sensorId }),
  });
  if (!res.ok) throw new Error(`The zone was not saved (${res.status}).`);
  const saved = await res.json().catch(() => null);
  if (!saved?.id) throw new Error("The zone was not saved.");
  zones = [
    ...zones,
    { id: uid("z"), serverId: String(saved.id), sensorId: a.sensorId, name, vessels: [] },
  ];
  emit();
  persist();
}

// Moves a pot to another zone, on the backend first when the pot is saved there. The pot keeps
// its own sensor. Throws if the backend refuses or the target zone was never saved to it.
export async function moveVessel(vesselId: string, targetZoneId: string) {
  const from = zones.find((z) => z.vessels.some((v) => v.id === vesselId));
  const vessel = from?.vessels.find((v) => v.id === vesselId);
  const target = zones.find((z) => z.id === targetZoneId);
  if (!from || !vessel || !target) throw new Error("That plant or zone no longer exists.");
  if (from.id === target.id) return;
  if (vessel.serverId) {
    if (!target.serverId) throw new Error("That zone has not been saved yet.");
    const res = await fetch(`${getApiUrl()}/api/vessels/${vessel.serverId}/zone`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ zoneId: target.serverId }),
    });
    if (!res.ok) throw new Error(`The plant was not moved (${res.status}).`);
  }
  zones = zones.map((z) =>
    z.id === from.id
      ? { ...z, vessels: z.vessels.filter((v) => v.id !== vesselId) }
      : z.id === target.id
        ? { ...z, vessels: [...z.vessels, vessel] }
        : z,
  );
  emit();
  persist();
}

// The user whose garden is loaded. Calls that act on one of their pots send it as
// ?userId=, so the backend can check the pot is theirs.
export const getGardenOwner = () => owner;

// Deletes a pot: on the backend first when it is saved there, then from this phone's copy.
// A pot that was never saved to the backend (no serverId) is only removed from the phone.
export async function deleteVessel(vesselId: string) {
  const vessel = zones.flatMap((z) => z.vessels).find((v) => v.id === vesselId);
  if (!vessel) throw new Error("That plant no longer exists.");
  if (vessel.serverId) {
    if (!owner) throw new Error("You are not signed in.");
    const res = await fetch(
        `${getApiUrl()}/api/vessels/${vessel.serverId}?userId=${encodeURIComponent(owner)}`,
        { method: "DELETE" },
    );
    // 404 means the backend no longer has it for this user, so still clear it from the phone.
    if (!res.ok && res.status !== 404) {
      throw new Error(`The plant was not deleted (${res.status}).`);
    }
  }
  zones = zones.map((z) => ({ ...z, vessels: z.vessels.filter((v) => v.id !== vesselId) }));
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
// With mock data on (see mock.ts), screens see a pretend sensor on every plant and zone
// without one. Only what screens read changes; the saved garden and backend calls never see it.
let mockView: { src: GardenZone[]; out: GardenZone[] } | null = null;
const zonesForScreens = () => {
  if (!isMockData()) return zones;
  if (mockView?.src !== zones) mockView = { src: zones, out: withMockSensors(zones) };
  return mockView.out;
};
const subscribeAll = (l: () => void) => {
  const a = subscribe(l);
  const b = subscribeMockData(l);
  return () => { a(); b(); };
};
export const useZones = () => useSyncExternalStore(subscribeAll, zonesForScreens);

// A paired sensor and what it measures, for the Sensor devices screens.
export type GardenSensor = {
  sensorId: string;
  kind: "vessel" | "zone";
  title: string;    // vessel nickname or zone name
  subtitle: string; // "Plant sensor in Kitchen" or "Room sensor"
};

// A sensor is one physical device, so it is listed once even if the garden holds it twice
// (for example a pot saved on the backend and a leftover local copy of the same pot).
export function listSensors(all: GardenZone[]): GardenSensor[] {
  const seen = new Set<string>();
  // Pretend sensors from mock data are not devices, so they have no Sensor devices page.
  return listSensorEntries(all).filter(
    (x) => !isMockSensorId(x.sensorId) && !seen.has(x.sensorId) && seen.add(x.sensorId),
  );
}

function listSensorEntries(all: GardenZone[]): GardenSensor[] {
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
