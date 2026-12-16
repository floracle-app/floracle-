import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import { useTabBarSpace } from "../../Components/FloatingTabBar";
import { useTour, useTourScroller, useTourTarget } from "../../Components/tour/useTourTarget";
import { alpha, D, F, R, SHADOW } from "../../Components/dashTheme";
import {
  clearCurrentUserId,
  getCurrentProfile,
  getCurrentUserId,
  setCurrentProfile,
  subscribeAuthChange,
  type UserProfile,
} from "../../auth";
import { getApiUrl, useApiUrl } from "../../config";
import { unregisterPushToken } from "../../services/pushToken";
import { ALERT_LABEL, alertModeFor, formatNudgeTime } from "../../services/notificationSettingHelpers";
import { updateUserPassword, updateUserUnits } from "../../services/userAccount";
import {
  formatUnitsSummary,
  validatePasswordChange,
} from "../../services/userAccountHelpers";
import { clearSession, saveSession } from "../../session";
import { resetGarden } from "../../store/garden";
import { useNotificationSetting } from "../../Components/useNotificationSetting";
import { resetMockData, setMockData, useMockData } from "../../mock";
import type { User } from "../../types/api";

type RowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
  destructive?: boolean;
};

function Row({ icon, label, value, onPress, destructive }: RowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [s.row, pressed && onPress && { opacity: 0.65 }]}
      accessibilityRole={onPress ? "button" : "none"}
    >
      <View style={[s.rowIcon, destructive && { backgroundColor: alpha(D.red, 0.14) }]}>
        <Ionicons name={icon} size={20} color={destructive ? D.red : D.primary} />
      </View>
      <Text style={[s.rowLabel, destructive && { color: D.red }]}>{label}</Text>
      {value ? <Text style={s.rowValue} numberOfLines={1}>{value}</Text> : null}
      {!destructive && <Ionicons name="chevron-forward" size={18} color={D.faint} />}
    </Pressable>
  );
}

