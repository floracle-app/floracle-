/// <reference types="node" />
// Run with:  node --test src/mockState.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createMockStore,
  isMockSensorId,
  mockStorageKey,
  withMockSensors,
  type MockGardenZoneLike,
  type MockStorage,
} from "./mockState.ts";

function memoryStorage(initial: Record<string, string> = {}): MockStorage & { map: Map<string, string> } {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    async getItem(key: string) {
      return map.get(key) ?? null;
    },
    async setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

test("mockStorageKey uses SecureStore-safe characters only", () => {
  const key = mockStorageKey("9f38b1be-744a-40e0-b85b-a1d848a09d0b");
  assert.match(key, /^[A-Za-z0-9._-]+$/);
  assert.equal(key.includes(":"), false);
});

test("mock setting is isolated per account and never leaks across logins", async () => {
  const storage = memoryStorage();
  const store = createMockStore(storage, () => true);

  await store.loadForUser("user-a");
  assert.equal(store.isMockData(), false);

  store.setEnabled(true);
  assert.equal(store.isMockData(), true);
  assert.equal(storage.map.get(mockStorageKey("user-a")), "1");
  assert.equal(storage.map.get(mockStorageKey("user-b")), undefined);

  // Signing out resets active state immediately while keeping user-a's saved preference.
  store.reset();
  assert.equal(store.isMockData(), false);

  // Signing in as user-b keeps mock off for user-b.
  await store.loadForUser("user-b");
  assert.equal(store.isMockData(), false);

  // Switching back to user-a restores user-a's mock preference.
  await store.loadForUser("user-a");
  assert.equal(store.isMockData(), true);
});

test("stale async read for user-a cannot flip mock on after switching to user-b", async () => {
  let resolveUserA!: (v: string | null) => void;
  const slowStorage: MockStorage = {
    getItem(key: string) {
      if (key === mockStorageKey("user-a")) {
        return new Promise((res) => {
          resolveUserA = res;
        });
      }
      return Promise.resolve(null);
    },
    async setItem() {},
  };
  const store = createMockStore(slowStorage, () => true);

  const loadA = store.loadForUser("user-a");
  const loadB = store.loadForUser("user-b");
  resolveUserA("1");
  await Promise.all([loadA, loadB]);

  assert.equal(store.getActiveUserId(), "user-b");
  assert.equal(store.isMockData(), false);
});

test("production mode keeps mock disabled even if stored", async () => {
  const storage = memoryStorage({ [mockStorageKey("user-a")]: "1" });
  const store = createMockStore(storage, () => false);
  await store.loadForUser("user-a");
  assert.equal(store.isMockData(), false);
  store.setEnabled(true);
  assert.equal(store.isMockData(), false);
});

test("withMockSensors injects mock IDs without mutating existing real sensors", () => {
  const zones: MockGardenZoneLike[] = [
    {
      id: "z1",
      vessels: [{ id: "v1" }, { id: "v2", sensorId: "REAL-MAC" }],
    },
  ];
  const out = withMockSensors(zones);
  assert.equal(isMockSensorId(out[0].sensorId), true);
  assert.equal(isMockSensorId(out[0].vessels[0].sensorId), true);
  assert.equal(out[0].vessels[1].sensorId, "REAL-MAC");
});
