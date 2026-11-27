import { getApiUrl } from "../config";
import type { VesselCareStatus, WateringPrediction } from "../types/api";

// Both calls take the vessel's backend id (GardenVessel.serverId), not the app's local "v-..." id.

export async function fetchCareStatus(
  vesselId: string,
): Promise<VesselCareStatus> {
  const res = await fetch(`${getApiUrl()}/api/vessels/${vesselId}/status`);
  if (!res.ok) throw new Error(`Could not load the watering status (${res.status})`);
  return res.json();
}

// Asks the backend (and its ML service) for a fresh prediction.
export async function generatePrediction(
  vesselId: string,
): Promise<WateringPrediction> {
  const res = await fetch(
    `${getApiUrl()}/api/predictions/vessel/${vesselId}/generate`,
    { method: "POST" },
  );
  if (!res.ok) throw new Error(`Could not calculate a prediction (${res.status})`);
  return res.json();
}
