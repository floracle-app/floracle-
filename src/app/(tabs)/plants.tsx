import { Ionicons } from "@expo/vector-icons";
import { Href, router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import DiagnosticsPanel from "../../Components/DiagnosticsPanel";
import { useTabBarSpace } from "../../Components/FloatingTabBar";
import WateringCard from "../../Components/WateringCard";
import { alpha, D, F, R, SHADOW } from "../../Components/dashTheme";
import { useZones } from "../../store/garden";

export default function DiagnosticsTab() {
  const { top } = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const zones = useZones();
  const vessels = zones.flatMap((z) => z.vessels.map((v) => ({ vessel: v, zoneName: z.name })));

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (vessels.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !vessels.some((item) => item.vessel.id === selectedId)) {
      const preferred = vessels.find((item) => Boolean(item.vessel.serverId)) ?? vessels[0];
      setSelectedId(preferred.vessel.id);
    }
  }, [vessels, selectedId]);

  useFocusEffect(
    useCallback(() => {
      setRefreshKey((n) => n + 1);
    }, []),
  );

  const selected = vessels.find((item) => item.vessel.id === selectedId) ?? vessels[0] ?? null;

  const onRefresh = () => {
    setRefreshing(true);
    setRefreshKey((n) => n + 1);
    setTimeout(() => setRefreshing(false), 350);
  };

  if (vessels.length === 0) {
    return (
      <AnimatedWallpaper>
        <View style={s.emptyCenter}>
          <Image
            source={require("../../../assets/images/monstera_stone_pot.png")}
            style={s.emptyImg}
            resizeMode="contain"
          />
          <Text style={s.emptyTitle}>Diagnostics</Text>
          <Text style={s.emptySub}>
            Add a plant on Home to unlock leaf-photo check-ups, sensor stress screening, and ML watering forecasts.
          </Text>
          <Pressable
            onPress={() => router.replace("/dashboard")}
            accessibilityRole="button"
            style={({ pressed }) => [s.emptyCta, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="home-outline" size={18} color={D.onPrimary} />
            <Text style={s.emptyCtaText}>Go to Home</Text>
          </Pressable>
        </View>
      </AnimatedWallpaper>
    );
  }

  return (
    <AnimatedWallpaper>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: top + 16, paddingBottom: tabBarSpace + 28 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={D.sub} />
        }
      >
        <View style={s.header}>
          <Text style={s.heading}>Diagnostics</Text>
          <Text style={s.subHeading}>
            Plant Clinic photo checks, sensor disease screening, and watering forecasts.
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.selectorRow}
          style={{ marginTop: 14 }}
        >
          {vessels.map(({ vessel, zoneName }) => {
            const active = selected?.vessel.id === vessel.id;
            return (
              <Pressable
                key={vessel.id}
                onPress={() => setSelectedId(vessel.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  s.pill,
                  active && s.pillActive,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View style={s.pillAvatar}>
                  {vessel.photoUrl ? (
                    <Image source={{ uri: vessel.photoUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  ) : (
                    <Text style={s.pillInitial}>{vessel.nickname[0]?.toUpperCase() ?? "P"}</Text>
                  )}
                </View>
                <View>
                  <Text style={[s.pillName, active && { color: D.primary }]} numberOfLines={1}>
                    {vessel.nickname}
                  </Text>
                  <Text style={s.pillZone} numberOfLines={1}>
                    {zoneName}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {selected ? (
          <View style={{ marginTop: 4 }}>
            <View style={s.selectedBar}>
              <Text style={s.selectedSpecies} numberOfLines={1}>
                {selected.vessel.species || selected.vessel.nickname}
              </Text>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/vessel/[id]",
                    params: { id: selected.vessel.id },
                  } as Href)
                }
                hitSlop={8}
                accessibilityRole="link"
                style={s.openPlantBtn}
              >
                <Text style={s.openPlantText}>Open plant page</Text>
                <Ionicons name="chevron-forward" size={14} color={D.primary} />
              </Pressable>
            </View>

            <DiagnosticsPanel
              localId={selected.vessel.id}
              serverId={selected.vessel.serverId}
              refreshKey={refreshKey}
            />

            {selected.vessel.serverId ? (
              <WateringCard vesselId={selected.vessel.serverId} refreshKey={refreshKey} />
            ) : (
              <View style={s.offlineNotice}>
                <Ionicons name="cloud-offline-outline" size={18} color={D.sub} />
                <Text style={s.offlineText}>
                  Watering forecast and sensor health screening appear once this plant syncs with the server.
                </Text>
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>
    </AnimatedWallpaper>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 20 },
  heading: {
    fontFamily: F.x,
    fontSize: 32,
    letterSpacing: -0.4,
    color: D.ink,
  },
  subHeading: {
    fontFamily: F.r,
    fontSize: 14,
    lineHeight: 20,
    color: D.sub,
    marginTop: 4,
  },
  selectorRow: {
    paddingHorizontal: 16,
    gap: 10,
    paddingBottom: 6,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: D.card,
    borderRadius: R.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minWidth: 142,
    maxWidth: 210,
    ...SHADOW,
    borderColor: D.line,
  },
  pillActive: {
    borderColor: D.primary,
    backgroundColor: D.raised,
  },
  pillAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: D.sageSoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  pillInitial: {
    fontFamily: F.d,
    fontSize: 14,
    color: D.ink,
  },
  pillName: {
    fontFamily: F.s,
    fontSize: 14,
    color: D.ink,
  },
  pillZone: {
    fontFamily: F.r,
    fontSize: 11,
    color: D.sub,
  },
  selectedBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginTop: 14,
  },
  selectedSpecies: {
    fontFamily: F.s,
    fontSize: 13,
    color: D.sub,
    flex: 1,
    marginRight: 10,
  },
  openPlantBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  openPlantText: {
    fontFamily: F.s,
    fontSize: 13,
    color: D.primary,
  },
  offlineNotice: {
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    borderRadius: R.card,
    backgroundColor: D.card,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    ...SHADOW,
  },
  offlineText: {
    flex: 1,
    fontFamily: F.r,
    fontSize: 13,
    lineHeight: 19,
    color: D.sub,
  },
  emptyCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 36,
  },
  emptyImg: {
    width: 190,
    height: 200,
    marginBottom: 14,
  },
  emptyTitle: {
    fontFamily: F.x,
    fontSize: 30,
    letterSpacing: -0.4,
    color: D.ink,
    marginBottom: 10,
  },
  emptySub: {
    fontFamily: F.r,
    fontSize: 15,
    lineHeight: 22,
    color: D.sub,
    textAlign: "center",
    marginBottom: 24,
  },
  emptyCta: {
    minHeight: 50,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 26,
    borderWidth: 1,
    borderColor: alpha(D.primary, 0.3),
  },
  emptyCtaText: {
    fontFamily: F.d,
    fontSize: 16,
    color: D.onPrimary,
  },
});
