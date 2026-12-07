// Health history, kept on this phone per pot (keyed by the pot's backend id), plus which
// plan steps the user has ticked.
// TODO: move health history to the backend so it follows the user to a new phone.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

export type HealthEntryKind = "issue" | "healthy" | "unsure" | "no_plant";

export type HealthPlan = {
  biological: string[];
  prevention: string[];
  chemical: string[];
};

// One past check, as shown in the timeline and on the plan screen.
export type HealthEntry = {
  id: string;
  at: number; // ms since 1970
  photoUri: string;
  photoKey: string; // the cache key of the original photo; a repeat of it reuses this entry
  kind: HealthEntryKind;
  title?: string; // the issue's name, for "issue"
  confidence?: number; // 0..100, for "issue"
  plan?: HealthPlan; // for "issue"
  chips?: string[]; // what the user said they notice, for "unsure"
};

const MAX_ENTRIES = 50;
const historyKey = (vesselId: string) => `floracle_health_history_v1:${vesselId}`;
const checkedKey = (entryId: string) => `floracle_health_plan_v1:${entryId}`;

const histories = new Map<string, HealthEntry[]>(); // newest first
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export async function loadHistory(vesselId: string): Promise<HealthEntry[]> {
  const known = histories.get(vesselId);
  if (known) return known;
  let list: HealthEntry[] = [];
  try {
    const raw = await AsyncStorage.getItem(historyKey(vesselId));
    list = raw ? (JSON.parse(raw) as HealthEntry[]) : [];
  } catch {}
  histories.set(vesselId, list);
  return list;
}

async function save(vesselId: string, list: HealthEntry[]) {
  histories.set(vesselId, list);
  emit();
  try {
    await AsyncStorage.setItem(historyKey(vesselId), JSON.stringify(list));
  } catch {}
}

let counter = 0;

export async function addEntry(
  vesselId: string,
  entry: Omit<HealthEntry, "id" | "at">,
): Promise<HealthEntry> {
  const full: HealthEntry = { ...entry, id: `h-${Date.now()}-${counter++}`, at: Date.now() };
  await save(vesselId, [full, ...(await loadHistory(vesselId))].slice(0, MAX_ENTRIES));
  return full;
}

export async function updateEntry(vesselId: string, id: string, patch: Partial<HealthEntry>) {
  const list = await loadHistory(vesselId);
  await save(vesselId, list.map((e) => (e.id === id ? { ...e, ...patch, id: e.id } : e)));
}

export async function findEntryByPhoto(vesselId: string, photoKey: string) {
  return (await loadHistory(vesselId)).find((e) => e.photoKey === photoKey) ?? null;
}

// The pot's history, newest first. Re-renders when a check is added or changed.
export function useHealthHistory(vesselId: string | undefined) {
  const [state, setState] = useState<{ entries: HealthEntry[]; loaded: boolean }>({
    entries: [],
    loaded: false,
  });
  useEffect(() => {
    if (!vesselId) {
      setState({ entries: [], loaded: true });
      return;
    }
    let alive = true;
    const refresh = () =>
      loadHistory(vesselId).then((entries) => alive && setState({ entries, loaded: true }));
    refresh();
    listeners.add(refresh);
    return () => {
      alive = false;
      listeners.delete(refresh);
    };
  }, [vesselId]);
  return state;
}

// ── Plan checklist ────────────────────────────────────────────────────────────

export async function loadChecked(entryId: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(checkedKey(entryId));
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export async function saveChecked(entryId: string, keys: string[]) {
  try {
    await AsyncStorage.setItem(checkedKey(entryId), JSON.stringify(keys));
  } catch {}
}
