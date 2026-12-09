import { setCurrentProfile, setCurrentUserId } from "../auth";
import { getApiUrl } from "../config";
import { loadMockSetting } from "../mock";
import { saveSession } from "../session";
import { loadGarden } from "../store/garden";
import type { User } from "../types/api";
import { registerPushToken } from "./pushToken";

/** Hydrates client auth state, session storage, mock preferences, garden, and push token. */
export function completeUserSession(
  user: User,
  overrides?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    zipcode?: string;
  },
) {
  const uid = String(user.id);
  setCurrentUserId(uid);
  setCurrentProfile({
    firstName: user.firstName ?? overrides?.firstName,
    lastName: user.lastName ?? overrides?.lastName,
    email: user.email ?? overrides?.email,
    zipcode: user.zipcode ?? overrides?.zipcode,
    tempUnit: user.tempUnit,
    lightUnit: user.lightUnit,
    potSizeUnit: user.potSizeUnit,
  });
  void saveSession();
  void loadMockSetting(uid);
  void loadGarden(uid);
  void registerPushToken(uid);
}

/** Persists preferred units on the backend and refreshes the signed-in profile. */
export async function updateUserUnits(
  userId: string,
  units: { tempUnit?: "C" | "F"; lightUnit?: "lux" | "ppfd"; potSizeUnit?: "in" | "cm" },
): Promise<User> {
  const res = await fetch(`${getApiUrl()}/api/users/${encodeURIComponent(userId)}/units`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(units),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.message || `Could not save units (HTTP ${res.status}).`);
  }
  const updated = (await res.json()) as User;
  if (updated) {
    setCurrentProfile(updated);
    await saveSession();
  }
  return updated;
}

/** Updates a signed-in user's password via `PATCH /api/users/{id}/password`. */
export async function updateUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const res = await fetch(`${getApiUrl()}/api/users/${encodeURIComponent(userId)}/password`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.message || (res.status === 401 ? "Current password is incorrect." : "Could not update password."));
  }
}
