import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router, Stack, useLocalSearchParams } from "expo-router";
import { ReactNode, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Animated,
  Easing,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { D, F, R, SHADOW } from "../../Components/dashTheme";
import MoistureHistory from "../../Components/MoistureHistory";
import SensorLink from "../../Components/SensorLink";
import WateringCard from "../../Components/WateringCard";
import { useAlerts } from "../../Components/useAlerts";
import { useReadings } from "../../Components/useReadings";
import { usePlant } from "../../Components/usePlant";
import { deleteVessel, moveVessel, useZones } from "../../store/garden";
const BARS = 30;
const RAYS = 9;
const fmt = (n: number) => n.toLocaleString("en-US");
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));

// The backend and plants.json store temperature in Celsius; the app shows Fahrenheit.
const cToF = (c: number) => (c * 9) / 5 + 32;

type Verdict = { label: string; color: string; text: string };

function soilVerdict(
  v: number,
  min: number,
  max: number,
): Verdict & { message: string } {
  if (v < min)
    return {
      label: "Thirsty",
      color: D.red,
      text: D.redText,
      message: "Below its ideal range. Water it.",
    };
  if (v > max)
    return {
      label: "Overwatered",
      color: D.blue,
      text: D.blueText,
      message: "Above its ideal range. Let it dry out a bit.",
    };
  return {
    label: "Well watered",
    color: D.green,
    text: D.greenText,
    message: "Inside the ideal range. Nothing to do.",
  };
}

function rangeVerdict(
  v: number,
  min: number,
  max: number,
  low: string,
  high: string,
  ok: string,
): Verdict {
  if (v < min) return { label: low, color: D.orange, text: D.orangeText };
  if (v > max) return { label: high, color: D.orange, text: D.orangeText };
  return { label: ok, color: D.green, text: D.greenText };
}

// A number that glides to its new value with a spring, so readings move instead of jumping.
function useSpring(target: number) {
  const v = useRef(new Animated.Value(target)).current;
  useEffect(() => {
    Animated.spring(v, {
      toValue: target,
      useNativeDriver: false,
      stiffness: 90,
      damping: 14,
      mass: 1,
    }).start();
  }, [target, v]);
  return v;
}
const asPercent = (v: Animated.Value) =>
  v.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
    extrapolate: "clamp",
  });

function BackButton() {
  return (
    <Pressable
      onPress={() => router.navigate("/dashboard")}
      accessibilityRole="button"
      accessibilityLabel="Back to dashboard"
      hitSlop={8}
      style={({ pressed }) => [
        s.back,
        pressed && { backgroundColor: "rgba(21,23,26,0.85)" },
      ]}
    >
      <Ionicons name="chevron-back" size={22} color={D.ink} />
    </Pressable>
  );
}

