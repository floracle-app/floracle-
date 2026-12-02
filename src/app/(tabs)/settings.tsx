import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import { useTabBarSpace } from "../../Components/FloatingTabBar";
import { alpha, D, F, R, SHADOW } from "../../Components/dashTheme";
import { clearCurrentUserId, getCurrentUserId } from "../../auth";
import { unregisterPushToken } from "../../services/pushToken";
import { useApiUrl } from "../../config";
import { clearSession } from "../../session";
import { resetGarden } from "../../store/garden";
import { useNotificationSetting } from "../../Components/useNotificationSetting";
import { setMockData, useMockData } from "../../mock";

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
  const { top } = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const { enabled: notifOn, toggle: toggleNotif } = useNotificationSetting();
  const apiUrl = useApiUrl();
  const mockOn = useMockData();
  const handleLogout = async () => {
    const userId = getCurrentUserId();
    if (userId) await unregisterPushToken(userId);
    clearCurrentUserId();
    resetGarden();
    await clearSession();
    router.replace("/");
  };

  return (
    <AnimatedWallpaper>
      <ScrollView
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
          <Row icon="person-outline" label="Profile" />
          <View style={s.divider} />
          <Row icon="lock-closed-outline" label="Change password" />
          <View style={s.divider} />
          <Row icon="mail-outline" label="Alert notifications"
               value={notifOn === null ? "…" : notifOn ? "On" : "Off"}
               onPress={toggleNotif} />
        </View>

        <Text style={s.section}>Garden</Text>
        <View style={s.card}>
          <Row icon="thermometer-outline" label="Units" value="°F / in" />
          <View style={s.divider} />
          <Row icon="time-outline" label="Watering reminders" value="Daily" />
          <View style={s.divider} />
          <Row
            icon="hardware-chip-outline"
            label="Sensor devices"
            onPress={() => router.push("/sensors")}
          />
        </View>

        <Text style={s.section}>App</Text>
        <View style={s.card}>
          <Row icon="information-circle-outline" label="About Floracle" />
          <View style={s.divider} />
          <Row
            icon="server-outline"
            label="Server"
            value={apiUrl.replace(/^https?:\/\//, "")}
            onPress={() => router.push("/server")}
          />
          <View style={s.divider} />
          {/* Development builds only: made-up readings on every plant and zone, shown on
              this phone only and never sent to the backend. */}
          {__DEV__ && (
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
});
