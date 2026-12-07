// The one call that checks a plant's health from a photo.
// The app only ever talks to OUR backend; the backend talks to Kindwise and keeps the key.
// Every real call costs a credit, so this file is careful about when it sends one.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImageManipulator from "expo-image-manipulator";
import { Alert, Image, Platform } from "react-native";
import { getApiUrl } from "../config";
import { getGardenOwner } from "../store/garden";
import type { HealthResponse } from "./healthTypes";

// ── Settings ──────────────────────────────────────────────────────────────────

// POST {getApiUrl()}/api/vessels/{vesselId}/health-check?userId=<user id>
// multipart/form-data with one field, "photo" (a JPEG). vesselId is the pot's backend id
// (GardenVessel.serverId), the same id the delete-vessel call sends.
export const HEALTH_CHECK_PATH = "/api/vessels/{vesselId}/health-check";

// How many checks this phone may send per day. Only a convenience guard so nobody burns
// credits by accident: the real cap lives in the backend.
export const HEALTH_CHECKS_PER_DAY = 95;

// Development builds ask "This uses 1 credit. Continue?" before every real call.
export const CONFIRM_BEFORE_CHECK = __DEV__;

// A request that takes longer than this is treated as "couldn't check right now".
export const REQUEST_TIMEOUT_MS = 30000;

// The photo sent is at most this many pixels on its long side, at this JPEG quality.
export const PHOTO_MAX_SIDE = 1024;
export const PHOTO_QUALITY = 0.7;

// How many answers are remembered, so the same photo is never paid for twice.
const CACHE_SIZE = 10;

// ── Errors ────────────────────────────────────────────────────────────────────

export type HealthErrorKind =
  | "limit" // the daily limit (ours or the backend's LIMIT_REACHED)
  | "out_of_credits" // any other 429: the shared credits are used up
  | "bad_image" // 400: the photo could not be read
  | "unavailable" // 502/503/504, a timeout or no network: worth trying again
  | "not_saved" // the pot has no backend id yet, so there is nothing to check against
  | "signed_out" // no user id to send
  | "cancelled" // the developer said no to the credit prompt
  | "other"; // anything else, shown as a plain error

export class HealthError extends Error {
  constructor(
    public kind: HealthErrorKind,
    public status?: number,
  ) {
    super(status ? `${kind} (${status})` : kind);
  }
}

// Turns the backend's reply into the answer or one of the errors above.
export function classifyResponse(status: number, body: string): HealthResponse {
  let json: any = null;
  try {
    json = body ? JSON.parse(body) : null;
  } catch {}
  if (status >= 200 && status < 300) {
    if (json && typeof json === "object" && json.result) return json as HealthResponse;
    throw new HealthError("unavailable", status); // answered, but not with a result
  }
  if (status === 429) {
    // Never retried: a 429 always lands on a screen with no automatic retry.
    throw new HealthError(json?.error === "LIMIT_REACHED" ? "limit" : "out_of_credits", status);
  }
  if (status === 400) throw new HealthError("bad_image", status);
  if (status === 502 || status === 503 || status === 504) throw new HealthError("unavailable", status);
  throw new HealthError("other", status);
}

// ── The request ───────────────────────────────────────────────────────────────

export function healthCheckUrl(vesselId: string, userId: string): string {
  const path = HEALTH_CHECK_PATH.replace("{vesselId}", encodeURIComponent(vesselId));
  return `${getApiUrl()}${path}?userId=${encodeURIComponent(userId)}`;
}

// Sends one photo, once. No retries here or anywhere else.
export async function sendHealthCheck(
  vesselId: string,
  userId: string,
  photoUri: string,
): Promise<HealthResponse> {
  const url = healthCheckUrl(vesselId, userId);
  const form = new FormData();

  if (Platform.OS === "web") {
    const blob = await fetch(photoUri).then((r) => r.blob());
    form.append("photo", blob, "photo.jpg");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, { method: "POST", body: form, signal: controller.signal });
      return classifyResponse(res.status, await res.text());
    } catch (e) {
      if (e instanceof HealthError) throw e;
      throw new HealthError("unavailable");
    } finally {
      clearTimeout(timer);
    }
  }

  // On phones, Expo's fetch will not send a { uri, name, type } file part, but
  // XMLHttpRequest (React Native's own networking) does. Same trick as identify.ts.
  form.append("photo", { uri: photoUri, name: "photo.jpg", type: "image/jpeg" } as any);
  return new Promise<HealthResponse>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.timeout = REQUEST_TIMEOUT_MS;
    xhr.onload = () => {
      try {
        resolve(classifyResponse(xhr.status, xhr.responseText));
      } catch (e) {
        if (__DEV__) console.log(`[health] HTTP ${xhr.status}:`, xhr.responseText?.slice(0, 300));
        reject(e);
      }
    };
    xhr.onerror = () => reject(new HealthError("unavailable"));
    xhr.ontimeout = () => reject(new HealthError("unavailable"));
    xhr.send(form);
  });
}

// ── Guard: shrink the photo ───────────────────────────────────────────────────

const imageSize = (uri: string) =>
  new Promise<{ width: number; height: number }>((resolve, reject) =>
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject),
  );