function Shell({ children, bleed }: { children: ReactNode; bleed?: boolean }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: D.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={{
          paddingTop: bleed ? 0 : top + 60,
          paddingBottom: 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      <View style={[s.backWrap, { top: top + 6 }]} pointerEvents="box-none">
        <BackButton />
      </View>
    </View>
  );
}

// Pulsing dot + the time of the newest reading, or "No sensor" when neither the pot nor its
// zone has one.
function LiveRow({ at, noSensor }: { at: Date | null; noSensor: boolean }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const scale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 2.6],
  });
  const opacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 0],
  });
  if (noSensor) {
    return (
      <View style={s.liveRow}>
        <Text style={s.liveText}>No sensor</Text>
      </View>
    );
  }
  return (
    <View style={s.liveRow}>
      <View style={s.liveDotBox}>
        <Animated.View
          style={[s.liveHalo, { opacity, transform: [{ scale }] }]}
        />
        <View style={s.liveDot} />
      </View>
      <Text style={s.liveText} numberOfLines={1}>
        {at
          ? `Live · updated ${at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
          : "Waiting for the sensor"}
      </Text>
    </View>
  );
}

// Card header: small uppercase label on the left, status on the right. Fixed height.
function CardHead({
  icon,
  label,
  verdict,
  tint,
}: {
  icon: any;
  label: string;
  verdict?: Verdict;
  tint?: string;
}) {
  return (
    <View style={s.head}>
      <View style={s.headLeft}>
        <Ionicons name={icon} size={15} color={tint ?? D.sub} />
        <Text style={s.cardLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>
      {verdict ? (
        <View style={s.headRight}>
          <View style={[s.dot, { backgroundColor: verdict.color }]} />
          <Text style={[s.status, { color: verdict.text }]} numberOfLines={1}>
            {verdict.label}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

// One status line with a fixed height, so a longer or shorter word never moves the card.
function StatusLine({
  verdict,
  color,
  text,
  textColor,
}: {
  verdict?: Verdict;
  color?: string;
  text?: string;
  textColor?: string;
}) {
  const c = verdict?.color ?? color;
  const t = verdict?.label ?? text;
  return (
    <View style={s.statusLine}>
      {t ? (
        <>
          <View style={[s.dot, { backgroundColor: c }]} />
          <Text
            style={[s.status, { color: verdict?.text ?? textColor ?? color }]}
            numberOfLines={1}
          >
            {t}
          </Text>
        </>
      ) : null}
    </View>
  );
}

// Temperature: a thermometer strip from cold to hot, a pin for now, a bracket for the ideal range.
const T_MIN = 50;
const T_MAX = 95;
const tPos = (f: number) =>
  clamp(((f - T_MIN) / (T_MAX - T_MIN)) * 100, 0, 100);

function TempCard({
  c,
  minC,
  maxC,
}: {
  c: number | null;
  minC: number | null;
  maxC: number | null;
}) {
  const f = c != null ? cToF(c) : null;
  const pos = useSpring(f != null ? tPos(f) : 0);
  const verdict =
    c != null && minC != null && maxC != null
      ? rangeVerdict(c, minC, maxC, "Too cold", "Too warm", "Comfortable")
      : undefined;
  const lo = minC != null ? tPos(cToF(minC)) : null;
  const hi = maxC != null ? tPos(cToF(maxC)) : null;
  return (
    <View style={s.card}>
      <CardHead
        icon="thermometer-outline"
        label="TEMPERATURE"
        verdict={verdict}
        tint={D.heat}
      />
      <View style={s.valueRow}>
        <Text style={s.big} numberOfLines={1}>
          {f != null ? f.toFixed(1) : "—"}
          {f != null ? <Text style={s.bigUnit}>°F</Text> : null}
        </Text>
        <Text style={s.sideValue}>{c != null ? `${c.toFixed(1)}°C` : ""}</Text>
      </View>

      <View style={s.thermo}>
        <LinearGradient
          colors={["#7DB4D8", D.green, D.green, D.orange, D.red]}
          locations={[0, 0.3, 0.52, 0.76, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={s.thermoTrack}
        />
        {f != null ? (
          <Animated.View style={[s.pinBox, { left: asPercent(pos) }]}>
            <View style={s.pin} />
          </Animated.View>
        ) : null}
      </View>
      {lo != null && hi != null ? (
        <View style={s.bracketWrap}>
          <View style={[s.bracket, { left: `${lo}%`, width: `${hi - lo}%` }]} />
          <Text
            style={[s.bracketLabel, { left: `${(lo + hi) / 2}%` }]}
            numberOfLines={1}
          >
            Ideal {Math.round(cToF(minC!))}–{Math.round(cToF(maxC!))}°F
          </Text>
        </View>
      ) : null}
      <View style={s.scaleRow}>
        <Text style={s.scaleText}>{T_MIN}°</Text>
        <Text style={s.scaleText}>{T_MAX}°</Text>
      </View>
    </View>
  );
}

// Humidity: a tank that fills with water.
function HumidityCard({ h }: { h: number | null }) {
  const level = useSpring(h != null ? clamp(h, 0, 100) : 0);
  const note =
    h == null ? "" : h < 30 ? "Dry air" : h <= 60 ? "Comfortable" : "Humid";
  return (
    <View style={[s.card, s.half]}>
      <CardHead icon="water-outline" label="HUMIDITY" tint={D.air} />
      <View style={s.midRow}>
        <Text style={s.mid} numberOfLines={1}>
          {h != null ? Math.round(h) : "—"}
          {h != null ? <Text style={s.midUnit}>%</Text> : null}
        </Text>
      </View>
      <View style={s.tank}>
        <Animated.View style={[s.water, { height: asPercent(level) }]}>
          <LinearGradient
            colors={["rgba(79,143,184,0.80)", "rgba(79,143,184,0.25)"]}
            style={StyleSheet.absoluteFill}
          />
          <View style={s.waterSurface} />
        </Animated.View>
        {[25, 50, 75].map((t) => (
          <View key={t} style={[s.tick, { bottom: `${t}%` }]} />
        ))}
      </View>
      <StatusLine color={D.blue} text={note} textColor={D.blueText} />
      <Text style={s.hint} numberOfLines={1}>
        General guide 30–60%
      </Text>
    </View>
  );
}

// Light: sun rays that grow and light up with the lux level.
function LightCard({
  lux,
  minL,
  maxL,
}: {
  lux: number | null;
  minL: number | null;
  maxL: number | null;
}) {
  const scaleMax = maxL != null ? Math.max(20000, Math.ceil((maxL * 1.5) / 1000) * 1000) : 20000;
  const lit =
    lux != null ? clamp(Math.ceil((lux / scaleMax) * RAYS), 0, RAYS) : 0;
  const verdict =
    lux != null && minL != null && maxL != null
      ? rangeVerdict(lux, minL, maxL, "Too dim", "Too bright", "Good light")
      : undefined;
  return (
    <View style={[s.card, s.half]}>
      <CardHead icon="sunny-outline" label="LIGHT" tint={D.sun} />
      <View style={s.midRow}>
        <Text style={s.mid} numberOfLines={1}>
          {lux != null ? fmt(lux) : "—"}
          {lux != null ? <Text style={s.midUnit}> lx</Text> : null}
        </Text>
      </View>
      <View style={s.rays}>
        {Array.from({ length: RAYS }, (_, i) => {
          const from = (i / RAYS) * scaleMax;
          const to = ((i + 1) / RAYS) * scaleMax;
          const inIdeal = minL != null && maxL != null && to > minL && from < maxL;
          return (
            <View
              key={i}
              style={[
                s.ray,
                {
                  height: 16 + i * 9,
                  backgroundColor:
                    i < lit ? D.mustard : inIdeal ? D.band : D.track,
                },
              ]}
            />
          );
        })}
      </View>
      <StatusLine verdict={verdict} />
      <Text style={s.hint} numberOfLines={1}>
        {minL != null && maxL != null ? `Ideal ${minL / 1000}–${maxL / 1000}k lux` : "—"}
      </Text>
    </View>
  );
}

export default function VesselScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const zones = useZones();
  const zone = zones.find((z) => z.vessels.some((v) => v.id === id));
  const vessel = zone?.vessels.find((v) => v.id === id);

  const { plant, status } = usePlant(vessel?.plantId, vessel?.species);
  const [picking, setPicking] = useState(false);
  const [moving, setMoving] = useState(false);
  const [moveError, setMoveError] = useState<string | null>(null);
  const move = async (zoneId: string) => {
    setMoving(true);
    setMoveError(null);
    try {
      await moveVessel(id, zoneId);
      setPicking(false);
    } catch (e) {
      setMoveError(e instanceof Error ? e.message : "The plant was not moved.");
    } finally {
      setMoving(false);
    }
  };
  const [deleting, setDeleting] = useState(false);
  const runDelete = async () => {
    setDeleting(true);
    try {
      await deleteVessel(id);
      router.replace("/dashboard");
    } catch (e) {
      setDeleting(false);
      const msg = e instanceof Error ? e.message : "The plant was not deleted.";
      if (Platform.OS === "web") (globalThis as any).alert?.(msg);
      else Alert.alert("Could not delete", msg);
    }
  };
  const confirmDelete = () => {
    const name = vessel?.nickname ?? "this plant";
    const text = `${name} and its alerts and readings will be removed. This can't be undone.`;
    if (Platform.OS === "web") {
      if ((globalThis as any).confirm?.(`Delete ${name}? ${text}`)) runDelete();
      return;
    }
    Alert.alert("Delete this plant?", text, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: runDelete },
    ]);
  };
  // The route id is the app's local id ("v-<time>-<n>"); the backend only knows its own
  // UUID (serverId). Until the vessel has one, it isn't on the backend, so don't ask.
  const { alerts } = useAlerts({
    vesselId: vessel?.serverId,
    skip: !vessel?.serverId,
    resolved: false,
  });

  const soilMin = plant?.min_soil_moist ?? null;
  const soilMax = plant?.max_soil_moist ?? null;
  const tMin = plant?.min_temp ?? null;
  const tMax = plant?.max_temp ?? null;
  const lMin = plant?.min_light_lux ?? null;
  const lMax = plant?.max_light_lux ?? null;

  const { cur, prev } = useReadings({
    vesselSensorId: vessel?.sensorId,
    zoneSensorId: zone?.sensorId,
  });

  if (!vessel || !zone) {
    return (
      <Shell>
        <View style={{ padding: 24 }}>
          <Text style={s.name}>Plant not found</Text>
          <Text style={[s.body, { marginTop: 8 }]}>
            This plant isn't in your garden anymore (the app may have reloaded).
            Go back to the dashboard and pick it again.
          </Text>
        </View>
      </Shell>
    );
  }

  const soilNow = cur?.soil ?? null;
  const soil =
    soilNow != null && soilMin != null && soilMax != null
      ? soilVerdict(soilNow, soilMin, soilMax)
      : null;
  const delta = soilNow != null && prev?.soil != null ? soilNow - prev.soil : 0;

  return (
    <Shell bleed>
      <View style={s.heroWrap}>
        {vessel.photoUrl ? (
          <Image
            source={{ uri: vessel.photoUrl }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            accessibilityLabel={vessel.plantName}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, s.heroEmpty]}>
            <Ionicons name="leaf" size={44} color={D.primary} />
          </View>
        )}
        <LinearGradient
          colors={[
            "rgba(21,23,26,0.4)",
            "rgba(21,23,26,0)",
            "rgba(21,23,26,0.8)",
            D.bg,
          ]}
          locations={[0, 0.3, 0.72, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={s.heroText}>
          <Pressable
            style={s.chip}
            onPress={() => setPicking((p) => !p)}
            accessibilityRole="button"
            accessibilityLabel={`Zone ${zone.name}. Change zone`}
          >
            <Ionicons name="location-outline" size={12} color={D.primary} />
            <Text style={s.chipText} numberOfLines={1}>
              {zone.name}
            </Text>
            <Ionicons
              name={picking ? "chevron-up" : "chevron-down"}
              size={12}
              color={D.sub}
            />
          </Pressable>
          <Text style={s.name} accessibilityRole="header" numberOfLines={1}>
            {vessel.nickname}
          </Text>
          <Text style={s.species} numberOfLines={1}>
            {vessel.plantName} · {vessel.species}
          </Text>
        </View>
      </View>

      {picking && (
        <View style={s.card}>
          <CardHead icon="swap-horizontal-outline" label="MOVE TO ZONE" tint={D.primary} />
          {zones.filter((z) => z.id !== zone.id).length === 0 ? (
            <Text style={s.body}>You have no other zones yet. Add one from the dashboard.</Text>
          ) : (
            zones
              .filter((z) => z.id !== zone.id)
              .map((z) => (
                <Pressable
                  key={z.id}
                  onPress={() => move(z.id)}
                  disabled={moving}
                  accessibilityRole="button"
                  accessibilityLabel={`Move to ${z.name}`}
                  style={[s.alertRow, moving && { opacity: 0.5 }]}
                >
                  <Text style={[s.alertTitle, { flex: 1 }]} numberOfLines={1}>
                    {z.name}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={D.faint} />
                </Pressable>
              ))
          )}
          {moveError && <Text style={[s.body, { color: D.redText, marginTop: 8 }]}>{moveError}</Text>}
        </View>
      )}

      <LiveRow at={cur?.at ?? null} noSensor={!vessel.sensorId && !zone.sensorId} />

      {/* Opens Health home for this pot. Nothing is checked until the user takes a photo there. */}
      <Pressable
        onPress={() => router.push(`/health/${vessel.id}` as Href)}
        accessibilityRole="button"
        accessibilityLabel={`Check ${vessel.nickname}'s health`}
        style={({ pressed }) => [s.healthBtn, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name="medkit-outline" size={20} color={D.onPrimary} />
        <Text style={s.healthBtnText}>Check health</Text>
      </Pressable>

      {/* Open alerts for this plant */}
      {alerts.length > 0 ? (
          <Pressable
              onPress={() => router.push("/alerts" as Href)}
              accessibilityRole="button"
              accessibilityLabel="See alerts for this plant"
              style={s.card}
          >
            <CardHead icon="notifications-outline" label="NEEDS ATTENTION" tint={D.gold} />
            {alerts.slice(0, 3).map((a) => (
                <View key={a.id} style={s.alertRow}>
                  <View
                      style={[
                        s.dot,
                        {
                          backgroundColor:
                              a.severity === "HIGH" ? D.red : a.severity === "MEDIUM" ? D.orange : D.blue,
                        },
                      ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={s.alertTitle} numberOfLines={1}>
                      {a.message}
                    </Text>
                    {a.suggestionTitle ? (
                        <Text style={s.body} numberOfLines={1}>
                          {a.suggestionTitle}
                        </Text>
                    ) : null}
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={D.faint} />
                </View>
            ))}
          </Pressable>
      ) : null}
      {/* Vessel reading: soil moisture */}
      <View style={s.card}>
        <CardHead
          icon="flask-outline"
          label="SOIL MOISTURE"
          tint={D.water}
          verdict={
            soil
              ? { label: soil.label, color: soil.color, text: soil.text }
              : undefined
          }
        />

        {cur && soilNow != null ? (
          <>
            <View style={s.valueRow}>
              <Text style={s.big} numberOfLines={1}>
                {soilNow}
                <Text style={s.bigUnit}>%</Text>
              </Text>
              <View style={s.deltaBox}>
                <Text style={s.delta}>
                  {delta > 0 ? `+${delta}%` : `${delta}%`}
                </Text>
                <Text style={s.scaleText}>since last</Text>
              </View>
            </View>

            {soil ? (
              <>
                <View style={s.bars}>
                  {Array.from({ length: BARS }, (_, i) => {
                    const th = (i / BARS) * 100;
                    const filled = th <= soilNow;
                    const inIdeal = th >= soilMin! && th < soilMax!;
                    return (
                      <View
                        key={i}
                        style={[
                          s.bar,
                          {
                            backgroundColor: filled
                              ? soil.color
                              : inIdeal
                                ? D.band
                                : D.track,
                          },
                        ]}
                      />
                    );
                  })}
                </View>
                <View style={s.bracketWrap}>
                  <View
                    style={[
                      s.bracket,
                      { left: `${soilMin!}%`, width: `${soilMax! - soilMin!}%` },
                    ]}
                  />
                  <Text
                    style={[
                      s.bracketLabel,
                      { left: `${(soilMin! + soilMax!) / 2}%` },
                    ]}
                    numberOfLines={1}
                  >
                    Ideal {soilMin}–{soilMax}%
                  </Text>
                </View>
                <View style={s.scaleRow}>
                  <Text style={s.scaleText}>0</Text>
                  <Text style={s.scaleText}>100</Text>
                </View>
                <View style={s.divider} />
                <Text style={s.message} numberOfLines={2}>
                  {soil.message}
                </Text>
              </>
            ) : null}
          </>
        ) : (
          <Text style={[s.body, { marginTop: 14 }]}>
            {vessel.sensorId
              ? "No soil reading yet. Waiting for the sensor to report."
              : "No sensor. Connect a plant sensor to see soil moisture."}
          </Text>
        )}

        {cur?.soilTemp != null && (
          <Text style={[s.hint, { marginTop: 12 }]}>
            Soil temperature {cToF(cur.soilTemp).toFixed(1)}°F · {cur.soilTemp.toFixed(1)}°C
          </Text>
        )}
      </View>

      {vessel.serverId ? (
        <MoistureHistory
          vesselId={vessel.serverId}
          idealMin={soilMin ?? undefined}
          idealMax={soilMax ?? undefined}
        />
      ) : null}
      {vessel.sensorId && <SensorLink label="Plant sensor" sensorId={vessel.sensorId} />}
      {vessel.serverId ? <WateringCard vesselId={vessel.serverId} /> : null}

      {/* Zone readings: temperature, humidity, light */}
      <View style={s.secHead}>
        <Text style={s.secTitle} numberOfLines={1}>
          In {zone.name}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {status === "loading" && (
            <ActivityIndicator size="small" color={D.sub} />
          )}
          <Text style={s.scaleText}>{zone.sensorId ? "Zone readings" : "No sensor"}</Text>
        </View>
      </View>

      <TempCard c={cur?.temp ?? null} minC={tMin} maxC={tMax} />
      <View style={s.pair}>
        <HumidityCard h={cur?.humidity ?? null} />
        <LightCard lux={cur?.lux ?? null} minL={lMin} maxL={lMax} />
      </View>

      {zone.sensorId && <SensorLink label="Room sensor" sensorId={zone.sensorId} />}

      <Pressable
        onPress={confirmDelete}
        disabled={deleting}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${vessel.nickname}`}
        style={[s.deleteBtn, deleting && { opacity: 0.5 }]}
      >
        <Ionicons name="trash-outline" size={18} color={D.redText} />
        <Text style={s.deleteText}>{deleting ? "Deleting…" : "Delete plant"}</Text>
      </Pressable>
    </Shell>
  );
}

const s = StyleSheet.create({
  healthBtn: {
    marginHorizontal: 16,
    marginTop: 12,
    height: 52,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  healthBtnText: { fontFamily: F.d, fontSize: 16, color: D.onPrimary },
  backWrap: { position: "absolute", left: 12, zIndex: 10 },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(21,23,26,0.6)",
    borderWidth: 1,
    borderColor: D.hair,
  },

  heroWrap: {
    height: 300,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: "hidden",
    backgroundColor: D.sageSoft,
  },
  heroEmpty: { alignItems: "center", justifyContent: "center" },
  heroText: { position: "absolute", left: 16, right: 16, bottom: 16 },
  chip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 999,
    backgroundColor: "rgba(21,23,26,0.62)",
    borderWidth: 1,
    borderColor: "rgba(245,166,35,0.35)",
  },
  chipText: { fontFamily: F.s, fontSize: 12, color: D.ink },
  name: {
    fontFamily: F.x,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.4,
    color: D.ink,
    marginTop: 8,
  },
  species: {
    fontFamily: F.r,
    fontSize: 13,
    fontStyle: "italic",
    color: "#C9CDD2",
    marginTop: 1,
  },

  liveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 18,
    marginTop: 12,
    height: 18,
  },
  liveDotBox: {
    width: 12,
    height: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  liveDot: { width: 7, height: 7, borderRadius: 3.5 },
alertRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
alertTitle: { fontFamily: F.s, fontSize: 14, color: D.ink },
  liveHalo: {
    position: "absolute",
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: D.green,
  },
  liveText: { fontFamily: F.m, fontSize: 12, color: D.sub },

  body: { fontFamily: F.r, fontSize: 13, lineHeight: 19, color: D.sub },
  message: {
    fontFamily: F.r,
    fontSize: 13,
    lineHeight: 19,
    color: D.sub,
    height: 38,
  },
  card: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
    backgroundColor: D.card,
    borderRadius: R.card,
    ...SHADOW,
  },
  dot: { width: 7, height: 7, borderRadius: 3.5 },

  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 20,
    gap: 8,
  },
  headLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  headRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  cardLabel: {
    fontFamily: F.s,
    fontSize: 11,
    letterSpacing: 0.9,
    color: D.sub,
  },
  status: { fontFamily: F.s, fontSize: 12.5 },
  statusLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 18,
    marginTop: 10,
  },

  valueRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 54,
    marginTop: 6,
  },
  big: {
    fontFamily: F.n,
    fontSize: 44,
    lineHeight: 52,
    letterSpacing: -1.4,
    color: D.ink,
    fontVariant: ["tabular-nums"],
  },
  bigUnit: { fontFamily: F.d, fontSize: 20, letterSpacing: 0, color: D.sub },
  sideValue: {
    fontFamily: F.r,
    fontSize: 13,
    color: D.sub,
    marginBottom: 8,
    fontVariant: ["tabular-nums"],
  },
  deltaBox: { alignItems: "flex-end", minWidth: 76, marginBottom: 6 },
  delta: {
    fontFamily: F.d,
    fontSize: 14,
    color: D.ink,
    fontVariant: ["tabular-nums"],
  },
  scaleRow: { flexDirection: "row", justifyContent: "space-between" },
  scaleText: { fontFamily: F.r, fontSize: 11, color: D.faint },
  divider: {
    height: 1,
    backgroundColor: D.line,
    marginTop: 14,
    marginBottom: 12,
  },

  bars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    height: 32,
    marginTop: 8,
  },
  bar: { flex: 1, height: 32, borderRadius: 6 },
  bracketWrap: { height: 32, marginTop: 2 },
  bracket: {
    position: "absolute",
    top: 2,
    height: 8,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: D.primary,
  },
  bracketLabel: {
    position: "absolute",
    top: 16,
    width: 140,
    marginLeft: -70,
    textAlign: "center",
    fontFamily: F.s,
    fontSize: 10.5,
    color: D.primary,
  },

  secHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    marginTop: 26,
  },
  secTitle: {
    fontFamily: F.d,
    fontSize: 19,
    letterSpacing: -0.2,
    color: D.ink,
    flexShrink: 1,
  },

  thermo: { height: 18, justifyContent: "center", marginTop: 6 },
  thermoTrack: { height: 12, borderRadius: 6 },
  pinBox: {
    position: "absolute",
    width: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  pin: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: D.bg,
    borderWidth: 4,
    borderColor: D.ink,
  },

  pair: { flexDirection: "row", gap: 12, marginHorizontal: 16, marginTop: 12 },
  half: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    marginHorizontal: 0,
    marginTop: 0,
  },
  midRow: { height: 36, justifyContent: "center", marginTop: 6 },
  mid: {
    fontFamily: F.n,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.8,
    color: D.ink,
    fontVariant: ["tabular-nums"],
  },
  midUnit: { fontFamily: F.d, fontSize: 14, letterSpacing: 0, color: D.sub },
  hint: {
    fontFamily: F.r,
    fontSize: 11,
    color: D.faint,
    marginTop: 4,
    height: 15,
  },

  tank: {
    height: 88,
    marginTop: 8,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#1F2428",
  },
  water: { position: "absolute", left: 0, right: 0, bottom: 0 },
  waterSurface: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  tick: {
    position: "absolute",
    right: 0,
    width: 10,
    height: 1.5,
    backgroundColor: "rgba(255,255,255,0.28)",
  },

  rays: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    height: 88,
    marginTop: 8,
  },
  ray: { flex: 1, borderRadius: 6 },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: R.card,
    borderWidth: 1,
    borderColor: D.red,
  },
  deleteText: { fontFamily: F.s, fontSize: 14, color: D.redText },
});
