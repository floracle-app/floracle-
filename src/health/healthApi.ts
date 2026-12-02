// The one call that checks a plant's health from a photo.
// The app only ever talks to OUR backend; the backend talks to Kindwise and keeps the key.
// Every real call costs a credit, so this file is careful about when it sends one.
import { Platform } from "react-native";
import { getApiUrl } from "../config";
import type { HealthResponse } from "./healthTypes";

// ── Settings ──────────────────────────────────────────────────────────────────

// POST {getApiUrl()}/api/vessels/{vesselId}/health-check?userId=<user id>
// multipart/form-data with one field, "photo" (a JPEG). vesselId is the pot's backend id
// (GardenVessel.serverId), the same id the delete-vessel call sends.
export const HEALTH_CHECK_PATH = "/api/vessels/{vesselId}/health-check";

// How many checks this phone may send per day. Only a convenience guard so nobody burns
// credits by accident: the real cap lives in the backend.
export const HEALTH_CHECKS_PER_DAY = 5;

// Development builds ask "This uses 1 credit. Continue?" before every real call.
export const CONFIRM_BEFORE_CHECK = __DEV__;

// A request that takes longer than this is treated as "couldn't check right now".
export const REQUEST_TIMEOUT_MS = 30000;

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
