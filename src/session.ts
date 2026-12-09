// Keeps the signed-in user across app restarts and reloads, so people stay logged in until
// they sign out. Stored with expo-secure-store (encrypted with the Android Keystore / iOS
// Keychain), or localStorage on web. Storage problems never block the app: if saving or
// reading fails, the user simply signs in again.
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  getCurrentProfile,
  getCurrentUserId,
  setCurrentProfile,
  setCurrentUserId,
} from "./auth";
import { getApiUrl } from "./config";
import { loadMockSetting } from "./mock";
import { registerPushToken } from "./services/pushToken";
import { loadGarden } from "./store/garden";
import type { User } from "./types/api";

const KEY = "floracle_session_v1";

type Saved = {
  userId: string;
  firstName: string | null;
  lastName?: string | null;
  email?: string | null;
  zipcode: string | null;
  tempUnit: "C" | "F";
  lightUnit?: "lux" | "ppfd";
  potSizeUnit?: "in" | "cm";
};

const read = (): Promise<string | null> =>
  Platform.OS === "web"
    ? Promise.resolve(localStorage.getItem(KEY))
    : SecureStore.getItemAsync(KEY);

const write = (value: string): Promise<void> => {
  if (Platform.OS === "web") {
    localStorage.setItem(KEY, value);
    return Promise.resolve();
  }
  return SecureStore.setItemAsync(KEY, value);
};

const remove = (): Promise<void> => {
  if (Platform.OS === "web") {
    localStorage.removeItem(KEY);
    return Promise.resolve();
  }
  return SecureStore.deleteItemAsync(KEY);
};

// Saves whoever is signed in right now. Call after a successful login or sign-up.
export async function saveSession(): Promise<void> {
  const userId = getCurrentUserId();
  if (!userId) return;
  const p = getCurrentProfile();
  const saved: Saved = {
    userId,
    firstName: p.firstName,
    lastName: p.lastName,
    email: p.email,
    zipcode: p.zipcode,
    tempUnit: p.tempUnit,
    lightUnit: p.lightUnit,
    potSizeUnit: p.potSizeUnit,
  };
  try {
    await write(JSON.stringify(saved));
  } catch (e) {
    console.warn("Couldn't save the session; you'll need to sign in next time", e);
  }
}

// Asks the backend whether the saved user still exists, so a login saved against another
// database (or a deleted account) isn't trusted. Returns the fresh user, false when the
// backend answered and doesn't know them, or null when it couldn't be asked (offline, slow).
// The backend answers an unknown user with 500 rather than 404, so any error reply counts as
// unknown: at worst the user signs in again.
async function checkUser(userId: string): Promise<User | false | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${getApiUrl()}/api/users/${encodeURIComponent(userId)}`, {
      signal: controller.signal,
    });
    if (!res.ok) return false;
    return (await res.json()) as User;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Signs the saved user back in. Awaited once at startup, before any screen renders.
// Returns true when someone was restored.
export async function restoreSession(): Promise<boolean> {
  try {
    const raw = await read();
    if (!raw) return false;
    const saved = JSON.parse(raw) as Partial<Saved>;
    if (!saved.userId) return false;
    const fresh = await checkUser(saved.userId);
    if (fresh === false) {
      console.warn("The saved sign-in isn't on this backend anymore; signing out");
      await clearSession();
      return false;
    }
    setCurrentUserId(saved.userId);
    setCurrentProfile(fresh ?? saved); // offline: use what was saved
    await loadMockSetting(saved.userId);
    loadGarden(saved.userId);
    registerPushToken(saved.userId); // the phone's token can change between launches
    return true;
  } catch (e) {
    console.warn("Couldn't restore the session", e);
    return false;
  }
}

// Forgets the saved user. Call on sign-out.
export async function clearSession(): Promise<void> {
  try {
    await remove();
  } catch (e) {
    console.warn("Couldn't clear the saved session", e);
  }
}
