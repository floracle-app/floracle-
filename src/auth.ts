// Remembers who is signed in, in memory, until the app is closed or reloaded.
// (No storage on purpose: expo-secure-store failed in Expo Go earlier.)
let currentUserId: string | null = null;

export function setCurrentUserId(id: string | null) {
  currentUserId = id;
}

export function getCurrentUserId() {
  return currentUserId;
}

export function clearCurrentUserId() {
  currentUserId = null;
}
