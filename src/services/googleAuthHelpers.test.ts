import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSupabaseGoogleAuthUrl,
  DEFAULT_SUPABASE_ANON_KEY,
  DEFAULT_SUPABASE_URL,
  extractAccessTokenFromUrl,
  isValidZip,
  normalizeSupabaseAnonKey,
  normalizeSupabaseUrl,
  redactTokens,
} from "./googleAuthHelpers.ts";

test("redactTokens hides token values but keeps the rest of the URL", () => {
  const url =
    "floracle://auth/callback#access_token=abc.def&expires_in=3600&refresh_token=xyz&token_type=bearer";
  assert.equal(
    redactTokens(url),
    "floracle://auth/callback#access_token=<redacted>&expires_in=3600&refresh_token=<redacted>&token_type=bearer",
  );
  assert.equal(redactTokens("floracle://auth/callback?error=access_denied"), "floracle://auth/callback?error=access_denied");
});

test("normalizeSupabaseUrl and key default to Floracle Supabase project", () => {
  assert.equal(normalizeSupabaseUrl(undefined), DEFAULT_SUPABASE_URL);
  assert.equal(normalizeSupabaseUrl("https://abc.supabase.co/"), "https://abc.supabase.co");
  assert.equal(normalizeSupabaseAnonKey(undefined), DEFAULT_SUPABASE_ANON_KEY);
  assert.equal(normalizeSupabaseAnonKey("sb_custom"), "sb_custom");
});

test("buildSupabaseGoogleAuthUrl encodes redirect URL cleanly", () => {
  const url = buildSupabaseGoogleAuthUrl("https://proj.supabase.co", "floracle://auth/callback");
  assert.equal(
    url,
    "https://proj.supabase.co/auth/v1/authorize?provider=google&redirect_to=floracle%3A%2F%2Fauth%2Fcallback&prompt=select_account",
  );
});

test("extractAccessTokenFromUrl parses fragment token and OAuth errors", () => {
  assert.deepEqual(
    extractAccessTokenFromUrl("floracle://auth/callback#access_token=jwt123&token_type=bearer"),
    { kind: "token", accessToken: "jwt123" },
  );
  assert.deepEqual(
    extractAccessTokenFromUrl("floracle://auth/callback?error=access_denied&error_description=User+cancelled"),
    { kind: "error", message: "User cancelled" },
  );
  assert.deepEqual(extractAccessTokenFromUrl("floracle://auth/callback"), { kind: "empty" });
});

test("isValidZip requires exactly 5 digits", () => {
  assert.equal(isValidZip("10001"), true);
  assert.equal(isValidZip(" 07030 "), true);
  assert.equal(isValidZip("1000"), false);
  assert.equal(isValidZip("1000a"), false);
});
