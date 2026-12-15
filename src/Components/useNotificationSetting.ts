import { useCallback, useEffect, useState } from "react";
import { getApiUrl } from "../config";
import { getCurrentUserId } from "../auth";

export type AlertMode = "off" | "on" | "morning" | "evening";
export const ALERT_LABEL: Record<AlertMode, string> = {
  off: "Off", on: "On", morning: "Morning", evening: "Night",
};
const NEXT: Record<AlertMode, AlertMode> = {
  off: "on", on: "morning", morning: "evening", evening: "off",
};

function toMode(enabled: boolean, nudgeTime?: string | null): AlertMode {
  if (!enabled) return "off";
  if (nudgeTime === "morning" || nudgeTime === "evening") return nudgeTime;
  return "on";
}

export function useNotificationSetting() {
  const [mode, setMode] = useState<AlertMode | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const userId = await getCurrentUserId();
        if (!userId) return;
        const res = await fetch(`${getApiUrl()}/api/users/${userId}/notifications`);
        if (!res.ok) return;
        const body = await res.json();
        if (!cancelled) setMode(toMode(body.enabled, body.nudgeTime));
      } catch {
        // leave as null (unknown)
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Off -> On -> Morning -> Night -> Off
  const cycle = useCallback(async () => {
    if (mode === null) return;
    const prev = mode;
    const next = NEXT[prev];
    setMode(next); // optimistic
    try {
      const userId = await getCurrentUserId();
      const body =
        next === "off"
          ? { enabled: false }
          : { enabled: true, nudgeTime: next === "on" ? "only_problems" : next };
      const res = await fetch(`${getApiUrl()}/api/users/${userId}/notifications`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) setMode(prev);
    } catch {
      setMode(prev); // roll back if the request failed
    }
  }, [mode]);

  return { mode, cycle, enabled: mode === null ? null : mode !== "off", toggle: cycle };
}
