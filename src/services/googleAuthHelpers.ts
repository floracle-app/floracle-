// Pure helpers for Supabase Google OAuth URL parsing & validation (tested via node --test).

export const DEFAULT_SUPABASE_URL = "https://ikuubgqqgikpsmyvpalg.supabase.co";
// Safe client publishable key for Floracle's Supabase project (overridable via EXPO_PUBLIC_SUPABASE_ANON_KEY).
export const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_wPaGkXe8FgjJ9vR_TMlddg_F2Gr--k4";

export function normalizeSupabaseUrl(url?: string): string {
  const cleaned = (url ?? "").trim().replace(/\/+$/, "");
  return cleaned || DEFAULT_SUPABASE_URL;
}

export function normalizeSupabaseAnonKey(key?: string): string {
  const cleaned = (key ?? "").trim();
  return cleaned || DEFAULT_SUPABASE_ANON_KEY;
}

export function buildSupabaseGoogleAuthUrl(supabaseUrl: string, redirectTo: string): string {
  const base = normalizeSupabaseUrl(supabaseUrl);
  const query = `provider=google&redirect_to=${encodeURIComponent(redirectTo)}&prompt=select_account`;
  return `${base}/auth/v1/authorize?${query}`;
}

export type ParsedAuthCallback =
  | { kind: "token"; accessToken: string }
  | { kind: "error"; message: string }
  | { kind: "empty" };

export function extractAccessTokenFromUrl(url: string): ParsedAuthCallback {
  const hashIdx = url.indexOf("#");
  const queryIdx = url.indexOf("?");
  const rawParams = [
    hashIdx >= 0 ? url.slice(hashIdx + 1) : "",
    queryIdx >= 0 ? url.slice(queryIdx + 1, hashIdx >= 0 && hashIdx > queryIdx ? hashIdx : undefined) : "",
  ]
    .filter(Boolean)
    .join("&");

  if (!rawParams) return { kind: "empty" };

  const params = new URLSearchParams(rawParams);
  const errDesc = params.get("error_description") || params.get("error");
  if (errDesc) return { kind: "error", message: errDesc };

  const token = params.get("access_token")?.trim();
  if (token) return { kind: "token", accessToken: token };

  return { kind: "empty" };
}

// Hides token values in a URL or string so it is safe to log.
export function redactTokens(text: string): string {
  return text.replace(
    /((?:access|refresh|provider|provider_refresh|id)_token=)[^&#\s]+/g,
    (_m, key: string) => `${key}<redacted>`,
  );
}

export function isValidZip(zip: string): boolean {
  return /^\d{5}$/.test(zip.trim());
}
