import * as Device from "expo-device";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AnimatedWallpaper from "../Components/AnimatedWallpaper";
import BackButton from "../Components/BackButton";
import FormField from "../Components/FormField";
import KeyboardScreen from "../Components/KeyboardScreen";
import { D, F, R } from "../Components/dashTheme";
import {
  DEFAULT_API_URL,
  getApiUrl,
  isLocalOnlyUrl,
  normalizeApiUrl,
  resetApiUrl,
  setApiUrl,
} from "../config";

type Check = { state: "idle" | "testing" } | { state: "done"; ok: boolean; message: string };

// Any HTTP response, even an error page, shows the server can be reached.
async function checkServer(url: string): Promise<Check> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${url}/api/plants/browse`, { signal: controller.signal });
    return { state: "done", ok: true, message: `Reached the server (HTTP ${res.status}).` };
  } catch {
    return {
      state: "done",
      ok: false,
      message:
        "Could not reach the server. Check the address, that the backend is running, and that this device is on the same Wi-Fi.",
    };
  } finally {
    clearTimeout(timer);
  }
}

// Lets the backend address be changed without rebuilding the app, for testing against a
// server on your own computer. Reachable from the sign-in screen and from Settings.
export default function Server() {
  const { top } = useSafeAreaInsets();
  const [draft, setDraft] = useState(getApiUrl());
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [error, setError] = useState("");

  const url = normalizeApiUrl(draft);
  const localOnly = !!url && isLocalOnlyUrl(url) && Device.isDevice;

  const onChange = (v: string) => {
    setDraft(v);
    setCheck({ state: "idle" });
    setError("");
  };

  const test = async () => {
    setCheck({ state: "testing" });
    setCheck(await checkServer(url));
  };

  const save = async () => {
    if (!(await setApiUrl(draft))) {
      setError("Enter an address that starts with http:// or https://");
      return;
    }
    router.canGoBack() ? router.back() : router.replace("/");
  };

  const reset = async () => {
    await resetApiUrl();
    setDraft(DEFAULT_API_URL);
    setCheck({ state: "idle" });
    setError("");
  };

  return (
    <AnimatedWallpaper>
      <KeyboardScreen contentContainerStyle={{ paddingTop: top + 8 }}>
        <View style={s.back}>
          <BackButton />
        </View>
        <View style={s.content}>
          <View style={s.headline}>
            <Text style={s.title} accessibilityRole="header">
              Server
            </Text>
            <Text style={s.sub}>
              Where the app and your sensors send data. For testing, use your computer's
              address on this Wi-Fi.
            </Text>
          </View>

          <View style={s.form}>
            <FormField
              label="Backend address"
              value={draft}
              onChangeText={onChange}
              placeholder="http://192.168.1.20:8080"
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {localOnly && (
              <Text style={s.warn}>
                localhost and 10.0.2.2 only work in a simulator or emulator. On a phone, use
                your computer's address, for example http://192.168.1.20:8080.
              </Text>
            )}
            {!!error && <Text style={s.error}>{error}</Text>}
            {check.state === "done" && (
              <Text style={[s.result, { color: check.ok ? D.greenText : D.redText }]}>
                {check.message}
              </Text>
            )}
          </View>

          <View style={s.actions}>
            <Pressable
              onPress={save}
              disabled={!url}
              accessibilityRole="button"
              style={({ pressed }) => [s.btn, !url && { opacity: 0.4 }, pressed && { opacity: 0.82 }]}
            >
              <Text style={s.btnText}>Save</Text>
            </Pressable>
            <Pressable
              onPress={test}
              disabled={!url || check.state === "testing"}
              accessibilityRole="button"
              style={({ pressed }) => [
                s.btn,
                s.btnSecondary,
                !url && { opacity: 0.4 },
                pressed && { opacity: 0.82 },
              ]}
            >
              {check.state === "testing" ? (
                <ActivityIndicator color={D.ink} />
              ) : (
                <Text style={[s.btnText, { color: D.ink }]}>Test connection</Text>
              )}
            </Pressable>
            <Pressable onPress={reset} hitSlop={8} accessibilityRole="button" style={s.resetBtn}>
              <Text style={s.resetText}>Reset to default</Text>
              <Text style={s.resetValue}>{DEFAULT_API_URL}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardScreen>
    </AnimatedWallpaper>
  );
}

const s = StyleSheet.create({
  back: { paddingHorizontal: 20 },
  content: { paddingHorizontal: 28, paddingVertical: 24, gap: 28 },
  headline: { gap: 8 },
  title: { fontFamily: F.x, fontSize: 36, lineHeight: 42, letterSpacing: -0.5, color: D.ink },
  sub: { fontFamily: F.r, fontSize: 16, lineHeight: 23, color: D.sub },
  form: { gap: 8 },
  warn: { fontFamily: F.r, fontSize: 13, lineHeight: 19, color: D.sub },
  error: { fontFamily: F.r, fontSize: 14, color: D.redText },
  result: { fontFamily: F.r, fontSize: 14, lineHeight: 20 },
  actions: { gap: 12 },
  btn: {
    height: 56,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  btnSecondary: { backgroundColor: D.raised },
  btnText: { fontFamily: F.d, fontSize: 18, color: D.onPrimary },
  resetBtn: { alignItems: "center", gap: 2, paddingVertical: 6 },
  resetText: { fontFamily: F.m, fontSize: 15, color: D.sub },
  resetValue: { fontFamily: F.r, fontSize: 12, color: D.faint },
});
