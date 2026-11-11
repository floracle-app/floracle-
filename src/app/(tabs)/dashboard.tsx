import { Ionicons } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { ReactNode, useState } from "react";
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import { D, F } from "../../Components/dashTheme";
import { useAlerts } from "../../Components/useAlerts";
import { usePlant } from "../../Components/usePlant";
import { useReadings } from "../../Components/useReadings";
import { useWeather } from "../../Components/useWeather";
import {
  WeatherHeader,
  WeatherSky,
} from "../../Components/weather/HomeWeather";
import { getCurrentZipcode } from "../../auth";
import { weatherLook } from "../../services/weather";
import {
  GardenVessel,
  GardenZone,
  setPendingZone,
  useZones,
} from "../../store/garden";

const today = new Date().toLocaleDateString("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

// ---- Building blocks ----
function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <View style={{ marginTop: 32 }}>
      <View style={s.secHead}>
        <Text style={s.secTitle} accessibilityRole="header">
          {title}
        </Text>
        {count ? <Text style={s.secCount}>{count}</Text> : null}
      </View>
      {children}
    </View>
  );
}
const Card = ({ children, style }: { children: ReactNode; style?: object }) => (
  <View style={[s.card, style]}>{children}</View>
);

function IconBtn({
  name,
  label,
  dot,
  onPress,
}: {
  name: any;
  label: string;
  dot?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.iconBtn,
        pressed && { backgroundColor: D.raised },
      ]}
    >
      <Ionicons name={name} size={20} color={D.ink} />
      {dot ? <View style={s.iconDot} /> : null}
    </Pressable>
  );
}

// ---- Moisture ring: the pot's photo inside an arc filled to its latest soil reading ----
const RING = 72;
const STROKE = 3;
const RADIUS = (RING - STROKE) / 2;
const CIRC = 2 * Math.PI * RADIUS;

