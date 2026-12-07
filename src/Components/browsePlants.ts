import { getApiUrl } from "../config";
import { toPlant } from "./searchPlants";
import type { BackendPlant } from "./searchPlants";
import type { Plant } from "./WizardContext";

// The filters the quiz can send to GET /api/plants/browse. All optional.
export type BrowseFilters = {
  lightMin?: number;
  lightMax?: number;
  maxMoistureMin?: number;
  tempMin?: number; // with tempMax: the temperature range (°C) the plant must tolerate
  tempMax?: number;
  forgiving?: boolean; // only plants that tolerate a wide range of light and moisture
};

/** Plants that suit the given conditions, as the Plant shape the rest of the app uses. */
export async function fetchBrowse(
  filters: BrowseFilters,
  signal?: AbortSignal,
): Promise<Plant[]> {
  const qs = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined) qs.set(key, String(value));
  });
  const q = qs.toString();

  const res = await fetch(`${getApiUrl()}/api/plants/browse${q ? `?${q}` : ""}`, { signal });
  if (!res.ok) throw new Error(`Browse failed (${res.status})`);

  const raw: BackendPlant[] = await res.json();
  return raw.map(toPlant);
}
