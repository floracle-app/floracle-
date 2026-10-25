import { useEffect, useRef, useState } from "react";
import type { Plant } from "./WizardContext";
import { fetchPlantById, fetchPlants } from "./searchPlants";

type PlantStatus = "loading" | "ready" | "unavailable";

export type UsePlantResult = {
  plant: Plant | null;
  status: PlantStatus;
};

const TIMEOUT_MS = 6000;

/**
 * Resolves a plant from the backend.
 * Tries `fetchPlantById` when plantId is present; falls back to a species
 * search when only species is known (vessels created before plantId was added).
 * Returns { plant, status } where status is "loading" | "ready" | "unavailable".
 */
export function usePlant(plantId?: string, species?: string): UsePlantResult {
  const [plant, setPlant] = useState<Plant | null>(null);
  const [status, setStatus] = useState<PlantStatus>("loading");

  // Ref so the cleanup function in useEffect can cancel the timeout.
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!plantId && !species) {
      setStatus("unavailable");
      return;
    }

    setPlant(null);
    setStatus("loading");

    const controller = new AbortController();
    let timedOut = false;

    timerRef.current = setTimeout(() => {
      timedOut = true;
      controller.abort();
      setStatus("unavailable");
    }, TIMEOUT_MS);

    (async () => {
      try {
        let result: Plant | null = null;

        if (plantId) {
          result = await fetchPlantById(plantId, controller.signal);
        } else if (species) {
          const matches = await fetchPlants(species, controller.signal);
          result =
            matches.find(
              (p) => p.species.toLowerCase() === species.toLowerCase(),
            ) ?? null;
        }

        if (timedOut || controller.signal.aborted) return;
        clearTimeout(timerRef.current!);
        setPlant(result);
        setStatus(result ? "ready" : "unavailable");
      } catch {
        if (timedOut || controller.signal.aborted) return;
        clearTimeout(timerRef.current!);
        setStatus("unavailable");
      }
    })();

    return () => {
      controller.abort();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [plantId, species]);

  return { plant, status };
}
