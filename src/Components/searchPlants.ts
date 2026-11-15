import { getApiUrl } from "../config";
import type { Plant } from "./WizardContext";

// Raw shape the backend sends back — camelCase, numbers can be null.
export type BackendPlant = {
  id: string;
  commonName: string;
  species: string;
  lightMin: number | null;
  lightMax: number | null;
  moistureMin: number | null;
  moistureMax: number | null;
  humidityMin: number | null;
  humidityMax: number | null;
  tempMin: number | null;
  tempMax: number | null;
  defaultPhotoUrl: string | null;
};

// Translate one backend item into the Plant shape the wizard already uses.
export function toPlant(b: BackendPlant): Plant {
  return {
    id: b.id,
    species: b.species,
    common_name: b.commonName,
    category: "",
    photo_url: b.defaultPhotoUrl,
    photo_credit: null,
    min_soil_moist: b.moistureMin ?? 0,
    max_soil_moist: b.moistureMax ?? 100,
    min_temp: b.tempMin ?? 0,
    max_temp: b.tempMax ?? 40,
    min_light_lux: b.lightMin ?? 0,
    max_light_lux: b.lightMax ?? 50000,
  };
}

// In-memory cache: key = lowercase trimmed query, value = results.
// Lives for the lifetime of the JS runtime (cleared on full reload).
const cache = new Map<string, Plant[]>();

// Per-id cache: null means the backend returned 404.
const idCache = new Map<string, Plant | null>();

/**
 * Fetch a single plant by its backend UUID.
 * Returns null when the backend returns 404 (unknown id).
 * Other failures throw so callers can distinguish "not found" from "network error".
 */
export async function fetchPlantById(
  id: string,
  signal: AbortSignal,
): Promise<Plant | null> {
  if (idCache.has(id)) return idCache.get(id)!;

  const res = await fetch(`${getApiUrl()}/api/plants/${encodeURIComponent(id)}`, { signal });
  if (res.status === 404) {
    idCache.set(id, null);
    return null;
  }
  if (!res.ok) throw new Error(`Plant fetch failed (${res.status})`);

  const raw: BackendPlant = await res.json();
  const plant = toPlant(raw);
  idCache.set(id, plant);
  return plant;
}

/**
 * Fetch plants matching `query` from the backend.
 * Pass an AbortSignal so the caller can cancel an in-flight request when the
 * user keeps typing — the promise will reject with an AbortError in that case.
 */
export async function fetchPlants(
  query: string,
  signal: AbortSignal,
): Promise<Plant[]> {
  const key = query.trim().toLowerCase();
  if (cache.has(key)) return cache.get(key)!;

  const res = await fetch(
    `${getApiUrl()}/api/plants/search?q=${encodeURIComponent(key)}`,
    { signal },
  );
  if (!res.ok) throw new Error(`Search failed (${res.status})`);

  const raw: BackendPlant[] = await res.json();
  const plants = raw.map(toPlant);
  cache.set(key, plants);
  return plants;
}

// ── Open Plantbook wider catalog ──────────────────────────────────────────────

export type PlantbookCandidate = {
  name: string;
  pid: string;
  category: string;
};

const widerCache = new Map<string, PlantbookCandidate[]>();

export async function searchWiderCatalog(
  query: string,
  signal: AbortSignal,
): Promise<PlantbookCandidate[]> {
  const key = query.trim().toLowerCase();
  if (widerCache.has(key)) return widerCache.get(key)!;

  const res = await fetch(
    `${getApiUrl()}/api/plant-lookup/search?q=${encodeURIComponent(key)}`,
    { signal },
  );
  if (!res.ok) throw new Error(`Wider search failed (${res.status})`);

  const data: PlantbookCandidate[] = await res.json();
  widerCache.set(key, data);
  return data;
}

const fromLookupCache = new Map<string, Plant>();

export async function importFromLookup(
  pid: string,
  signal: AbortSignal,
): Promise<Plant> {
  if (fromLookupCache.has(pid)) return fromLookupCache.get(pid)!;

  const res = await fetch(
    `${getApiUrl()}/api/plants/from-lookup/${encodeURIComponent(pid)}`,
    { method: "POST", signal },
  );
  if (!res.ok) throw new Error(`Import failed (${res.status})`);

  const raw: BackendPlant = await res.json();
  const plant = toPlant(raw);
  fromLookupCache.set(pid, plant);
  return plant;
}