// One JPEG, at most PHOTO_MAX_SIDE on its long side, at PHOTO_QUALITY.
export async function shrinkPhoto(uri: string): Promise<string> {
  const actions: ImageManipulator.Action[] = [];
  try {
    const { width, height } = await imageSize(uri);
    if (width >= height && width > PHOTO_MAX_SIDE) actions.push({ resize: { width: PHOTO_MAX_SIDE } });
    else if (height > width && height > PHOTO_MAX_SIDE) actions.push({ resize: { height: PHOTO_MAX_SIDE } });
  } catch {
    actions.push({ resize: { width: PHOTO_MAX_SIDE } }); // size unknown: shrink to be safe
  }
  const out = await ImageManipulator.manipulateAsync(uri, actions, {
    compress: PHOTO_QUALITY,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: __DEV__, // TODO: remove after debugging. Only used to measure the file size below.
  });
  if (__DEV__) {
    const kb = out.base64 ? Math.round((out.base64.length * 3) / 4 / 1024) : null;
    setDebugSent({ uri: out.uri, width: out.width, height: out.height, kb });
    console.log(`[health debug] photo sent: ${out.width}x${out.height}, ${kb ?? "?"} KB, file ${out.uri}`);
  }
  return out.uri;
}

// ── TEMPORARY debugging (development builds only) ─────────────────────────────
// TODO: remove after debugging "No plant found".

export type DebugSent = { uri: string; width: number; height: number; kb: number | null };
let debugSent: DebugSent | null = null;
const debugListeners = new Set<() => void>();
function setDebugSent(d: DebugSent) {
  debugSent = d;
  debugListeners.forEach((l) => l());
}
export const getDebugSent = () => debugSent;
export const subscribeDebugSent = (l: () => void) => {
  debugListeners.add(l);
  return () => {
    debugListeners.delete(l);
  };
};

// What Kindwise decided, without the photo, keys or tokens.
function logVerdict(response: HealthResponse, cached: boolean) {
  const r = response.result ?? {};
  const top = r.disease?.suggestions?.[0];
  console.log(
    `[health debug] answer${cached ? " (reused, nothing sent)" : ""}: ` +
      `is_plant ${JSON.stringify(r.is_plant ?? null)}, is_healthy ${JSON.stringify(r.is_healthy ?? null)}, ` +
      `top ${top ? `${top.name} / ${top.details?.local_name ?? "-"} ${top.probability}` : "none"}`,
  );
}

// ── Guard: a few checks per day on this phone ─────────────────────────────────

const countKey = () => `floracle_health_daily_v1:${getGardenOwner() ?? "anon"}`;

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export async function getChecksToday(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(countKey());
    const saved = raw ? (JSON.parse(raw) as { date: string; n: number }) : null;
    return saved?.date === today() ? saved.n : 0; // a new day starts at 0
  } catch {
    return 0;
  }
}

// Counted when a request is sent, whatever comes back, so a failed check still counts.
async function countCheck(): Promise<number> {
  const n = (await getChecksToday()) + 1;
  try {
    await AsyncStorage.setItem(countKey(), JSON.stringify({ date: today(), n }));
  } catch {}
  return n;
}

// ── Guard: the same photo is never sent twice ─────────────────────────────────

const CACHE_KEY = "floracle_health_cache_v1";
type CacheRow = { key: string; response: HealthResponse };
let cacheRows: CacheRow[] | null = null; // loaded from the phone on first use

async function cache(): Promise<CacheRow[]> {
  if (cacheRows) return cacheRows;
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    cacheRows = raw ? (JSON.parse(raw) as CacheRow[]) : [];
  } catch {
    cacheRows = [];
  }
  return cacheRows;
}

const cacheKey = (vesselId: string, photoKey: string) => `${vesselId}|${photoKey}`;

async function cached(vesselId: string, photoKey: string): Promise<HealthResponse | null> {
  const key = cacheKey(vesselId, photoKey);
  return (await cache()).find((r) => r.key === key)?.response ?? null;
}

async function remember(vesselId: string, photoKey: string, response: HealthResponse) {
  const key = cacheKey(vesselId, photoKey);
  cacheRows = [{ key, response }, ...(await cache()).filter((r) => r.key !== key)].slice(0, CACHE_SIZE);
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cacheRows));
  } catch {}
}

// ── Guard: ask before spending a credit (development builds) ──────────────────

function confirmCredit(): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert("Health check", "This uses 1 credit. Continue?", [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: "Continue", onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) }),
  );
}

// ── The guarded check ─────────────────────────────────────────────────────────

let inFlight = false; // one request at a time, for the whole app

export type CheckOutcome = { response: HealthResponse; cached: boolean };

// Runs every guard, then sends at most one request.
//   photoUri: the framed photo to send
//   photoKey: names the original photo (camera file, or gallery asset id), for the cache
//   onStart:  called once the check really goes ahead (cache hit or request), so the
//             analyzing screen only shows for a check that is happening
export async function checkHealth(a: {
  vesselId: string | undefined;
  photoUri: string;
  photoKey: string;
  onStart?: () => void;
}): Promise<CheckOutcome> {
  if (!a.vesselId) throw new HealthError("not_saved");
  if (inFlight) throw new HealthError("cancelled"); // a check is already under way
  inFlight = true;
  try {
    const hit = await cached(a.vesselId, a.photoKey);
    if (hit) {
      a.onStart?.();
      if (__DEV__) console.log("health check reused a saved answer (no request)");
      if (__DEV__) logVerdict(hit, true); // TODO: remove after debugging
      return { response: hit, cached: true };
    }

    const userId = getGardenOwner();
    if (!userId) throw new HealthError("signed_out");
    if ((await getChecksToday()) >= HEALTH_CHECKS_PER_DAY) throw new HealthError("limit");
    if (CONFIRM_BEFORE_CHECK && !(await confirmCredit())) throw new HealthError("cancelled");

    a.onStart?.();
    const small = await shrinkPhoto(a.photoUri);
    const n = await countCheck();
    if (__DEV__) console.log(`health check sent (${n} today)`);
    const response = await sendHealthCheck(a.vesselId, userId, small);
    if (__DEV__) logVerdict(response, false); // TODO: remove after debugging
    await remember(a.vesselId, a.photoKey, response);
    return { response, cached: false };
  } finally {
    inFlight = false;
  }
}
