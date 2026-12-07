import { useCallback, useEffect, useState } from "react";
import { fetchCareStatus, generatePrediction } from "../services/predictions";
import type { WateringPrediction } from "../types/api";

// vesselId is the backend id (serverId). Pass undefined for a plant that isn't on the
// backend yet; the hook then does nothing.
export function useWateringPrediction(
  vesselId: string | undefined,
  refreshKey: number = 0,
) {
  const [prediction, setPrediction] = useState<WateringPrediction | null>(null);
  const [loading, setLoading] = useState(!!vesselId);
  const [recalculating, setRecalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!vesselId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const status = await fetchCareStatus(vesselId);
      setPrediction(status.wateringPrediction ?? null);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load");
    } finally {
      setLoading(false);
    }
  }, [vesselId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  // The "at will" button: asks the backend for a fresh prediction.
  const recalculate = useCallback(async () => {
    if (!vesselId) return;
    setRecalculating(true);
    setError(null);
    try {
      setPrediction(await generatePrediction(vesselId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not calculate");
    } finally {
      setRecalculating(false);
    }
  }, [vesselId]);

  return {
    prediction,
    loading,
    recalculating,
    error,
    recalculate,
    reload: load,
  };
}
