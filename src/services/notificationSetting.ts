import { getCurrentUserId } from "../auth";
import { getApiUrl } from "../config";

// Turns alert notifications on or off for a user. Never throws, so onboarding can't get stuck.
export async function setNotificationsEnabled(
  userId: string | undefined,
  enabled: boolean,
  nudgeTime?: string | null,
) {
  try {
    const id = userId ?? (await getCurrentUserId());
    if (!id) return false;
    const res = await fetch(`${getApiUrl()}/api/users/${id}/notifications`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled, nudgeTime: nudgeTime ?? null }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// "Don't send reminders" turns alerts off. Every other answer, and skipping, keeps them on.
export const alertsFor = (nudgeTime: string | null) => nudgeTime !== "never";
