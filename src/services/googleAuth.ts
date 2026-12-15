import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { getApiUrl } from "../config";
import type { User } from "../types/api";
import {
  buildSupabaseGoogleAuthUrl,
  extractAccessTokenFromUrl,
  normalizeSupabaseAnonKey,
  normalizeSupabaseUrl,
} from "./googleAuthHelpers";

WebBrowser.maybeCompleteAuthSession();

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
    return {
      status: "error",
      message:
        "Google Sign-In is not configured yet (set EXPO_PUBLIC_SUPABASE_ANON_KEY and enable Google in Supabase Auth).",
    };
  }

  const supabaseUrl = normalizeSupabaseUrl(process.env.EXPO_PUBLIC_SUPABASE_URL);
  const redirectUrl = Linking.createURL("auth/callback");
  const authUrl = buildSupabaseGoogleAuthUrl(supabaseUrl, redirectUrl);

  const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
  if (result.type === "cancel" || result.type === "dismiss") {
    return { status: "cancelled" };
  }
  if (result.type !== "success" || !result.url) {
    return { status: "error", message: "Google sign-in did not complete." };
  }

  const parsed = extractAccessTokenFromUrl(result.url);
  if (parsed.kind === "error") {
    return { status: "error", message: parsed.message };
  }
  if (parsed.kind !== "token") {
    return { status: "error", message: "No Google session token was returned." };
  }

  return exchangeSupabaseAccessToken(parsed.accessToken);
}

/** Completes Supabase OAuth login/sign-up with Floracle's backend, optionally passing 5-digit ZIP. */
export async function exchangeSupabaseAccessToken(
  accessToken: string,
  zipcode?: string,
): Promise<GoogleOAuthExchangeResult> {
  try {
    const res = await fetch(`${getApiUrl()}/api/users/oauth/supabase`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken, zipcode: zipcode?.trim() || undefined }),
    });
    const data = await res.json().catch(() => null);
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
      return { status: "error", message: msg };
    }
    return {
      status: "success",
      user: data.user as User,
      isNewUser: Boolean(data.isNewUser),
    };
  } catch {
    return {
      status: "error",
      message: "Can't reach the Floracle server. Check Server settings.",
    };
  }
}
