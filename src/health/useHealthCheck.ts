// Runs one health check when the user taps "Use this photo". Works like a mutation:
// nothing happens on mount, focus, refetch or navigation, only when run() is called,
// it never retries by itself, and a second tap while one is running does nothing.
import { useCallback, useEffect, useRef, useState } from "react";
import { checkHealth, HealthError, type HealthErrorKind } from "./healthApi";
import type { HealthResponse } from "./healthTypes";

// The analyzing screen stays up at least this long, so it never just flashes.
export const MIN_ANALYZING_MS = 2000;

export type CheckState =
  | { phase: "idle" } // camera or preview: nothing sent
  | { phase: "analyzing"; photoUri: string }
  | { phase: "done"; photoUri: string; photoKey: string; response: HealthResponse; cached: boolean }
  | { phase: "failed"; photoUri: string; error: HealthErrorKind; status?: number };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function useHealthCheck(vesselId: string | undefined) {
  const [state, setState] = useState<CheckState>({ phase: "idle" });
  const busy = useRef(false); // set at once on tap, before any re-render, so a double tap sends one
  // False once the screen is gone, so a late answer doesn't update it. Set back to true on
  // every mount: React runs effects twice in development, and Fast Refresh re-runs them.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = useCallback(
    async (photoUri: string, photoKey: string) => {
      if (busy.current) return;
      busy.current = true;
      let startedAt = 0;
      try {
        const outcome = await checkHealth({
          vesselId,
          photoUri,
          photoKey,
          onStart: () => {
            startedAt = Date.now();
            if (alive.current) setState({ phase: "analyzing", photoUri });
          },
        });
        if (startedAt) await wait(MIN_ANALYZING_MS - (Date.now() - startedAt));
        if (alive.current) setState({ phase: "done", photoUri, photoKey, ...outcome });
      } catch (e) {
        const err = e instanceof HealthError ? e : new HealthError("other");
        if (startedAt) await wait(MIN_ANALYZING_MS - (Date.now() - startedAt));
        if (!alive.current) return;
        // Saying no to the credit prompt just leaves the user on their photo.
        if (err.kind === "cancelled") setState({ phase: "idle" });
        else setState({ phase: "failed", photoUri, error: err.kind, status: err.status });
      } finally {
        busy.current = false;
      }
    },
    [vesselId],
  );

  const reset = useCallback(() => setState({ phase: "idle" }), []);

  return { state, run, reset, busy: state.phase === "analyzing" };
}