export default function Settings() {
  const { top, bottom } = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const {
    enabled: notifOn,
    nudgeTime,
    toggle: toggleNotif,
    cycleNudgeTime,
    cycleAlertMode,
  } = useNotificationSetting();
  const apiUrl = useApiUrl();
  const mockOn = useMockData();
  // Walkthrough: its last two steps point at these rows, and the list may need scrolling.
  const { start: startWalkthrough } = useTour();
  const settingsScroll = useTourScroller("settings");
  const alertsTarget = useTourTarget("settings.alerts");
  const replayTarget = useTourTarget("settings.replay");
  const [profile, setProfile] = useState<UserProfile>(() => getCurrentProfile());
  const [userId, setUserId] = useState<string | null>(() => getCurrentUserId());
  const [sheet, setSheet] = useState<"profile" | "about" | "units" | "password" | null>(null);
  const [unitTemp, setUnitTemp] = useState<"C" | "F">(profile.tempUnit);
  const [unitPot, setUnitPot] = useState<"in" | "cm">(profile.potSizeUnit);
  const [savingUnits, setSavingUnits] = useState(false);
  const [unitsError, setUnitsError] = useState("");
  const [pwCurrent, setPwCurrent] = useState("");
  const [pwNext, setPwNext] = useState("");
  const [pwConfirm, setPwConfirm] = useState("");
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  const syncAuth = useCallback(() => {
    setUserId(getCurrentUserId());
    setProfile(getCurrentProfile());
  }, []);

  useEffect(() => subscribeAuthChange(syncAuth), [syncAuth]);
  useFocusEffect(syncAuth);

  // Hydrate missing profile details (lastName, email) for the current signed-in account.
  const openProfile = useCallback(() => {
    setSheet("profile");
    const uid = getCurrentUserId();
    if (!uid) return;
    if (profile.email && profile.lastName) return;
    fetch(`${getApiUrl()}/api/users/${encodeURIComponent(uid)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((u: User | null) => {
        if (!u || getCurrentUserId() !== uid) return;
        setCurrentProfile(u);
        void saveSession();
      })
      .catch(() => {});
  }, [profile.email, profile.lastName]);

  const openUnits = () => {
    setUnitTemp(profile.tempUnit);
    setUnitPot(profile.potSizeUnit);
    setUnitsError("");
    setSheet("units");
  };

  const saveUnits = async () => {
    const uid = getCurrentUserId();
    if (!uid) return;
    setSavingUnits(true);
    setUnitsError("");
    try {
      await updateUserUnits(uid, { tempUnit: unitTemp, potSizeUnit: unitPot });
      setSheet(null);
    } catch (e) {
      setUnitsError(e instanceof Error ? e.message : "Could not save units.");
    } finally {
      setSavingUnits(false);
    }
  };

  const openPassword = () => {
    setPwCurrent("");
    setPwNext("");
    setPwConfirm("");
    setPwError("");
    setPwSuccess("");
    setSheet("password");
  };

  const savePassword = async () => {
    const uid = getCurrentUserId();
    if (!uid) return;
    const msg = validatePasswordChange(pwCurrent, pwNext, pwConfirm);
    if (msg) {
      setPwError(msg);
      return;
    }
    setSavingPw(true);
    setPwError("");
    try {
      await updateUserPassword(uid, pwCurrent, pwNext);
      setPwSuccess("Password updated.");
      setTimeout(() => setSheet(null), 650);
    } catch (e) {
      setPwError(e instanceof Error ? e.message : "Could not update password.");
    } finally {
      setSavingPw(false);
    }
  };

  const handleLogout = async () => {
    const uid = getCurrentUserId();
    if (uid) await unregisterPushToken(uid);
    resetMockData();
    clearCurrentUserId();
    resetGarden();
    await clearSession();
    router.replace("/");
  };

  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(" ") || undefined;
  const unitsValue = formatUnitsSummary(profile.tempUnit, profile.potSizeUnit);
  const reminderValue = formatNudgeTime(nudgeTime, notifOn);
  const alertMode = alertModeFor(nudgeTime, notifOn);

  return (
    <AnimatedWallpaper>
      <ScrollView
        {...settingsScroll}
        style={{ flex: 1 }}
        // Room for the floating tab bar plus a gap, so Sign out scrolls clear of it.
        contentContainerStyle={{ paddingTop: top + 20, paddingBottom: tabBarSpace + 24 }}
        showsVerticalScrollIndicator={false}
        // The list is about one screen tall, so it may fit with nothing to scroll.
        // Bounce (iOS) and stretch (Android) still let it respond to a drag.
        alwaysBounceVertical
        overScrollMode="always"
      >
        <Text style={s.heading}>Settings</Text>

        <Text style={s.section}>Account</Text>
        <View style={s.card}>
          <Row
            icon="person-outline"
            label="Profile"
            value={profile.firstName ?? undefined}
            onPress={openProfile}
          />
          <View style={s.divider} />
          <Row icon="lock-closed-outline" label="Change password" onPress={userId ? openPassword : undefined} />
          <View style={s.divider} />
          <View {...alertsTarget}>
            <Row
              icon="mail-outline"
              label="Alert notifications"
              value={alertMode === null ? "…" : ALERT_LABEL[alertMode]}
              onPress={alertMode === null ? undefined : cycleAlertMode}
            />
          </View>
        </View>

        <Text style={s.section}>Garden</Text>
        <View style={s.card}>
          <Row icon="thermometer-outline" label="Units" value={unitsValue} onPress={userId ? openUnits : undefined} />
          <View style={s.divider} />
          <Row
            icon="time-outline"
            label="Watering reminders"
            value={reminderValue}
            onPress={notifOn === null ? undefined : cycleNudgeTime}
          />
          <View style={s.divider} />
          <Row
            icon="hardware-chip-outline"
            label="Sensor devices"
            onPress={() => router.push("/sensors")}
          />
        </View>

        <Text style={s.section}>App</Text>
        <View style={s.card}>
          <View {...replayTarget}>
            <Row icon="trail-sign-outline" label="Replay walkthrough" onPress={startWalkthrough} />
          </View>
          <View style={s.divider} />
          <Row
            icon="information-circle-outline"
            label="About Floracle"
            onPress={() => setSheet("about")}
          />
          <View style={s.divider} />
          <Row
            icon="server-outline"
            label="Server"
            value={apiUrl.replace(/^https?:\/\//, "")}
            onPress={() => router.push("/server")}
          />
          <View style={s.divider} />
          {/* Development builds only: per-account made-up readings shown on this phone
              only and never sent to the backend. */}
          {__DEV__ && userId && (
            <>
              <Row
                icon="flask-outline"
                label="Mock sensor data"
                value={mockOn ? "On" : "Off"}
                onPress={() => setMockData(!mockOn)}
              />
              <View style={s.divider} />
            </>
          )}
          <Row
            icon="log-out-outline"
            label="Sign out"
            onPress={handleLogout}
            destructive
          />
        </View>
      </ScrollView>

      <Modal
        visible={sheet !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSheet(null)}
      >
        <Pressable style={s.backdrop} onPress={() => setSheet(null)}>
          <View style={{ flex: 1 }} />
          <Pressable
            style={[s.sheet, { paddingBottom: Math.max(bottom, 20) }]}
            onPress={() => {}}
          >
            <View style={s.grab} />
            {sheet === "profile" ? (
              <>
                <Text style={s.sheetTitle}>Account Profile</Text>
                <Text style={s.sheetMeta}>Name: {fullName ?? "Not set"}</Text>
                <Text style={s.sheetMeta}>Email: {profile.email ?? "Signed in"}</Text>
                <Text style={s.sheetMeta}>ZIP Code: {profile.zipcode ?? "Not set"}</Text>
                <Text style={s.sheetMeta}>Units: {unitsValue}</Text>
                <Pressable
                  onPress={() => setSheet(null)}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.sheetClose, pressed && { opacity: 0.8 }]}
                >
                  <Text style={s.sheetCloseText}>Done</Text>
                </Pressable>
              </>
            ) : sheet === "units" ? (
              <>
                <Text style={s.sheetTitle}>Measurement Units</Text>
                <Text style={s.sheetMeta}>Temperature</Text>
                <View style={s.chipRow}>
                  {(["F", "C"] as const).map((u) => (
                    <Pressable
                      key={u}
                      onPress={() => setUnitTemp(u)}
                      style={[s.chip, unitTemp === u && s.chipOn]}
                    >
                      <Text style={[s.chipText, unitTemp === u && s.chipTextOn]}>
                        {u === "F" ? "Fahrenheit (°F)" : "Celsius (°C)"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={s.sheetMeta}>Pot size</Text>
                <View style={s.chipRow}>
                  {(["in", "cm"] as const).map((u) => (
                    <Pressable
                      key={u}
                      onPress={() => setUnitPot(u)}
                      style={[s.chip, unitPot === u && s.chipOn]}
                    >
                      <Text style={[s.chipText, unitPot === u && s.chipTextOn]}>
                        {u === "in" ? "Inches (in)" : "Centimeters (cm)"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {unitsError ? <Text style={s.sheetError}>{unitsError}</Text> : null}
                <Pressable
                  onPress={saveUnits}
                  disabled={savingUnits}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.sheetClose, pressed && { opacity: 0.8 }]}
                >
                  {savingUnits ? (
                    <ActivityIndicator color={D.onPrimary} />
                  ) : (
                    <Text style={s.sheetCloseText}>Save units</Text>
                  )}
                </Pressable>
              </>
            ) : sheet === "password" ? (
              <>
                <Text style={s.sheetTitle}>Change Password</Text>
                <TextInput
                  style={s.input}
                  placeholder="Current password (blank if Google sign-in)"
                  placeholderTextColor={D.faint}
                  secureTextEntry
                  value={pwCurrent}
                  onChangeText={setPwCurrent}
                />
                <TextInput
                  style={s.input}
                  placeholder="New password (min 8 characters)"
                  placeholderTextColor={D.faint}
                  secureTextEntry
                  value={pwNext}
                  onChangeText={setPwNext}
                />
                <TextInput
                  style={s.input}
                  placeholder="Confirm new password"
                  placeholderTextColor={D.faint}
                  secureTextEntry
                  value={pwConfirm}
                  onChangeText={setPwConfirm}
                />
                {pwError ? <Text style={s.sheetError}>{pwError}</Text> : null}
                {pwSuccess ? <Text style={s.sheetSuccess}>{pwSuccess}</Text> : null}
                <Pressable
                  onPress={savePassword}
                  disabled={savingPw}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.sheetClose, pressed && { opacity: 0.8 }]}
                >
                  {savingPw ? (
                    <ActivityIndicator color={D.onPrimary} />
                  ) : (
                    <Text style={s.sheetCloseText}>Update password</Text>
                  )}
                </Pressable>
              </>
            ) : (
              <>
                <Text style={s.sheetTitle}>About Floracle</Text>
                <Text style={s.sheetMeta}>
                  Smart houseplant telemetry, ML watering forecasts, and plant health diagnostics.
                </Text>
                <Text style={s.sheetMeta}>Version 1.0.0</Text>
                <Pressable
                  onPress={() => setSheet(null)}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.sheetClose, pressed && { opacity: 0.8 }]}
                >
                  <Text style={s.sheetCloseText}>Done</Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </AnimatedWallpaper>
  );
}

const s = StyleSheet.create({
  heading: {
    fontFamily: F.x,
    fontSize: 32,
    letterSpacing: -0.4,
    color: D.ink,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  section: {
    fontFamily: F.s,
    fontSize: 12,
    letterSpacing: 0.8,
    color: D.faint,
    paddingHorizontal: 20,
    marginTop: 28,
    marginBottom: 8,
  },
  card: {
    marginHorizontal: 16,
    backgroundColor: D.card,
    borderRadius: R.card,
    paddingHorizontal: 18,
    ...SHADOW,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingVertical: 4,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: {
    fontFamily: F.m,
    fontSize: 15,
    color: D.ink,
    flex: 1,
  },
  rowValue: {
    fontFamily: F.r,
    fontSize: 14,
    color: D.sub,
    maxWidth: "55%",
  },
  divider: {
    height: 1,
    backgroundColor: D.line,
    marginLeft: 48,
  },
  backdrop: {
    flex: 1,
    backgroundColor: alpha(D.shadow, 0.6),
  },
  sheet: {
    backgroundColor: D.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 10,
  },
  grab: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: D.faint,
    marginBottom: 8,
  },
  sheetTitle: {
    fontFamily: F.d,
    fontSize: 22,
    lineHeight: 28,
    color: D.ink,
    marginBottom: 4,
  },
  sheetMeta: {
    fontFamily: F.r,
    fontSize: 15,
    lineHeight: 22,
    color: D.sub,
  },
  sheetClose: {
    marginTop: 12,
    height: 48,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetCloseText: {
    fontFamily: F.d,
    fontSize: 16,
    color: D.onPrimary,
  },
  chipRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 4,
  },
  chip: {
    flex: 1,
    minHeight: 42,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: D.line,
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  chipOn: {
    borderColor: D.primary,
    backgroundColor: alpha(D.primary, 0.16),
  },
  chipText: {
    fontFamily: F.m,
    fontSize: 13,
    color: D.sub,
  },
  chipTextOn: {
    fontFamily: F.s,
    color: D.primary,
  },
  input: {
    minHeight: 46,
    borderRadius: R.tile,
    borderWidth: 1,
    borderColor: D.line,
    backgroundColor: D.raised,
    paddingHorizontal: 14,
    fontFamily: F.r,
    fontSize: 15,
    color: D.ink,
  },
  sheetError: {
    fontFamily: F.r,
    fontSize: 13,
    color: D.redText,
  },
  sheetSuccess: {
    fontFamily: F.s,
    fontSize: 13,
    color: D.greenText,
  },
});
