import { Ionicons } from "@expo/vector-icons";
import { Href, router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import BackButton from "../../Components/BackButton";
import { D, F, R, SHADOW } from "../../Components/dashTheme";
import { SproutImage } from "../../Components/sprout/SproutImage";
import SensorLink from "../../Components/SensorLink";
import { useReadings } from "../../Components/useReadings";
import { setPendingZone, useZones } from "../../store/garden";

const cToF = (c: number) => (c * 9) / 5 + 32;

// One zone: its room readings (temperature, humidity, light), its room sensor, and its plants.
export default function ZoneScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { top } = useSafeAreaInsets();
  const zone = useZones().find((z) => z.id === id);
  const { cur } = useReadings({ zoneSensorId: zone?.sensorId });

  const tiles = [
    {
      label: "Temperature",
      value: cur?.temp != null ? `${cToF(cur.temp).toFixed(1)}°F` : "—",
      side: cur?.temp != null ? `${cur.temp.toFixed(1)}°C` : "",
    },
    {
      label: "Humidity",
      value: cur?.humidity != null ? `${Math.round(cur.humidity)}%` : "—",
      side: "",
    },
    {
      label: "Light",
      value: cur?.lux != null ? `${Math.round(cur.lux).toLocaleString("en-US")} lux` : "—",
      side: "",
    },
  ];

  return (
    <AnimatedWallpaper>
      <ScrollView
        contentContainerStyle={{ paddingTop: top + 8, paddingBottom: 60 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.back}>
          <BackButton />
        </View>

        {!zone ? (
          <View style={s.pad}>
            <Text style={s.title}>Zone not found</Text>
            <Text style={s.sub}>This zone is no longer in your garden.</Text>
          </View>
        ) : (
          <>
            <View style={s.pad}>
              <Text style={s.title} accessibilityRole="header">
                {zone.name}
              </Text>
              <Text style={s.sub}>
                {zone.vessels.length} {zone.vessels.length === 1 ? "plant" : "plants"}
              </Text>
            </View>

            <View style={s.card}>
              <Text style={s.cardLabel}>ROOM READINGS</Text>
              {!zone.sensorId ? (
                <Text style={s.sub}>
                  No sensor. Connect a room sensor to see temperature, humidity and light.
                </Text>
              ) : (
                <>
                  {tiles.map((t) => (
                    <View key={t.label} style={s.tile}>
                      <Text style={s.tileLabel}>{t.label}</Text>
                      <Text style={s.tileValue}>{t.value}</Text>
                      {!!t.side && <Text style={s.tileSide}>{t.side}</Text>}
                    </View>
                  ))}
                  <Text style={s.hint}>
                    {cur?.at
                      ? `Updated ${cur.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
                      : "Waiting for the sensor to report."}
                  </Text>
                </>
              )}
            </View>

            {zone.sensorId && <SensorLink label="Room sensor" sensorId={zone.sensorId} />}

            <Text style={s.section}>Plants in this zone</Text>
            {zone.vessels.length === 0 ? (
              <View style={[s.pad, { marginTop: 14 }]}>
                <SproutImage pose="babySprout" size={88} float />
                <Text style={s.sub}>No plants yet.</Text>
                {/* Same path as Home's "Add a plant" with this zone picked: straight to the pot step. */}
                <Pressable
                  onPress={() => {
                    setPendingZone(zone.name);
                    router.push("/setup/vessel");
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Add a plant to ${zone.name}`}
                  style={({ pressed }) => [s.addBtn, pressed && { opacity: 0.85 }]}
                >
                  <Ionicons name="add" size={20} color={D.onPrimary} />
                  <Text style={s.addText}>Add a plant</Text>
                </Pressable>
              </View>
            ) : (
              <View style={s.list}>
                {zone.vessels.map((v) => (
                  <Pressable
                    key={v.id}
                    onPress={() =>
                      router.push({ pathname: "/vessel/[id]", params: { id: v.id } } as Href)
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`${v.nickname}, open details`}
                    style={({ pressed }) => [s.plantRow, pressed && { opacity: 0.85 }]}
                  >
                    <Ionicons name="leaf-outline" size={18} color={D.sub} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.plantName} numberOfLines={1}>
                        {v.nickname}
                      </Text>
                      <Text style={s.hint} numberOfLines={1}>
                        {v.sensorId ? v.plantName : `${v.plantName} · No sensor`}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={D.faint} />
                  </Pressable>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </AnimatedWallpaper>
  );
}

const s = StyleSheet.create({
  back: { paddingHorizontal: 20 },
  pad: { paddingHorizontal: 20, marginTop: 8, gap: 4 },
  title: { fontFamily: F.x, fontSize: 32, letterSpacing: -0.4, color: D.ink },
  sub: { fontFamily: F.r, fontSize: 15, lineHeight: 22, color: D.sub },
  card: {
    marginHorizontal: 16,
    marginTop: 20,
    padding: 20,
    borderRadius: R.card,
    backgroundColor: D.card,
    gap: 12,
    ...SHADOW,
  },
  cardLabel: { fontFamily: F.s, fontSize: 12, letterSpacing: 1, color: D.sub },
  tile: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  tileLabel: { fontFamily: F.m, fontSize: 15, color: D.sub, flex: 1 },
  tileValue: { fontFamily: F.d, fontSize: 24, color: D.ink },
  tileSide: { fontFamily: F.r, fontSize: 13, color: D.faint },
  hint: { fontFamily: F.r, fontSize: 13, lineHeight: 19, color: D.faint },
  section: {
    fontFamily: F.d,
    fontSize: 19,
    letterSpacing: -0.2,
    color: D.ink,
    paddingHorizontal: 18,
    marginTop: 26,
  },
  list: { gap: 8, marginTop: 12 },
  plantRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    marginHorizontal: 16,
    paddingHorizontal: 16,
    borderRadius: R.card,
    backgroundColor: D.card,
  },
  plantName: { fontFamily: F.m, fontSize: 15, color: D.ink },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    minHeight: 44,
    marginTop: 14,
    paddingHorizontal: 18,
    borderRadius: R.pill,
    backgroundColor: D.primary,
  },
  addText: { fontFamily: F.d, fontSize: 15, color: D.onPrimary },
});
