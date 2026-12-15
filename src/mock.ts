// Mock sensor data: a switch (Settings > Mock sensor data, development builds only) that makes
// the app show made-up readings instead of asking the backend. Nothing is sent to the backend.
// While it is on, every plant and zone without a paired sensor gets a pretend one, so all the
// reading screens fill in. Stored per signed-in user on the device so toggling it never affects
// another account.
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import { getCurrentUserId, subscribeAuthChange } from "./auth";
import {
  createMockStore,
  isMockSensorId,
  withMockSensors,
  type MockStorage,
} from "./mockState";

export { isMockSensorId, withMockSensors };

const deviceStorage: MockStorage = {
  getItem: (key) =>
    Platform.OS === "web"
      ? Promise.resolve(localStorage.getItem(key))
      : SecureStore.getItemAsync(key),
  setItem: (key, value) => {
    if (Platform.OS === "web") {
      localStorage.setItem(key, value);
      return Promise.resolve();
    }
    return SecureStore.setItemAsync(key, value);
  },
};

const store = createMockStore(deviceStorage, () => typeof __DEV__ !== "undefined" && __DEV__);

// Automatically reload/reset mock preference whenever the active signed-in account changes.
subscribeAuthChange((userId) => {
  void store.loadForUser(userId);
});

export const isMockData = () => store.isMockData();
export const subscribeMockData = (l: () => void) => store.subscribe(l);
export const useMockData = () => useSyncExternalStore(subscribeMockData, isMockData);

export function setMockData(on: boolean) {
  store.setEnabled(on, getCurrentUserId());
}

export function resetMockData() {
  store.reset();
}

// Read once at startup or after account sign-in/restore.
export async function loadMockSetting(userId?: string | null): Promise<void> {
  const target = userId !== undefined ? userId : getCurrentUserId();
  await store.loadForUser(target);
}

// Same shape as a real reading in useReadings. A value is null when that sensor isn't there.
export function mockReading(vesselSensorId?: string, zoneSensorId?: string) {
  return store.nextReading(vesselSensorId, zoneSensorId);
}
