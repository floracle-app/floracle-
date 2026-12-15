import { Href, router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { D, F, R, SHADOW } from "./dashTheme";
import { isMockSensorId } from "../mock";
import { ART, RATIO } from "./plantPageArt";

// Row that opens a sensor's own page (send interval, pause, calibration).
export default function SensorLink({ label, sensorId }: { label: string; sensorId: string }) {
  // A pretend sensor from mock data has no device to open.
  if (isMockSensorId(sensorId)) return null;
  return (
    <Pressable
      onPress={() => router.push(`/sensors/${encodeURIComponent(sensorId)}` as Href)}
      accessibilityRole="button"
      accessibilityLabel={`${label} settings`}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: D.raised }]}
    >
      <Image source={ART.sensor} style={{ width: 28 * RATIO.sensor, height: 28 }} accessible={false} />
      <View style={{ flex: 1 }}>
        <Text style={s.title}>{label}</Text>
        <Text style={s.id} numberOfLines={1}>
          {sensorId}
        </Text>
      </View>
      <Image source={ART.chevron} style={{ width: 16 * RATIO.chevron, height: 16 }} accessible={false} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 72,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 20,
    borderRadius: R.card,
    backgroundColor: D.card,
    ...SHADOW,
  },
  title: { fontFamily: F.d, fontSize: 18, color: D.ink },
  id: { fontFamily: F.r, fontSize: 13, color: D.sub, marginTop: 2, fontVariant: ["tabular-nums"] },
});
