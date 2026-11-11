// Remembers who is signed in, in memory, until the app is closed or reloaded.
// (No storage on purpose: expo-secure-store failed in Expo Go earlier.)
let currentUserId: string | null = null;
// The signed-in user's zip code, for the weather. Null for older sessions whose
// sign-in reply had no zip code.
let currentZipcode: string | null = null;

export function setCurrentUserId(id: string | null) {
  currentUserId = id;
}

export function getCurrentUserId() {
  return currentUserId;
}

export function setCurrentZipcode(zip: string | null | undefined) {
  currentZipcode = zip?.trim() || null;
}

export function getCurrentZipcode() {
  return currentZipcode;
}

export function clearCurrentUserId() {
  currentUserId = null;
  currentZipcode = null;
}
