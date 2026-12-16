import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import BackButton from "../../Components/BackButton";
import { D, F, R, SHADOW } from "../../Components/dashTheme";
import { SproutImage } from "../../Components/sprout/SproutImage";
import { listSensors, useZones } from "../../store/garden";

// Every sensor paired to a plant or zone, named after what it measures. Tap one to change
// how often it sends readings.
export default function Sensors() {
  const { top } = useSafeAreaInsets();
  const sensors = listSensors(useZones());

  return (
    <AnimatedWallpaper>
      <ScrollView
        contentContainerStyle={{ paddingTop: top + 8, paddingBottom: 60 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.back}>
          <BackButton />
        </View>
        <Text style={s.heading} accessibilityRole="header">
          Sensor devices
        </Text>

        {sensors.length === 0 ? (
          <View style={s.empty}>
            <SproutImage pose="laptop" size={96} float style={{ marginBottom: 6 }} />
            <Text style={s.emptyTitle}>No sensors yet</Text>
            <Text style={s.emptySub}>
              Connect a sensor while you add a plant or a zone, and it will show up here.
            </Text>
          </View>
        ) : (
          <View style={s.card}>
            {sensors.map((x, i) => (
              <View key={x.sensorId}>
                {i > 0 && <View style={s.divider} />}
                <Pressable
                  onPress={() => router.push(`/sensors/${encodeURIComponent(x.sensorId)}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`${x.title}, ${x.subtitle}`}
                  style={({ pressed }) => [s.row, pressed && { opacity: 0.65 }]}
                >
                  <View style={s.rowIcon}>
                    <Ionicons
                      name={x.kind === "vessel" ? "water-outline" : "sunny-outline"}
                      size={20}
                      color={D.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowTitle}>{x.title}</Text>
                    <Text style={s.rowSub}>{x.subtitle}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={D.faint} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </AnimatedWallpaper>
  );
}

const s = StyleSheet.create({
  back: { paddingHorizontal: 20 },
  heading: {
    fontFamily: F.x,
    fontSize: 32,
    letterSpacing: -0.4,
    color: D.ink,
    paddingHorizontal: 20,
    marginTop: 8,
    marginBottom: 16,
  },
  card: {
    marginHorizontal: 16,
    backgroundColor: D.card,
    borderRadius: R.card,
    paddingHorizontal: 18,
    ...SHADOW,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingVertical: 6 },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { fontFamily: F.m, fontSize: 16, color: D.ink },
  rowSub: { fontFamily: F.r, fontSize: 13, color: D.sub, marginTop: 1 },
  divider: { height: 1, backgroundColor: D.line },
  empty: { marginHorizontal: 24, marginTop: 24, gap: 6 },
  emptyTitle: { fontFamily: F.d, fontSize: 20, color: D.ink },
  emptySub: { fontFamily: F.r, fontSize: 15, lineHeight: 22, color: D.sub },
});
