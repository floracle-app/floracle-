import { getApiUrl } from "../config";

export type WateringEvent = {
  id: string;
  wateredAt: string; // local date-time from the server
};

// vesselId is the backend id (GardenVessel.serverId), not the app's local "v-..." id.

// Logs that the plant was watered just now.
export async function markWatered(vesselId: string): Promise<WateringEvent> {
  const res = await fetch(`${getApiUrl()}/api/vessels/${vesselId}/watered`, {
    method: "POST",
  });
  if (!res.ok) throw new Error(`Could not log the watering (${res.status})`);
  return res.json();
}

// Waterings people logged in the last `days` days, oldest first.
export async function fetchWaterings(
  vesselId: string,
  days: number,
): Promise<WateringEvent[]> {
  const res = await fetch(
    `${getApiUrl()}/api/vessels/${vesselId}/waterings?days=${days}`,
  );
  if (!res.ok) throw new Error(`Could not load the waterings (${res.status})`);
  return res.json();
}