function Ring({
  soil,
  color,
  children,
}: {
  soil: number | null;
  color: string;
  children: ReactNode;
}) {
  return (
    <View style={s.ring}>
      <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={RADIUS}
          stroke={D.track}
          strokeWidth={STROKE}
          fill="none"
        />
        {soil != null ? (
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={RADIUS}
            stroke={color}
            strokeWidth={STROKE}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={[CIRC, CIRC]}
            strokeDashoffset={
              CIRC * (1 - Math.min(100, Math.max(0, soil)) / 100)
            }
            rotation={-90}
            origin={`${RING / 2},${RING / 2}`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

function PotPhoto({ v }: { v: GardenVessel }) {
  return v.photoUrl ? (
    <Image source={{ uri: v.photoUrl }} style={s.ringImg} resizeMode="cover" />
  ) : (
    <View style={[s.ringImg, s.initial]}>
      <Text style={s.initialText}>{v.nickname[0]?.toUpperCase()}</Text>
    </View>
  );
}

// Only pots with a paired soil sensor read moisture; the rest show an empty track.
function SensedPot({ v }: { v: GardenVessel }) {
  const { plant } = usePlant(v.plantId, v.species);
  const { cur } = useReadings({
    vesselSensorId: v.sensorId,
    seed: { soil: 50, temp: 20, humidity: 50, lux: 5000 },
  });
  const soil = cur?.soil ?? null;
  const thirsty =
    soil != null &&
    plant?.min_soil_moist != null &&
    soil < plant.min_soil_moist;
  return (
    <PotItem
      v={v}
      soil={soil}
      color={thirsty ? D.red : D.water}
      caption={soil == null ? "Waiting" : `${Math.round(soil)}%`}
      captionColor={thirsty ? D.redText : D.sub}
    />
  );
}

function PotItem({
  v,
  soil,
  color = D.water,
  caption,
  captionColor = D.faint,
}: {
  v: GardenVessel;
  soil: number | null;
  color?: string;
  caption: string;
  captionColor?: string;
}) {
  return (
    <Pressable
      onPress={() =>
        router.push({ pathname: "/vessel/[id]", params: { id: v.id } } as Href)
      }
      style={({ pressed }) => [s.stripItem, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={`${v.nickname}, ${soil != null ? `soil moisture ${Math.round(soil)}%` : caption}, open details`}
    >
      <Ring soil={soil} color={color}>
        <PotPhoto v={v} />
      </Ring>
      <View style={{ alignItems: "center" }}>
        <Text style={s.stripName} numberOfLines={1}>
          {v.nickname}
        </Text>
        <Text style={[s.stripCaption, { color: captionColor }]}>{caption}</Text>
      </View>
    </Pressable>
  );
}

// Circles: only the pots the user created, then a "+" circle at the end.
function PlantStrip({
  zones,
  onAdd,
}: {
  zones: GardenZone[];
  onAdd: () => void;
}) {
  const vessels = zones.flatMap((z) => z.vessels);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.stripContent}
      style={{ marginTop: 24 }}
    >
      {vessels.map((v) =>
        v.sensorId ? (
          <SensedPot key={v.id} v={v} />
        ) : (
          <PotItem key={v.id} v={v} soil={null} caption="No sensor" />
        ),
      )}
      <Pressable
        onPress={onAdd}
        style={({ pressed }) => [s.stripItem, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
        accessibilityLabel="Add a plant"
      >
        <View style={[s.ring, s.ringAdd]}>
          <Ionicons name="add" size={20} color={D.sub} />
        </View>
        <Text style={s.stripName}>Add</Text>
      </Pressable>
    </ScrollView>
  );
}

// Table of the user's zones.
function ZonesTable({ zones }: { zones: GardenZone[] }) {
  return (
    <Card>
      <View style={[s.tRow, s.tHead, s.divider]}>
        <Text style={[s.tHeadText, { flex: 1 }]}>Zone</Text>
        <Text style={s.tHeadText}>Plants</Text>
      </View>
      {zones.length === 0 ? (
        <View style={s.tRow}>
          <Text style={[s.body, { flex: 1 }]}>
            No zones yet. Tap Add to place your first plant.
          </Text>
        </View>
      ) : (
        zones.map((z, i) => (
          <View
            key={z.id}
            style={[s.tRow, i < zones.length - 1 && s.divider]}
            accessibilityLabel={`${z.name}, ${plural(z.vessels.length, "plant", "plants")}`}
          >
            <View style={s.rowIcon}>
              <Ionicons name="location-outline" size={18} color={D.sub} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.itemTitle} numberOfLines={1}>
                {z.name}
              </Text>
              <Text style={s.meta} numberOfLines={1}>
                {z.vessels.map((v) => v.plantName).join(", ")}
              </Text>
            </View>
            <Text style={s.count}>{z.vessels.length}</Text>
          </View>
        ))
      )}
    </Card>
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
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={close}
    >
      <Pressable
        style={s.backdrop}
        onPress={close}
        accessibilityLabel="Close"
      />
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
                <Ionicons
                  name={o.icon}
                  size={20}
                  color={on ? D.primary : D.sub}
                />
                <View style={{ flex: 1 }}>
                  <Text style={s.itemTitle}>{o.title}</Text>
                  <Text style={s.meta}>{o.sub}</Text>
                </View>
                {on ? (
                  <Ionicons name="checkmark" size={20} color={D.primary} />
                ) : null}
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

// ---- Screen ----
export default function Dashboard() {
  const { top } = useSafeAreaInsets();
  const zones = useZones();
  const { alerts, reload } = useAlerts({ resolved: false });
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const [adding, setAdding] = useState(false);

  const weather = useWeather();
  const look = weather.data
    ? weatherLook(weather.data.weatherCode, weather.data.daytime)
    : null;

  return (
    <AnimatedWallpaper dim={0.75}>
      <ScrollView
        contentContainerStyle={{ paddingTop: top + 8, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={D.sub}
          />
        }
      >
        {/* Header and plant avatars share one soft sky behind them (no card). */}
        <View>
          <WeatherSky art={look?.art ?? null} above={top + 8} />
          <View style={s.topBar}>
            <Text style={s.meta}>{today}</Text>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <IconBtn
                name="refresh-outline"
                label="Refresh alerts"
                onPress={onRefresh}
              />
              <IconBtn
                name="notifications-outline"
                label={`Alerts, ${alerts.length} open`}
                dot={alerts.length > 0}
                onPress={() => router.push("/alerts" as Href)}
              />
              <IconBtn
                name="add"
                label="Add a plant"
                onPress={() => setAdding(true)}
              />
              <Pressable
                style={({ pressed }) => [
                  s.avatar,
                  pressed && { backgroundColor: D.card },
                ]}
                accessibilityLabel="Account"
                onPress={() => router.push("/(tabs)/settings")}
              >
                <Ionicons name="person-outline" size={18} color={D.sub} />
              </Pressable>
            </View>
          </View>

          <WeatherHeader weather={weather} noZip={!getCurrentZipcode()} />

          <PlantStrip zones={zones} onAdd={() => setAdding(true)} />
        </View>

        <Section title="Needs attention" count={alerts.length}>
          {alerts.length === 0 ? (
            <Card style={s.empty}>
              <View style={[s.rowIcon, { backgroundColor: D.sageSoft }]}>
                <Ionicons name="checkmark" size={18} color={D.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.itemTitle}>All set</Text>
                <Text style={s.body}>
                  Nothing needs you right now. Alerts from your sensors show up
                  here.
                </Text>
              </View>
            </Card>
          ) : (
            <Pressable
              onPress={() => router.push("/alerts" as Href)}
              accessibilityRole="button"
              accessibilityLabel="See all alerts"
            >
              <Card>
                {alerts.slice(0, 3).map((a, i) => (
                  <View
                    key={a.id}
                    style={[
                      s.tRow,
                      i < Math.min(alerts.length, 3) - 1 && s.divider,
                    ]}
                  >
                    <View style={s.dotBox}>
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
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.itemTitle} numberOfLines={1}>
                        {a.vesselLabel
                          ? `${a.vesselLabel}: ${a.message}`
                          : a.message}
                      </Text>
                      {a.suggestionTitle ? (
                        <Text style={s.meta} numberOfLines={1}>
                          {a.suggestionTitle}
                        </Text>
                      ) : null}
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={D.faint}
                    />
                  </View>
                ))}
              </Card>
            </Pressable>
          )}
        </Section>

        <Section title="Zones" count={zones.length}>
          <ZonesTable zones={zones} />
        </Section>

        {/* Open-Meteo's licence (CC BY 4.0) asks for credit wherever its data is shown. */}
        {weather.data ? (
          <Text style={s.credit}>Weather by Open-Meteo</Text>
        ) : null}
      </ScrollView>

      <AddSheet
        visible={adding}
        zones={zones}
        onClose={() => setAdding(false)}
      />
    </AnimatedWallpaper>
  );
}

const s = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 16,
    paddingRight: 4,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  iconDot: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: D.primary,
    borderWidth: 2,
    borderColor: D.bg,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: D.raised,
    borderWidth: 1,
    borderColor: D.hair,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 4,
    marginRight: 4,
  },
  credit: {
    fontFamily: F.dr,
    fontSize: 12,
    lineHeight: 16,
    color: D.faint,
    textAlign: "center",
    marginTop: 32,
  },
  meta: { fontFamily: F.r, fontSize: 13, lineHeight: 18, color: D.sub },
  secHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  secTitle: { fontFamily: F.d, fontSize: 17, lineHeight: 24, color: D.ink },
  secCount: {
    fontFamily: F.m,
    fontSize: 13,
    color: D.faint,
    fontVariant: ["tabular-nums"],
  },
  card: {
    marginHorizontal: 16,
    marginTop: 8,
    backgroundColor: D.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: D.hair,
    paddingHorizontal: 16,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: D.line },
  itemTitle: { fontFamily: F.m, fontSize: 15, lineHeight: 20, color: D.ink },
  body: { fontFamily: F.r, fontSize: 14, lineHeight: 20, color: D.sub },
  empty: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 16,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
  },
  dotBox: { width: 36, alignItems: "center" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  stripContent: { paddingHorizontal: 16, gap: 16, alignItems: "flex-start" },
  stripItem: { width: RING, alignItems: "center", gap: 8 },
  ring: {
    width: RING,
    height: RING,
    alignItems: "center",
    justifyContent: "center",
  },
  ringImg: { width: 56, height: 56, borderRadius: 28 },
  ringAdd: {
    borderRadius: RING / 2,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: D.faint,
  },
  initial: {
    backgroundColor: D.raised,
    alignItems: "center",
    justifyContent: "center",
  },
  initialText: { fontFamily: F.m, fontSize: 20, color: D.sub },
  stripName: {
    fontFamily: F.m,
    fontSize: 13,
    lineHeight: 18,
    color: D.ink,
    maxWidth: RING,
  },
  stripCaption: {
    fontFamily: F.r,
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ["tabular-nums"],
  },
  tRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingVertical: 12,
  },
  tHead: { minHeight: 40, paddingVertical: 8 },
  tHeadText: { fontFamily: F.m, fontSize: 12, color: D.faint },
  count: {
    fontFamily: F.m,
    fontSize: 15,
    color: D.sub,
    minWidth: 40,
    textAlign: "right",
    fontVariant: ["tabular-nums"],
  },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)" },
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
