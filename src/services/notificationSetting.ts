import { getCurrentUserId } from "../auth";
import { getApiUrl } from "../config";

// Turns alert notifications on/off and optionally saves the preferred nudge window
// ("morning" | "evening" | "only_problems" | "never"). Never throws so onboarding stays smooth.
export async function setNotificationsEnabled(
  userId: string | undefined,
  enabled: boolean,
  nudgeTime?: string | null,
) {
  try {
    const id = userId ?? (await getCurrentUserId());
    if (!id) return false;
    const payload: { enabled: boolean; nudgeTime?: string } = { enabled };
    if (nudgeTime) payload.nudgeTime = nudgeTime;
    const res = await fetch(`${getApiUrl()}/api/users/${id}/notifications`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// "Don't send reminders" turns alerts off. Every other answer, and skipping, keeps them on.
export const alertsFor = (nudgeTime: string | null) => nudgeTime !== "never";
