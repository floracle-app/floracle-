// Backend address. Starts as EXPO_PUBLIC_API_URL (or the Android emulator alias) and can be
// changed in the app (Server screen). The chosen value is saved on the device.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

export const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:8080";

const STORAGE_KEY = "floracle_api_url_v1";

let current = DEFAULT_API_URL;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// Trims spaces and trailing slashes and requires http(s). Returns "" when the value is not
// a usable URL. The sensor firmware applies the same rules.
export function normalizeApiUrl(value: string): string {
  let v = value.trim();
  while (v.endsWith("/")) v = v.slice(0, -1);
  return /^https?:\/\/\S+$/.test(v) ? v : "";
}

// True for addresses that only mean "this device": a phone or sensor cannot use them to
// reach a server running on a computer.
export const isLocalOnlyUrl = (url: string) =>
  /\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(?=[:/]|$)/.test(url);

// Current backend address. Call this when making a request, not at import time, so a
// change made in the app takes effect immediately.
export const getApiUrl = () => current;

// Loads the saved address. Awaited once at startup so the first requests use it.
export async function loadApiUrl(): Promise<void> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    const url = saved ? normalizeApiUrl(saved) : "";
    if (url) {
      current = url;
      emit();
    }
  } catch {}
}

// Saves a new address. Returns false, and changes nothing, if it is not a valid URL.
export async function setApiUrl(value: string): Promise<boolean> {
  const url = normalizeApiUrl(value);
  if (!url) return false;
  current = url;
  emit();
  try {
    await AsyncStorage.setItem(STORAGE_KEY, url);
  } catch {}
  return true;
}

// Goes back to the built-in default.
export async function resetApiUrl(): Promise<void> {
  current = DEFAULT_API_URL;
  emit();
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {}
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

// Re-renders the component when the address changes.
export const useApiUrl = () => useSyncExternalStore(subscribe, getApiUrl, getApiUrl);
