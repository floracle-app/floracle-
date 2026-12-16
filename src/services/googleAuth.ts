import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { getApiUrl } from "../config";
import type { User } from "../types/api";
import {
  buildSupabaseGoogleAuthUrl,
  extractAccessTokenFromUrl,
  normalizeSupabaseAnonKey,
  normalizeSupabaseUrl,
  redactTokens,
} from "./googleAuthHelpers";

// Debug logging for the Google sign-in flow. Filter Metro output by "[googleAuth]".
// Development builds only: responses include the user's email and name, and release builds
// would write them to the device log.
const TAG = "[googleAuth]";
const log = (...args: unknown[]) => {
  if (__DEV__) console.log(TAG, ...args);
};
const warn = (...args: unknown[]) => {
  if (__DEV__) console.warn(TAG, ...args);
};

const completeResult = WebBrowser.maybeCompleteAuthSession();
log("maybeCompleteAuthSession:", completeResult.type, completeResult.message);

export type GoogleOAuthExchangeResult =
  | { status: "success"; user: User; isNewUser: boolean }
  | { status: "zip_required"; accessToken: string; email?: string; message: string }
  | { status: "cancelled" }
  | { status: "error"; message: string };

export function isSupabaseGoogleConfigured(): boolean {
  return normalizeSupabaseAnonKey(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY).length > 0;
}

/**
 * Starts Google OAuth via Supabase Auth in an in-app browser session and exchanges the resulting
 * Supabase token with Floracle's Spring Boot backend (`POST /api/users/oauth/supabase`).
 */
export async function signInWithGoogleSupabase(): Promise<GoogleOAuthExchangeResult> {
  if (!isSupabaseGoogleConfigured()) {
    warn("Supabase anon key is empty; Google sign-in is not configured.");
    return {
      status: "error",
      message:
        "Google Sign-In is not configured yet (set EXPO_PUBLIC_SUPABASE_ANON_KEY and enable Google in Supabase Auth).",
    };
  }

  const supabaseUrl = normalizeSupabaseUrl(process.env.EXPO_PUBLIC_SUPABASE_URL);
  const redirectUrl = Linking.createURL("auth/callback");
  const authUrl = buildSupabaseGoogleAuthUrl(supabaseUrl, redirectUrl);
  log("start", {
    supabaseUrl,
    supabaseUrlFrom: process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ? "env" : "default",
    anonKeyFrom: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ? "env" : "default",
    redirectUrl,
    authUrl,
    apiUrl: getApiUrl(),
  });
  log(
    `redirectUrl must be listed in Supabase > Authentication > URL Configuration > Redirect URLs: ${redirectUrl}`,
  );

  // Logs any deep link the app receives while the browser is open. If Supabase redirects to a
  // URL that does not match redirectUrl, it shows up here but openAuthSessionAsync won't see it.
  const linkSub = __DEV__
    ? Linking.addEventListener("url", ({ url }) => {
        log("deep link received during sign-in:", redactTokens(url));
      })
    : null;

  let result: WebBrowser.WebBrowserAuthSessionResult;
  try {
    result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
  } catch (e) {
    warn("openAuthSessionAsync threw:", e);
    return { status: "error", message: `Couldn't open the Google sign-in page: ${String(e)}` };
  } finally {
    linkSub?.remove();
  }
  log("browser result:", {
    type: result.type,
    url: "url" in result && result.url ? redactTokens(result.url) : undefined,
  });

  if (result.type === "cancel" || result.type === "dismiss") {
    warn(
      `browser closed with "${result.type}" before returning to the app. If you finished signing in, ` +
        "Supabase likely redirected somewhere other than redirectUrl (check the Redirect URLs allow-list " +
        "and Site URL), or the Google provider is not enabled in Supabase.",
    );
    return { status: "cancelled" };
  }
  if (result.type !== "success" || !result.url) {
    warn("unexpected browser result type:", result.type);
    return { status: "error", message: "Google sign-in did not complete." };
  }

  const parsed = extractAccessTokenFromUrl(result.url);
  if (parsed.kind === "error") {
    warn("Supabase returned an error in the callback URL:", parsed.message);
    return { status: "error", message: parsed.message };
  }
  if (parsed.kind !== "token") {
    warn(
      "callback URL has no access_token. If it has ?code=, Supabase is using the PKCE flow, which this " +
        "client does not handle:",
      redactTokens(result.url),
    );
    return { status: "error", message: "No Google session token was returned." };
  }
  log("got Supabase access token, exchanging with backend");

  return exchangeSupabaseAccessToken(parsed.accessToken);
}

/** Completes Supabase OAuth login/sign-up with Floracle's backend, optionally passing 5-digit ZIP. */
export async function exchangeSupabaseAccessToken(
  accessToken: string,
  zipcode?: string,
): Promise<GoogleOAuthExchangeResult> {
  const endpoint = `${getApiUrl()}/api/users/oauth/supabase`;
  log("POST", endpoint, { withZip: Boolean(zipcode?.trim()) });
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken, zipcode: zipcode?.trim() || undefined }),
    });
    const raw = await res.text().catch(() => "");
    let data: any = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch {
      warn(`backend returned non-JSON (HTTP ${res.status}):`, raw.slice(0, 300));
    }
    log(`backend HTTP ${res.status}`, data ? redactTokens(JSON.stringify(data)).slice(0, 500) : "(no JSON body)");
    if (res.status === 422 && data?.code === "ZIP_REQUIRED") {
      return {
        status: "zip_required",
        accessToken,
        email: typeof data.email === "string" ? data.email : undefined,
        message:
          typeof data.message === "string"
            ? data.message
            : "Enter your 5-digit ZIP code to finish creating your account.",
      };
    }
    if (!res.ok || !data?.user) {
      const msg =
        (typeof data?.message === "string" && data.message) ||
        (typeof data?.error === "string" && data.error) ||
        `Google sign-in failed (HTTP ${res.status}).`;
      warn(`backend exchange failed (HTTP ${res.status}):`, msg);
      return { status: "error", message: msg };
    }
    log("backend exchange OK", { userId: data.user.id, isNewUser: Boolean(data.isNewUser) });
    return {
      status: "success",
      user: data.user as User,
      isNewUser: Boolean(data.isNewUser),
    };
  } catch (e) {
    warn(`network error calling ${endpoint}:`, String(e));
    return {
      status: "error",
      message: "Can't reach the Floracle server. Check Server settings.",
    };
  }
}
