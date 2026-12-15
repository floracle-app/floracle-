// Who is signed in, in memory. session.ts saves this to the device and restores it at
// startup, so a sign-in lasts until the user signs out.
let currentUserId: string | null = null;

// The rest of the signed-in user's details that screens need, from the login or sign-up
// reply. Any of them can be missing for older backends.
export type UserProfile = {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  zipcode: string | null; // for the weather; null = no weather
  tempUnit: "C" | "F"; // how temperatures are shown
  lightUnit: "lux" | "ppfd";
  potSizeUnit: "in" | "cm";
};
const EMPTY: UserProfile = {
  firstName: null,
  lastName: null,
  email: null,
  zipcode: null,
  tempUnit: "F",
  lightUnit: "lux",
  potSizeUnit: "in",
};
let profile: UserProfile = EMPTY;

const listeners = new Set<(userId: string | null) => void>();
const notify = () => listeners.forEach((l) => l(currentUserId));

export function subscribeAuthChange(listener: (userId: string | null) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setCurrentUserId(id: string | null) {
  if (id === currentUserId) return;
  currentUserId = id;
  notify();
}

export function getCurrentUserId() {
  return currentUserId;
}

export function setCurrentProfile(p: {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  zipcode?: string | null;
  tempUnit?: string | null;
  lightUnit?: string | null;
  potSizeUnit?: string | null;
}) {
  profile = {
    firstName: p.firstName?.trim() || null,
    lastName: p.lastName?.trim() || null,
    email: p.email?.trim() || null,
    zipcode: p.zipcode?.trim() || null,
    // Settings > Units shows °F / in, so those stay the defaults when the backend sends none.
    tempUnit: p.tempUnit === "C" ? "C" : "F",
    lightUnit: p.lightUnit === "ppfd" ? "ppfd" : "lux",
    potSizeUnit: p.potSizeUnit === "cm" ? "cm" : "in",
  };
  notify();
}

export const getCurrentFirstName = () => profile.firstName;
export const getCurrentLastName = () => profile.lastName;
export const getCurrentEmail = () => profile.email;
export const getCurrentZipcode = () => profile.zipcode;
export const getCurrentTempUnit = () => profile.tempUnit;
export const getCurrentProfile = (): UserProfile => profile;

export function clearCurrentUserId() {
  currentUserId = null;
  profile = EMPTY;
  notify();
}
