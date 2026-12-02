import { Ionicons } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { D, F, R } from "./dashTheme";
import { isMockSensorId } from "../mock";

// Row that opens a sensor's own page (send interval, pause, calibration).
export default function SensorLink({ label, sensorId }: { label: string; sensorId: string }) {
  // A pretend sensor from mock data has no device to open.
  if (isMockSensorId(sensorId)) return null;
  return (
    <Pressable
      onPress={() => router.push(`/sensors/${encodeURIComponent(sensorId)}` as Href)}
      accessibilityRole="button"
      accessibilityLabel={`${label} settings`}
      style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}
    >
      <Ionicons name="hardware-chip-outline" size={18} color={D.sub} />
      <View style={{ flex: 1 }}>
        <Text style={s.title}>{label}</Text>
        <Text style={s.id} numberOfLines={1}>
          {sensorId}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={D.faint} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 16,
    borderRadius: R.card,
    backgroundColor: D.card,
  },
  title: { fontFamily: F.m, fontSize: 15, color: D.ink },
  id: { fontFamily: F.r, fontSize: 11, color: D.faint },
});
