import { Ionicons } from "@expo/vector-icons";
import { Href, router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { Easing, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTabBarSpace } from "../../Components/FloatingTabBar";
import { PressScale, PulseHalo } from "../../Components/motion";
import { alpha, D, F, R, SHADOW, SIZE } from "../../Components/dashTheme";
import { ART, RATIO } from "../../Components/plantPageArt";
import { useAlerts } from "../../Components/useAlerts";
import { usePlant } from "../../Components/usePlant";
import { useReadings } from "../../Components/useReadings";
import { useWateringPrediction } from "../../Components/useWateringPrediction";
import { predictionPill } from "../../Components/WateringCard";
import { useWeather } from "../../Components/useWeather";
import { WeatherCard } from "../../Components/weather/HomeWeather";
import ZonesGrid from "../../Components/zones/ZonesGrid";
import { useTour, useTourScroller, useTourTarget } from "../../Components/tour/useTourTarget";
import { getCurrentZipcode } from "../../auth";
import {
  GardenVessel,
  GardenZone,
  setPendingZone,
  useZones,
} from "../../store/garden";

const LOGO = require("../../../assets/images/updated_floracle_logo.png");

// Home's sections slide up into place one after another when Home first opens
// (skipped under Reduce Motion). Short, so everything has settled before the walkthrough measures.
// A plain eased glide (not a spring): cheaper per frame and steadier while Home is still loading.
const rise = (i: number) => FadeInDown.duration(300).delay(i * 50).easing(Easing.out(Easing.cubic));

const today = new Date().toLocaleDateString("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

type IconName = keyof typeof Ionicons.glyphMap;

// ---- Building blocks ----

// A section title with its icon, like "Needs attention".
function SectionHead({ icon, tint, title }: { icon: IconName; tint: string; title: string }) {
  return (
    <View style={s.secHead}>
      <Ionicons name={icon} size={SIZE.icon} color={tint} />
      <Text style={s.secTitle} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

// Round button in the top bar.
function IconBtn({
  name,
  label,
  dot,
  onPress,
}: {
  name: IconName;
  label: string;
  dot?: boolean;
  onPress?: () => void;
}) {
  return (
    <PressScale
      scaleTo={0.9}
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityRole="button"
      style={({ pressed }) => [s.iconBtn, pressed && { backgroundColor: D.raised }]}
    >
      <Ionicons name={name} size={SIZE.icon} color={D.ink} />
      {dot ? <PulseHalo size={8} color={D.primary} style={{ top: 9, right: 10 }} /> : null}
      {dot ? <View style={s.iconDot} /> : null}
    </PressScale>
  );
}

// ---- Plants: one tile per pot, then an Add tile ----

function PotTile({
  v,
  caption,
  captionColor = D.sub,
}: {
  v: GardenVessel;
  caption: string;
  captionColor?: string;
}) {
  return (
    <PressScale
      onPress={() =>
        router.push({ pathname: "/vessel/[id]", params: { id: v.id } } as Href)
      }
      style={({ pressed }) => [s.tile, pressed && { backgroundColor: D.raised }]}
      accessibilityRole="button"
      accessibilityLabel={`${v.nickname}, ${caption}, open details`}
    >
      <View style={s.tilePhoto}>
        {v.photoUrl ? (
          <Image source={{ uri: v.photoUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <Text style={s.initialText}>{v.nickname[0]?.toUpperCase()}</Text>
        )}
      </View>
      <Text style={s.tileName} numberOfLines={1}>
        {v.nickname}
      </Text>
      <Text style={[s.tileCaption, { color: captionColor }]} numberOfLines={1}>
        {caption}
      </Text>
    </PressScale>
  );
}

// A pot's caption is its watering prediction from the backend when there is one
// ("Water now", "Water today", "Water in 3d"). Otherwise a pot with a paired soil sensor shows
// its latest reading, red when it's below the plant's ideal range.
function SensedPot({ v, refreshKey }: { v: GardenVessel; refreshKey: number }) {
  const { plant } = usePlant(v.plantId, v.species);
  const { cur } = useReadings({ vesselSensorId: v.sensorId });
  const { prediction } = useWateringPrediction(v.serverId, refreshKey);
  const pill = prediction ? predictionPill(prediction) : null;
  const soil = cur?.soil ?? null;
  const thirsty =
    soil != null && plant?.min_soil_moist != null && soil < plant.min_soil_moist;
  if (pill) return <PotTile v={v} caption={pill.text} captionColor={pill.color} />;
  return (
    <PotTile
      v={v}
      caption={soil == null ? "Waiting" : `${Math.round(soil)}% soil`}
      captionColor={thirsty ? D.redText : soil == null ? D.sub : D.blueText}
    />
  );
}

// A pot without a sensor can still have a prediction (from its watering history).
function UnpairedPot({ v, refreshKey }: { v: GardenVessel; refreshKey: number }) {
  const { prediction } = useWateringPrediction(v.serverId, refreshKey);
  const pill = prediction ? predictionPill(prediction) : null;
  return (
    <PotTile v={v} caption={pill ? pill.text : "No sensor"} captionColor={pill ? pill.color : D.sub} />
  );
}

function PlantTiles({
  zones,
  refreshKey,
  onAdd,
}: {
  zones: GardenZone[];
  refreshKey: number;
  onAdd: () => void;
}) {
  const vessels = zones.flatMap((z) => z.vessels);
  // Walkthrough spots: the first plant and the Add tile.
  const firstPlantTarget = useTourTarget("home.firstPlant");
  const addTarget = useTourTarget("home.add");
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.tiles}
      style={{ marginTop: 20 }}
    >
      {vessels.map((v, i) => {
        const tile = v.sensorId ? (
          <SensedPot v={v} refreshKey={refreshKey} />
        ) : (
          <UnpairedPot v={v} refreshKey={refreshKey} />
        );
        return i === 0 ? (
          <View key={v.id} {...firstPlantTarget}>
            {tile}
          </View>
        ) : (
          <View key={v.id}>{tile}</View>
        );
      })}
      <PressScale
        {...addTarget}
        onPress={onAdd}
        style={({ pressed }) => [s.tile, pressed && { backgroundColor: D.raised }]}
        accessibilityRole="button"
        accessibilityLabel="Add a plant"
      >
        <View style={[s.tilePhoto, s.tileAdd]}>
          <Ionicons name="add" size={SIZE.icon + 6} color={D.ink} />
        </View>
        <Text style={s.tileName}>Add</Text>
        <Text style={s.tileCaption}> </Text>
      </PressScale>
    </ScrollView>
  );
}

// Bottom sheet: pick an existing zone or a new one, with directions for each.
function AddSheet({
  visible,
  zones,
  onClose,
}: {
  visible: boolean;
  zones: GardenZone[];
  onClose: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const [picked, setPicked] = useState<string | null>(null); // zone id or "new"
  const sel = picked ?? (zones.length === 0 ? "new" : null);
  const zone = zones.find((z) => z.id === sel);

  const close = () => {
    setPicked(null);
    onClose();
  };
  const go = () => {
    if (!sel) return;
    if (zone) {
      setPendingZone(zone.name);
      close();
      router.push("/setup/vessel"); // zone already known: skip naming it
    } else {
      setPendingZone(null);
      close();
      router.push("/setup/zone"); // new zone: start at the beginning
    }
  };

  const options = [
    ...zones.map((z) => ({
      id: z.id,
      title: z.name,
      sub: plural(z.vessels.length, "plant", "plants"),
      icon: "location-outline" as const,
    })),
    {
      id: "new",
      title: "New zone",
      sub: "A different room or area",
      icon: "add-circle-outline" as const,
    },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={s.backdrop} onPress={close} accessibilityLabel="Close" />
      <View style={[s.sheet, { paddingBottom: bottom + 20 }]}>
        <View style={s.grab} />
        <Text style={s.sheetTitle} accessibilityRole="header">
          Add a plant
        </Text>
        <Text style={[s.body, { marginTop: 4 }]}>Where will it live</Text>

        <View style={{ marginTop: 16, gap: 8 }}>
          {options.map((o) => {
            const on = sel === o.id;
            return (
              <Pressable
                key={o.id}
                onPress={() => setPicked(o.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={[s.opt, on && s.optOn]}
              >
                <Ionicons name={o.icon} size={20} color={on ? D.primary : D.sub} />
                <View style={{ flex: 1 }}>
                  <Text style={s.itemTitle}>{o.title}</Text>
                  <Text style={s.meta}>{o.sub}</Text>
                </View>
                {on ? <Ionicons name="checkmark" size={20} color={D.primary} /> : null}
              </Pressable>
            );
          })}
        </View>

        {sel ? (
          <Text style={[s.body, { marginTop: 16 }]}>
            {zone
              ? `It will go in ${zone.name}. Next you'll name your pot, pick the plant, then confirm.`
              : "A zone is a room or area, like Kitchen or Balcony. Next you'll name the new zone, name your pot, pick the plant, then confirm."}
          </Text>
        ) : null}

        <Pressable
          onPress={go}
          disabled={!sel}
          accessibilityRole="button"
          style={({ pressed }) => [
            s.cta,
            !sel && { opacity: 0.4 },
            pressed && { transform: [{ scale: 0.98 }] },
          ]}
        >
          <Text style={s.ctaText}>Continue</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

// Soft leaves pinned to the screen's edges, behind everything. Fixed to the screen (not the
// scrolling content), so cards changing size can never push them out of place.
function Leaves() {
  const { top } = useSafeAreaInsets();
  const bar = useTabBarSpace();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image source={ART.leafBranch} style={[s.leafBranch, { top: top - 8 }]} accessible={false} />
      <Image source={ART.leaves} style={s.leavesSide} accessible={false} />
      <Image source={ART.leaves} style={[s.leavesCorner, { bottom: bar - 18, right: -26 }]} accessible={false} />
      <Image
        source={ART.leaves}
        style={[s.leavesCorner, { bottom: bar - 30, left: -34, transform: [{ scaleX: -1 }] }]}
        accessible={false}
      />
    </View>
  );
}

// ---- Screen ----
export default function Dashboard() {
  const { top } = useSafeAreaInsets();
  const zones = useZones();
  const { alerts, reload } = useAlerts({ resolved: false });
  const [refreshing, setRefreshing] = useState(false);
  const [tileRefresh, setTileRefresh] = useState(0);
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) setTileRefresh((n) => n + 1);
      else focusedOnce.current = true;
    }, []),
  );
  const onRefresh = async () => {
    setRefreshing(true);
    setTileRefresh((n) => n + 1);
    await reload();
    setRefreshing(false);
  };

  const [adding, setAdding] = useState(false);
  const weather = useWeather();

  // Sprout's walkthrough opens here for a brand-new account (or resumes where it stopped).
  // A short pause lets Home lay out first, so Sprout has something to point at.
  const { maybeAutoStart } = useTour();
  useEffect(() => {
    const t = setTimeout(maybeAutoStart, 700);
    return () => clearTimeout(t);
  }, [maybeAutoStart]);
  const homeScroll = useTourScroller("dashboard");
  const weatherTarget = useTourTarget("home.weather");
  const attentionTarget = useTourTarget("home.attention");
  const zonesTarget = useTourTarget("home.zones");

  return (
    <View style={s.root}>
      <Leaves />
      <ScrollView
        {...homeScroll}
        contentContainerStyle={{ paddingTop: top + 8, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={D.sub} />
        }
      >
        <Animated.View entering={rise(0)} style={s.topBar}>
          {/* Floracle mark + name (as on the login screen), with today's date underneath */}
          <View style={s.brand} accessibilityRole="header" accessible>
            <Image source={LOGO} style={s.brandLogo} accessible={false} />
            <View>
              <Text style={s.wordmark}>Floracle</Text>
              <Text style={s.date}>{today}</Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <IconBtn
              name="add"
              label="Add a zone"
              onPress={() => {
                setPendingZone(null);
                router.push({ pathname: "/setup/zone", params: { intent: "zone" } } as Href);
              }}
            />
            <IconBtn
              name="notifications-outline"
              label={`Alerts, ${alerts.length} open`}
              dot={alerts.length > 0}
              onPress={() => router.push("/alerts" as Href)}
            />
            <IconBtn
              name="person-circle-outline"
              label="Account"
              onPress={() => router.push("/(tabs)/settings")}
            />
          </View>
        </Animated.View>

        <Animated.View entering={rise(1)}>
          <View {...weatherTarget}>
            <WeatherCard weather={weather} noZip={!getCurrentZipcode()} />
          </View>
        </Animated.View>

        <Animated.View entering={rise(2)}>
          <PlantTiles zones={zones} refreshKey={tileRefresh} onAdd={() => setAdding(true)} />
        </Animated.View>

        <Animated.View entering={rise(3)}>
          <View {...attentionTarget} style={{ marginTop: 32 }}>
            <SectionHead icon="warning-outline" tint={D.primary} title="Needs attention" />
            {alerts.length === 0 ? (
              <View style={s.allSet}>
                <View style={s.checkBox}>
                  <Ionicons name="checkmark" size={SIZE.icon} color={D.green} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.allSetTitle}>All set</Text>
                  <Text style={s.body}>
                    Nothing needs you right now. Alerts from your sensors show up here.
                  </Text>
                </View>
                {/* Sprout stands at the card's right edge; above the card on Android */}
                <View style={s.allSetSprout} pointerEvents="none">
                  <Image
                    source={ART.sproutCheerful}
                    style={{ width: SIZE.sprout * RATIO.sproutCheerful, height: SIZE.sprout }}
                    accessible={false}
                  />
                </View>
              </View>
            ) : (
              <Pressable
                onPress={() => router.push("/alerts" as Href)}
                accessibilityRole="button"
                accessibilityLabel="See all alerts"
              >
                <View style={s.alerts}>
                  {alerts.slice(0, 3).map((a, i) => (
                    <View
                      key={a.id}
                      style={[s.tRow, i < Math.min(alerts.length, 3) - 1 && s.divider]}
                    >
                      <View
                        style={[
                          s.dot,
                          {
                            backgroundColor:
                              a.severity === "HIGH"
                                ? D.red
                                : a.severity === "MEDIUM"
                                  ? D.orange
                                  : D.blue,
                          },
                        ]}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={s.itemTitle} numberOfLines={1}>
                          {a.vesselLabel ? `${a.vesselLabel}: ${a.message}` : a.message}
                        </Text>
                        {a.suggestionTitle ? (
                          <Text style={s.meta} numberOfLines={1}>
                            {a.suggestionTitle}
                          </Text>
                        ) : null}
                      </View>
                      <Ionicons name="chevron-forward" size={SIZE.iconSm + 2} color={D.sub} />
                    </View>
                  ))}
                </View>
              </Pressable>
            )}
          </View>
        </Animated.View>

        <Animated.View entering={rise(4)}>
          <View {...zonesTarget}>
            <ZonesGrid zones={zones} />
          </View>
        </Animated.View>
      </ScrollView>

      <AddSheet visible={adding} zones={zones} onClose={() => setAdding(false)} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: D.bg },
  leafBranch: { position: "absolute", left: -28, width: 140, height: 140 / RATIO.leafBranch, opacity: 0.22 },
  // Right edge, about halfway down, leaning in
  leavesSide: {
    position: "absolute",
    right: -58,
    top: "44%",
    width: 150,
    height: 150 / RATIO.leaves,
    opacity: 0.28,
    transform: [{ rotate: "-62deg" }],
  },
  leavesCorner: { position: "absolute", width: 170, height: 170 / RATIO.leaves, opacity: 0.26 },

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  brand: { flexDirection: "row", alignItems: "center", flexShrink: 1 },
  // The logo PNG has wide transparent edges; the negative margins trim them so the globe sits snug.
  brandLogo: { width: 64, height: 64, marginLeft: -16, marginRight: -10, marginVertical: -14 },
  wordmark: {
    fontFamily: "BitcountGridDouble_500Medium",
    fontSize: 20,
    color: D.primary,
    letterSpacing: 1,
  },
  date: { fontFamily: F.dr, fontSize: SIZE.body, color: alpha(D.ink, 0.85) },
  iconBtn: {
    width: SIZE.button,
    height: SIZE.button,
    borderRadius: SIZE.button / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.card,
    borderWidth: 1,
    borderColor: D.hair,
  },
  iconDot: {
    position: "absolute",
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 5,
    backgroundColor: D.primary,
    borderWidth: 2,
    borderColor: D.card,
  },
  meta: { fontFamily: F.r, fontSize: 13, lineHeight: 18, color: D.sub },
  body: { fontFamily: F.r, fontSize: SIZE.body - 1, lineHeight: 19, color: D.sub },
  itemTitle: { fontFamily: F.m, fontSize: SIZE.body, lineHeight: 20, color: D.ink },

  // Plant tiles
  tiles: { paddingHorizontal: 16, gap: 10, alignItems: "flex-start" },
  tile: {
    width: SIZE.tile,
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 12,
    borderRadius: R.card,
    backgroundColor: D.card,
    ...SHADOW,
  },
  tilePhoto: {
    width: SIZE.tilePhoto,
    height: SIZE.tilePhoto,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
  },
  tileAdd: {
    backgroundColor: "transparent",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: alpha(D.ink, 0.35),
  },
  initialText: { fontFamily: F.d, fontSize: SIZE.title + 4, color: D.sub },
  tileName: { fontFamily: F.d, fontSize: SIZE.heading - 1, color: D.ink, marginTop: 8, maxWidth: SIZE.tile - 14 },
  tileCaption: {
    fontFamily: F.r,
    fontSize: SIZE.caption,
    color: D.sub,
    marginTop: 1,
    maxWidth: SIZE.tile - 12,
    fontVariant: ["tabular-nums"],
  },

  // Needs attention
  secHead: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 },
  secTitle: { fontFamily: F.d, fontSize: SIZE.title, lineHeight: SIZE.title + 6, color: D.ink },
  allSet: {
    marginHorizontal: 16,
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    paddingRight: SIZE.sprout, // room for Sprout
    borderRadius: R.card,
    backgroundColor: D.card,
    ...SHADOW,
  },
  checkBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.sageSoft,
    borderWidth: 1,
    borderColor: alpha(D.green, 0.3),
  },
  allSetTitle: { fontFamily: F.d, fontSize: SIZE.heading + 1, lineHeight: SIZE.heading + 7, color: D.ink, marginBottom: 2 },
  allSetSprout: { position: "absolute", right: 8, bottom: 2, zIndex: 1, elevation: 6 },
  alerts: {
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 16,
    borderRadius: R.card,
    backgroundColor: D.card,
    ...SHADOW,
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: D.line },
  dot: { width: 9, height: 9, borderRadius: 5 },
  tRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingVertical: 12 },

  // Add sheet
  backdrop: { flex: 1, backgroundColor: alpha(D.shadow, 0.6) },
  sheet: {
    backgroundColor: D.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  grab: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: D.faint,
    marginBottom: 16,
  },
  sheetTitle: { fontFamily: F.d, fontSize: 22, lineHeight: 28, color: D.ink },
  opt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.hair,
    backgroundColor: D.raised,
  },
  optOn: { borderColor: D.primary },
  cta: {
    marginTop: 24,
    minHeight: 52,
    borderRadius: 12,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { fontFamily: F.d, fontSize: 16, color: D.onPrimary },
});
