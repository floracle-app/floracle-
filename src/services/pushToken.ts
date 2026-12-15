// Registers this phone's Expo push token with the backend so alerts can be pushed to it.
// Remote push needs a development build on a physical Android device (not Expo Go or an emulator).
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { getApiUrl } from "../config";

// Show alerts that arrive while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function getToken(): Promise<string | null> {
  // Android only for now: the iOS build has no push entitlement (see plugins/withoutIosPush.js).
  if (Platform.OS !== "android" || !Device.isDevice) return null;

  // Android 13+ only shows the permission prompt once a channel exists.
  await Notifications.setNotificationChannelAsync("default", {
    name: "Alerts",
    importance: Notifications.AndroidImportance.MAX,
  });

  const { status: existing } = await Notifications.getPermissionsAsync();
  const status =
    existing === "granted"
      ? existing
      : (await Notifications.requestPermissionsAsync()).status;
  if (status !== "granted") return null;

  // Set by `eas init` in app.json under expo.extra.eas.projectId.
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    console.warn("Push token skipped: no EAS projectId in app.json (run `eas init`).");
    return null;
  }

  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

// Best effort: never throws, so a push problem can't break login.
export async function registerPushToken(userId: string): Promise<void> {
  try {
    const token = await getToken();
    if (!token) return;
    const res = await fetch(`${getApiUrl()}/api/users/${userId}/push-token`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (!res.ok) console.warn(`Saving push token failed: ${res.status}`);
  } catch (e) {
    console.warn("Push token registration failed", e);
  }
}

// Call on sign-out so the next person on this phone doesn't get this user's alerts.
export async function unregisterPushToken(userId: string): Promise<void> {
  try {
    await fetch(`${getApiUrl()}/api/users/${userId}/push-token`, { method: "DELETE" });
  } catch (e) {
    console.warn("Push token removal failed", e);
  }
}
