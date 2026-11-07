import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { SensorKind } from "../ble";
import { D, F, R, SHADOW } from "./dashTheme";

const COPY: Record<SensorKind, { title: string; empty: string }> = {
  vessel: {
    title: "Plant sensor",
    empty: "Optional. Without one, this plant shows sample readings.",
  },
  zone: {
    title: "Room sensor",
    empty: "Optional. Measures temperature, humidity and light for the whole zone.",
  },
};

// Setup-step card that opens Bluetooth pairing. Shows the paired sensor's ID once connected.
export default function SensorPairRow({
  kind,
  sensorId,
}: {
  kind: SensorKind;
  sensorId?: string;
}) {
  const { title, empty } = COPY[kind];
  return (
    <Pressable
      onPress={() => router.push(`/setup/sensor?kind=${kind}`)}
      accessibilityRole="button"
      accessibilityLabel={sensorId ? `${title} connected. Change` : `Connect a ${title.toLowerCase()}`}
      style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]}
    >
      <View style={[s.icon, !!sensorId && s.iconOn]}>
        <Ionicons
          name={sensorId ? "checkmark" : "bluetooth"}
          size={20}
          color={sensorId ? D.sage : D.blue}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.title}>{title}</Text>
        <Text style={s.sub}>{sensorId ? `Connected, ID ${sensorId}` : empty}</Text>
      </View>
      <Text style={s.action}>{sensorId ? "Change" : "Connect"}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: R.card,
    backgroundColor: D.card,
    ...SHADOW,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
  },
  iconOn: { backgroundColor: D.sageSoft },
  title: { fontFamily: F.d, fontSize: 17, color: D.ink },
  sub: { fontFamily: F.r, fontSize: 13, lineHeight: 18, color: D.sub, marginTop: 2 },
  action: { fontFamily: F.m, fontSize: 15, color: D.primary },
});
