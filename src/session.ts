// Keeps the signed-in user across app restarts and reloads, so people stay logged in until
// they sign out. Stored with expo-secure-store (encrypted with the Android Keystore / iOS
// Keychain), or localStorage on web. Storage problems never block the app: if saving or
// reading fails, the user simply signs in again.
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  getCurrentFirstName,
  getCurrentTempUnit,
  getCurrentUserId,
  getCurrentZipcode,
  setCurrentProfile,
  setCurrentUserId,
} from "./auth";
import { registerPushToken } from "./services/pushToken";
import { loadGarden } from "./store/garden";

const KEY = "floracle_session_v1";

type Saved = {
  userId: string;
  firstName: string | null;
  zipcode: string | null;
  tempUnit: "C" | "F";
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
  const saved: Saved = {
    userId,
    firstName: getCurrentFirstName(),
    zipcode: getCurrentZipcode(),
    tempUnit: getCurrentTempUnit(),
  };
  try {
    await write(JSON.stringify(saved));
  } catch (e) {
    console.warn("Couldn't save the session; you'll need to sign in next time", e);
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
    setCurrentUserId(saved.userId);
    setCurrentProfile(saved);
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
