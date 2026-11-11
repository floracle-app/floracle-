// Remembers who is signed in, in memory, until the app is closed or reloaded.
// (No storage on purpose: expo-secure-store failed in Expo Go earlier.)
let currentUserId: string | null = null;

// The rest of the signed-in user's details that screens need, from the login or sign-up
// reply. Any of them can be missing for older backends.
type Profile = {
  firstName: string | null;
  zipcode: string | null; // for the weather; null = no weather
  tempUnit: "C" | "F"; // how temperatures are shown
};
const EMPTY: Profile = { firstName: null, zipcode: null, tempUnit: "F" };
let profile: Profile = EMPTY;

export function setCurrentUserId(id: string | null) {
  currentUserId = id;
}

export function getCurrentUserId() {
  return currentUserId;
}

export function setCurrentProfile(p: {
  firstName?: string | null;
  zipcode?: string | null;
  tempUnit?: string | null;
}) {
  profile = {
    firstName: p.firstName?.trim() || null,
    zipcode: p.zipcode?.trim() || null,
    // Settings > Units shows °F, so that stays the default when the backend sends none.
    tempUnit: p.tempUnit === "C" ? "C" : "F",
  };
}

export const getCurrentFirstName = () => profile.firstName;
export const getCurrentZipcode = () => profile.zipcode;
export const getCurrentTempUnit = () => profile.tempUnit;

export function clearCurrentUserId() {
  currentUserId = null;
  profile = EMPTY;
}
