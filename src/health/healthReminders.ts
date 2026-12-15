// "Check again" reminders: real local notifications, scheduled on this phone with
// expo-notifications. They need no server and no Firebase. Permission is only asked the
// first time the user turns a reminder on.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, Platform } from "react-native";

export type ReminderKind = "plan" | "recheck";

// plan: after making a treatment plan. recheck: after a healthy check.
export const REMINDER_DAYS: Record<ReminderKind, number> = { plan: 3, recheck: 14 };

const CHANNEL = "health";
const key = (vesselId: string, kind: ReminderKind) => `floracle_health_reminder_v1:${vesselId}:${kind}`;
type Saved = { id: string; fireAt: number };

async function load(vesselId: string, kind: ReminderKind): Promise<Saved | null> {
  try {
    const raw = await AsyncStorage.getItem(key(vesselId, kind));
    const saved = raw ? (JSON.parse(raw) as Saved) : null;
    return saved && saved.fireAt > Date.now() ? saved : null; // a reminder in the past is off
  } catch {
    return null;
  }
}

async function allowed(): Promise<boolean> {
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return true;
  if (!now.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function cancel(vesselId: string, kind: ReminderKind) {
  const saved = await load(vesselId, kind);
  if (saved) {
    try {
      await Notifications.cancelScheduledNotificationAsync(saved.id);
    } catch {}
  }
  try {
    await AsyncStorage.removeItem(key(vesselId, kind));
  } catch {}
}

// Schedules the reminder. Returns false, and explains why, if notifications are not allowed.
async function schedule(vesselId: string, kind: ReminderKind, plantName: string): Promise<boolean> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Health reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  if (!(await allowed())) {
    Alert.alert(
      "Notifications are off",
      "To get a reminder, allow notifications for Floracle in your phone's Settings.",
      [
        { text: "Not now", style: "cancel" },
        { text: "Open Settings", onPress: () => Linking.openSettings() },
      ],
    );
    return false;
  }
  await cancel(vesselId, kind); // never two of the same reminder
  const days = REMINDER_DAYS[kind];
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: kind === "plan" ? `How is ${plantName} doing?` : `Time to check on ${plantName}`,
      body:
        kind === "plan"
          ? "It's been 3 days. Take a photo to see if the treatment is working."
          : "Take a quick photo to make sure it's still healthy.",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: days * 86400,
      channelId: CHANNEL,
    },
  });
  try {
    await AsyncStorage.setItem(key(vesselId, kind), JSON.stringify({ id, fireAt: Date.now() + days * 86400000 }));
  } catch {}
  return true;
}

// A reminder toggle for one pot.
export function useReminder(vesselId: string | undefined, kind: ReminderKind, plantName: string) {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!vesselId) return;
    let alive = true;
    load(vesselId, kind).then((s) => alive && setOn(!!s));
    return () => {
      alive = false;
    };
  }, [vesselId, kind]);

  const toggle = useCallback(async () => {
    if (!vesselId || busy) return;
    setBusy(true);
    try {
      if (on) {
        await cancel(vesselId, kind);
        setOn(false);
      } else {
        setOn(await schedule(vesselId, kind, plantName));
      }
    } catch {
      Alert.alert("Reminder not set", "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }, [vesselId, kind, plantName, on, busy]);

  return { on, busy, toggle };
}
