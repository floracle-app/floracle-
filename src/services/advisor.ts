import { getApiUrl } from "../config";
import type { PlantDiagnosis } from "../types/api";

// vesselId is the backend id (GardenVessel.serverId), not the local "v-..." id.

export async function fetchHealthCheck(
  vesselId: string,
): Promise<PlantDiagnosis> {
  const res = await fetch(
    `${getApiUrl()}/api/advisor/vessel/${vesselId}/health-check`,
  );
  if (!res.ok) {
    throw new Error(`Could not run health check (${res.status})`);
  }
  return res.json();
}

export async function diagnosePlant(
  vesselId: string,
  observation: string,
): Promise<PlantDiagnosis> {
  const res = await fetch(
    `${getApiUrl()}/api/advisor/vessel/${vesselId}/diagnose`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ observation }),
    },
  );
  if (!res.ok) {
    throw new Error(`Could not diagnose plant (${res.status})`);
  }
  return res.json();
}
