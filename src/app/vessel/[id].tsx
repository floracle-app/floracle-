import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router, Stack, useLocalSearchParams } from "expo-router";
import { ReactNode, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  type ImageSourcePropType,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, D, F, R, SHADOW } from "../../Components/dashTheme";
import MoistureHistory from "../../Components/MoistureHistory";
import { ART, RATIO } from "../../Components/plantPageArt";
import SensorLink from "../../Components/SensorLink";
import { SproutArt } from "../../Components/SproutArt";
import WateringCard from "../../Components/WateringCard";
import { useAlerts } from "../../Components/useAlerts";
import { useReadings } from "../../Components/useReadings";
import { usePlant } from "../../Components/usePlant";
import { daysAgo, homeStatus } from "../../health/healthResult";
import { useHealthHistory } from "../../health/healthStore";
import { moveVessel, useZones } from "../../store/garden";

const BARS = 30;
const RAYS = 7;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// The backend and plants.json store temperature in Celsius; the app shows Fahrenheit.
const cToF = (c: number) => (c * 9) / 5 + 32;
const luxText = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n)}`);

type Verdict = { label: string; color: string; text: string };

function soilVerdict(v: number, min: number, max: number): Verdict & { message: string; ok: boolean } {
  if (v < min)
    return { label: "Thirsty", color: D.red, text: D.redText, message: "Below its ideal range. Water it.", ok: false };
  if (v > max)
    return {
      label: "Overwatered",
      color: D.blue,
      text: D.blueText,
      message: "Above its ideal range. Let it dry out a bit.",
      ok: false,
    };
  return { label: "Well watered", color: D.green, text: D.greenText, message: "Inside the ideal range. Nothing to do.", ok: true };
}

function rangeVerdict(v: number, min: number, max: number, low: string, high: string, ok: string): Verdict {
  if (v < min) return { label: low, color: D.orange, text: D.orangeText };
  if (v > max) return { label: high, color: D.orange, text: D.orangeText };
  return { label: ok, color: D.green, text: D.greenText };
}

// A number that glides to its new value with a spring, so readings move instead of jumping.
function useSpring(target: number) {
  const v = useRef(new Animated.Value(target)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: target, useNativeDriver: false, stiffness: 90, damping: 14, mass: 1 }).start();
  }, [target, v]);
  return v;
}
const asPercent = (v: Animated.Value) =>
  v.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"], extrapolate: "clamp" });

// One of the page's drawn icons at a given height.
function Art({ src, ratio, size }: { src: ImageSourcePropType; ratio: number; size: number }) {
  return <Image source={src} style={{ width: size * ratio, height: size }} accessible={false} />;
}

// ── Layout ────────────────────────────────────────────────────────────────────

// The page, with the back and settings buttons on top and a leaf branch in the corner.
function Shell({ children, onSettings }: { children: ReactNode; onSettings?: () => void }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: D.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingTop: top + 8, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <Image source={ART.leafBranch} style={s.decoBranch} accessible={false} />
        <View style={s.topBar}>
          <Pressable
            onPress={() => router.navigate("/dashboard")}
            accessibilityRole="button"
            accessibilityLabel="Back to dashboard"
            hitSlop={8}
            style={({ pressed }) => pressed && { opacity: 0.7 }}
          >
            <Image source={ART.back} style={s.backImg} accessible={false} />
          </Pressable>
          {onSettings ? (
            <Pressable
              onPress={onSettings}
              accessibilityRole="button"
              accessibilityLabel="Plant settings"
              hitSlop={8}
              style={({ pressed }) => [s.gear, pressed && { opacity: 0.7 }]}
            >
              <Art src={ART.settings} ratio={RATIO.settings} size={22} />
            </Pressable>
          ) : null}
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

// Amber corner brackets, like the scan frame: the plant's photo is "in view".
function Brackets() {
  return (
    <View style={s.brackets} pointerEvents="none">
      <View style={[s.corner, { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 14 }]} />
      <View style={[s.corner, { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 14 }]} />
      <View style={[s.corner, { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 14 }]} />
      <View style={[s.corner, { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 14 }]} />
    </View>
  );
}

// Pulsing dot + the time of the newest reading, or "No sensor" when neither the pot nor its
// zone has one.
function LiveRow({ at, noSensor }: { at: Date | null; noSensor: boolean }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });
  if (noSensor) {
    return (
      <View style={s.liveRow}>
        <View style={[s.liveDot, { backgroundColor: D.faint }]} />
        <Text style={s.liveText}>No sensor</Text>
      </View>
    );
  }
  return (
    <View style={s.liveRow}>
      <View style={s.liveDotBox}>
        <Animated.View style={[s.liveHalo, { opacity, transform: [{ scale }] }]} />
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

// Card header: icon and small uppercase label on the left, status on the right.
function CardHead({
  img,
  ratio = 1,
  icon,
  tint,
  label,
  verdict,
}: {
  img?: ImageSourcePropType;
  ratio?: number;
  icon?: keyof typeof Ionicons.glyphMap;
  tint?: string;
  label: string;
  verdict?: Verdict;
}) {
  return (
    <View style={s.head}>
      <View style={s.headLeft}>
        {img ? <Art src={img} ratio={ratio} size={18} /> : icon ? <Ionicons name={icon} size={17} color={tint ?? D.sub} /> : null}
        <Text style={s.cardLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>
      {verdict ? <StatusLine verdict={verdict} /> : null}
    </View>
  );
}

function StatusLine({ verdict, color, text, textColor }: { verdict?: Verdict; color?: string; text?: string; textColor?: string }) {
  const c = verdict?.color ?? color;
  const t = verdict?.label ?? text;
  if (!t) return null;
  return (
    <View style={s.statusLine}>
      <View style={[s.dot, { backgroundColor: c }]} />
      <Text style={[s.status, { color: verdict?.text ?? textColor ?? color }]} numberOfLines={1}>
        {t}
      </Text>
    </View>
  );
}

// ── Plant Clinic: the way into the health check ────────────────────────────────

function ClinicCard({ localId, serverId }: { localId: string; serverId?: string }) {
  const { entries } = useHealthHistory(serverId);
  const last = homeStatus(entries);
  const canCheck = !!serverId;
  return (
    <View style={s.clinicWrap}>
      <View style={s.clinic}>
        <Text style={s.clinicTitle}>Plant Clinic</Text>
        <Text style={s.clinicKicker}>AI check-up</Text>
        <Pressable
          onPress={() => router.push(`/health/${localId}/check` as Href)}
          disabled={!canCheck}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canCheck }}
          style={({ pressed }) => [s.clinicBtn, !canCheck && { opacity: 0.45 }, pressed && { backgroundColor: alpha(D.primary, 0.24) }]}
        >
          <Ionicons name="camera" size={18} color={D.primary} />
          <Text style={s.clinicBtnText}>Start a new diagnosis</Text>
        </Pressable>
        <Text style={s.clinicSub}>
          {!canCheck
            ? "Available once this plant is saved to the server."
            : last.status === "attention" && last.issue && last.lastAt != null
              ? `Last check found ${last.issue.toLowerCase()}, ${daysAgo(last.lastAt)}.`
              : last.status === "good" && last.lastAt != null
                ? `Looked healthy ${daysAgo(last.lastAt)}.`
                : "Suspect an issue? Take a photo and we'll check it."}
        </Text>
        <Pressable
          onPress={() => router.push(`/health/${localId}/history` as Href)}
          hitSlop={8}
          accessibilityRole="link"
          style={{ alignSelf: "flex-start", marginTop: 10 }}
        >
          <Text style={s.clinicLink}>Diagnostic history</Text>
        </Pressable>
      </View>
      {/* Doctor Sprout stands on the card's right edge. Above it on Android, where the card's
          elevation would otherwise draw over it. */}
      <View style={s.clinicSprout} pointerEvents="none">
        <Image source={ART.sproutDoctor} style={{ width: 150 * RATIO.sproutDoctor, height: 150 }} accessible={false} />
      </View>
    </View>
  );
}

// ── Environment tiles ─────────────────────────────────────────────────────────

const T_MIN = 50;
const T_MAX = 95;
const tPos = (f: number) => clamp(((f - T_MIN) / (T_MAX - T_MIN)) * 100, 0, 100);

function Tile({ img, ratio, label, children }: { img: ImageSourcePropType; ratio: number; label: string; children: ReactNode }) {
  return (
    <View style={s.tile}>
      <View style={s.tileHead}>
        <Art src={img} ratio={ratio} size={16} />
        <Text style={s.tileLabel} numberOfLines={1} adjustsFontSizeToFit>
          {label}
        </Text>
      </View>
      {children}
    </View>
  );
}

function TempTile({ c, minC, maxC }: { c: number | null; minC: number | null; maxC: number | null }) {
  const f = c != null ? cToF(c) : null;
  const pos = useSpring(f != null ? tPos(f) : 0);
  const verdict =
    c != null && minC != null && maxC != null ? rangeVerdict(c, minC, maxC, "Too cold", "Too warm", "Comfortable") : undefined;
  const lo = minC != null ? tPos(cToF(minC)) : null;
  const hi = maxC != null ? tPos(cToF(maxC)) : null;
  return (
    <Tile img={ART.temperature} ratio={RATIO.temperature} label="TEMPERATURE">
      <Text style={s.tileValue} numberOfLines={1}>
        {f != null ? `${Math.round(f)}°F` : "—"}
      </Text>
      <View style={s.thermo}>
        <LinearGradient
          colors={[D.water, D.green, D.green, D.orange, D.red]}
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
        <>
          <View style={s.tileBracketWrap}>
            <View style={[s.bracket, { left: `${lo}%`, width: `${hi - lo}%` }]} />
          </View>
          <Text style={s.tileIdeal} numberOfLines={1}>
            Ideal {Math.round(cToF(minC!))}–{Math.round(cToF(maxC!))}°F
          </Text>
        </>
      ) : null}
      <View style={{ flex: 1 }} />
      <StatusLine verdict={verdict} />
    </Tile>
  );
}

function HumidityTile({ h }: { h: number | null }) {
  const level = useSpring(h != null ? clamp(h, 0, 100) : 0);
  const note = h == null ? "" : h < 30 ? "Dry air" : h <= 60 ? "Comfortable" : "Humid";
  return (
    <Tile img={ART.humidity} ratio={RATIO.humidity} label="HUMIDITY">
      <Text style={s.tileValue} numberOfLines={1}>
        {h != null ? `${Math.round(h)}%` : "—"}
      </Text>
      <View style={s.tank}>
        <Animated.View style={[s.water, { height: asPercent(level) }]}>
          <LinearGradient colors={[alpha(D.water, 0.8), alpha(D.water, 0.25)]} style={StyleSheet.absoluteFill} />
        </Animated.View>
        {[25, 50, 75].map((t) => (
          <View key={t} style={[s.tick, { bottom: `${t}%` }]} />
        ))}
      </View>
      <Text style={s.tileHint} numberOfLines={2}>
        General guide{"\n"}30–60%
      </Text>
      <View style={{ flex: 1 }} />
      <StatusLine color={D.blue} text={note} textColor={D.blueText} />
    </Tile>
  );
}

function LightTile({ lux, minL, maxL }: { lux: number | null; minL: number | null; maxL: number | null }) {
  const scaleMax = maxL != null ? Math.max(20000, Math.ceil((maxL * 1.5) / 1000) * 1000) : 20000;
  const lit = lux != null ? clamp(Math.ceil((lux / scaleMax) * RAYS), 0, RAYS) : 0;
  const verdict =
    lux != null && minL != null && maxL != null ? rangeVerdict(lux, minL, maxL, "Too dim", "Too bright", "Good light") : undefined;
  return (
    <Tile img={ART.light} ratio={RATIO.light} label="LIGHT">
      <Text style={s.tileValue} numberOfLines={1}>
        {lux != null ? `${luxText(lux)} lx` : "—"}
      </Text>
      {/* Bars that rise and light up with the light level */}
      <View style={s.rays}>
        {Array.from({ length: RAYS }, (_, i) => {
          const from = (i / RAYS) * scaleMax;
          const to = ((i + 1) / RAYS) * scaleMax;
          const inIdeal = minL != null && maxL != null && to > minL && from < maxL;
          return (
            <View
              key={i}
              style={[s.ray, { height: 12 + i * 6, backgroundColor: i < lit ? D.sun : inIdeal ? D.band : D.track }]}
            />
          );
        })}
      </View>
      <Text style={s.tileIdeal} numberOfLines={1}>
        {minL != null && maxL != null ? `Ideal ${luxText(minL)}–${luxText(maxL)} lux` : "—"}
      </Text>
      <View style={{ flex: 1 }} />
      <StatusLine verdict={verdict} />
    </Tile>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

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
  // The route id is the app's local id ("v-<time>-<n>"); the backend only knows its own
  // UUID (serverId). Until the vessel has one, it isn't on the backend, so don't ask.
  const { alerts } = useAlerts({ vesselId: vessel?.serverId, skip: !vessel?.serverId, resolved: false });

  const soilMin = plant?.min_soil_moist ?? null;
  const soilMax = plant?.max_soil_moist ?? null;
  const tMin = plant?.min_temp ?? null;
  const tMax = plant?.max_temp ?? null;
  const lMin = plant?.min_light_lux ?? null;
  const lMax = plant?.max_light_lux ?? null;

  const { cur } = useReadings({ vesselSensorId: vessel?.sensorId, zoneSensorId: zone?.sensorId });

  if (!vessel || !zone) {
    return (
      <Shell>
        <View style={{ padding: 24 }}>
          <Text style={s.name}>Plant not found</Text>
          <Text style={[s.body, { marginTop: 8 }]}>
            This plant isn't in your garden anymore (the app may have reloaded). Go back to the dashboard and pick it again.
          </Text>
        </View>
      </Shell>
    );
  }

  const soilNow = cur?.soil ?? null;
  const soil = soilNow != null && soilMin != null && soilMax != null ? soilVerdict(soilNow, soilMin, soilMax) : null;
  const otherZones = zones.filter((z) => z.id !== zone.id);

  return (
    <Shell onSettings={() => setPicking((p) => !p)}>
      {/* Photo, framed by amber brackets, with the zone and the plant's names */}
      <View style={s.hero}>
        {vessel.photoUrl ? (
          <Image source={{ uri: vessel.photoUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel={vessel.plantName} />
        ) : (
          <View style={[StyleSheet.absoluteFill, s.heroEmpty]}>
            <Ionicons name="leaf" size={44} color={D.primary} />
          </View>
        )}
        <LinearGradient
          colors={[alpha(D.bg, 0.35), alpha(D.bg, 0), alpha(D.bg, 0.55), alpha(D.bg, 0.92)]}
          locations={[0, 0.3, 0.65, 1]}
          style={StyleSheet.absoluteFill}
        />
        <Brackets />
        <Pressable
          style={s.chip}
          onPress={() => setPicking((p) => !p)}
          accessibilityRole="button"
          accessibilityLabel={`Zone ${zone.name}. Change zone`}
        >
          <Art src={ART.pin} ratio={RATIO.pin} size={16} />
          <Text style={s.chipText} numberOfLines={1}>
            {zone.name}
          </Text>
          <View style={picking ? { transform: [{ rotate: "180deg" }] } : null}>
            <Art src={ART.caret} ratio={RATIO.caret} size={8} />
          </View>
        </Pressable>
        <View style={s.heroText}>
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
          <CardHead icon="swap-horizontal-outline" tint={D.primary} label="MOVE TO ZONE" />
          {otherZones.length === 0 ? (
            <Text style={s.body}>You have no other zones yet. Add one from the dashboard.</Text>
          ) : (
            otherZones.map((z) => (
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
                <Art src={ART.chevron} ratio={RATIO.chevron} size={14} />
              </Pressable>
            ))
          )}
          {moveError && <Text style={[s.body, { color: D.redText, marginTop: 8 }]}>{moveError}</Text>}
        </View>
      )}

      <LiveRow at={cur?.at ?? null} noSensor={!vessel.sensorId && !zone.sensorId} />

      <ClinicCard localId={vessel.id} serverId={vessel.serverId} />

      {/* Open alerts for this plant */}
      {alerts.length > 0 ? (
        <Pressable
          onPress={() => router.push("/alerts" as Href)}
          accessibilityRole="button"
          accessibilityLabel="See alerts for this plant"
          style={s.card}
        >
          <CardHead icon="notifications-outline" tint={D.gold} label="NEEDS ATTENTION" />
          {alerts.slice(0, 3).map((a) => (
            <View key={a.id} style={s.alertRow}>
              <View
                style={[s.dot, { backgroundColor: a.severity === "HIGH" ? D.red : a.severity === "MEDIUM" ? D.orange : D.blue }]}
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
              <Art src={ART.chevron} ratio={RATIO.chevron} size={14} />
            </View>
          ))}
        </Pressable>
      ) : null}

      {/* Soil moisture, with Sprout reacting to it */}
      <View style={s.card}>
        <CardHead img={ART.soil} ratio={RATIO.soil} label="SOIL MOISTURE" verdict={soil ?? undefined} />
        <View style={s.soilBody}>
          <View style={s.soilSprout}>
            {soil && !soil.ok ? (
              <SproutArt pose="wonder" height={132} />
            ) : (
              <Image source={ART.sproutCheerful} style={{ width: 108 * RATIO.sproutCheerful, height: 108 }} accessible={false} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            {cur && soilNow != null ? (
              <>
                <Text style={s.big} numberOfLines={1}>
                  {soilNow}
                  <Text style={s.bigUnit}>%</Text>
                </Text>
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
                            style={[s.bar, { backgroundColor: filled ? soil.color : inIdeal ? D.band : D.track }]}
                          />
                        );
                      })}
                    </View>
                    <View style={s.bracketWrap}>
                      <View style={[s.bracket, { left: `${soilMin!}%`, width: `${soilMax! - soilMin!}%` }]} />
                    </View>
                    <Text style={[s.ideal, { marginLeft: `${Math.min(soilMin!, 55)}%` }]} numberOfLines={1}>
                      Ideal {soilMin}–{soilMax}%
                    </Text>
                    <Text style={s.message} numberOfLines={2}>
                      {soil.message}
                    </Text>
                  </>
                ) : null}
              </>
            ) : (
              <Text style={s.body}>
                {vessel.sensorId
                  ? "No soil reading yet. Waiting for the sensor to report."
                  : "No sensor. Connect a plant sensor to see soil moisture."}
              </Text>
            )}
            {cur?.soilTemp != null && (
              <Text style={s.hint}>
                Soil temperature {cToF(cur.soilTemp).toFixed(1)}°F · {cur.soilTemp.toFixed(1)}°C
              </Text>
            )}
          </View>
        </View>
      </View>

      {/* Darianne's moisture history graph, with "Mark as watered" */}
      {vessel.serverId ? (
        <MoistureHistory
          vesselId={vessel.serverId}
          idealMin={soilMin ?? undefined}
          idealMax={soilMax ?? undefined}
        />
      ) : null}

      {vessel.serverId ? <WateringCard vesselId={vessel.serverId} /> : null}

      {/* Zone readings: temperature, humidity, light */}
      <View style={s.envHead}>
        <Image source={ART.leaves} style={s.decoLeaves} accessible={false} />
        <Art src={ART.environment} ratio={RATIO.environment} size={30} />
        <View style={{ flex: 1 }}>
          <Text style={s.envTitle}>Environment</Text>
          <Text style={s.envSub} numberOfLines={1}>
            In {zone.name}
            {zone.sensorId ? "" : " · no room sensor"}
          </Text>
        </View>
        {status === "loading" && <ActivityIndicator size="small" color={D.sub} />}
      </View>
      <View style={s.tiles}>
        <TempTile c={cur?.temp ?? null} minC={tMin} maxC={tMax} />
        <HumidityTile h={cur?.humidity ?? null} />
        <LightTile lux={cur?.lux ?? null} minL={lMin} maxL={lMax} />
      </View>

      {vessel.sensorId && <SensorLink label="Plant sensor" sensorId={vessel.sensorId} />}
      {zone.sensorId && <SensorLink label="Room sensor" sensorId={zone.sensorId} />}
      <Image source={ART.leaves} style={s.decoBottom} accessible={false} />
    </Shell>
  );
}

const s = StyleSheet.create({
  // Top bar and decoration
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  backImg: { width: 44 * RATIO.back, height: 44 },
  gear: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.mustardSoft,
  },
  decoBranch: { position: "absolute", top: 0, left: -12, width: 150, height: 150 / RATIO.leafBranch, opacity: 0.4 },
  decoLeaves: { position: "absolute", right: -16, top: -18, width: 120, height: 120 / RATIO.leaves, opacity: 0.5 },
  decoBottom: { alignSelf: "flex-end", width: 170, height: 170 / RATIO.leaves, marginTop: 8, opacity: 0.4 },

  // Hero
  hero: {
    marginHorizontal: 16,
    height: 240,
    borderRadius: R.card,
    overflow: "hidden",
    backgroundColor: D.raised,
  },
  heroEmpty: { alignItems: "center", justifyContent: "center" },
  brackets: { position: "absolute", top: 10, left: 10, right: 10, bottom: 10 },
  corner: { position: "absolute", width: 34, height: 34, borderColor: D.primary },
  chip: {
    position: "absolute",
    top: 22,
    left: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: R.pill,
    backgroundColor: alpha(D.bg, 0.72),
    maxWidth: "70%",
  },
  chipText: { fontFamily: F.s, fontSize: 14, color: D.ink, flexShrink: 1 },
  heroText: { position: "absolute", left: 24, right: 24, bottom: 22 },
  name: { fontFamily: F.x, fontSize: 40, lineHeight: 46, letterSpacing: -0.4, color: D.ink },
  species: { fontFamily: F.r, fontSize: 14, fontStyle: "italic", color: alpha(D.ink, 0.85), marginTop: 2 },

  // Live
  liveRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 24, marginTop: 14, marginBottom: 4 },
  liveDotBox: { width: 10, height: 10, alignItems: "center", justifyContent: "center" },
  liveHalo: { position: "absolute", width: 10, height: 10, borderRadius: 5, backgroundColor: D.green },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: D.green },
  liveText: { fontFamily: F.m, fontSize: 14, color: D.sub, flexShrink: 1 },

  // Plant Clinic
  clinicWrap: { marginHorizontal: 16, marginTop: 12 },
  clinic: {
    padding: 20,
    paddingRight: 116, // room for Sprout
    borderRadius: R.card,
    backgroundColor: D.card,
    ...SHADOW,
  },
  clinicTitle: { fontFamily: F.x, fontSize: 24, lineHeight: 28, color: D.ink },
  clinicKicker: { fontFamily: F.s, fontSize: 13, color: D.primary, marginTop: 2 },
  clinicBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
    paddingHorizontal: 16,
    height: 44,
    borderRadius: R.pill,
    backgroundColor: D.mustardSoft,
    borderWidth: 1,
    borderColor: alpha(D.primary, 0.4),
  },
  clinicBtnText: { fontFamily: F.d, fontSize: 16, color: D.primary },
  clinicSub: { fontFamily: F.r, fontSize: 14, lineHeight: 20, color: D.sub, marginTop: 12 },
  clinicLink: { fontFamily: F.s, fontSize: 14, color: D.sub, textDecorationLine: "underline" },
  clinicSprout: { position: "absolute", right: -6, bottom: -4, zIndex: 1, elevation: 6 },

  // Cards
  card: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 20,
    backgroundColor: D.card,
    borderRadius: R.card,
    ...SHADOW,
  },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 28, gap: 8 },
  headLeft: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  cardLabel: { fontFamily: F.s, fontSize: 13, letterSpacing: 0.9, color: D.sub },
  statusLine: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  status: { fontFamily: F.s, fontSize: 13 },
  body: { fontFamily: F.r, fontSize: 14, lineHeight: 20, color: D.sub },
  hint: { fontFamily: F.r, fontSize: 12, color: D.faint, marginTop: 8 },
  alertRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.line,
  },
  alertTitle: { fontFamily: F.s, fontSize: 14, color: D.ink },

  // Soil
  soilBody: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 },
  soilSprout: { width: 92, alignItems: "center", justifyContent: "flex-end" },
  big: { fontFamily: F.x, fontSize: 40, lineHeight: 46, color: D.ink, fontVariant: ["tabular-nums"] },
  bigUnit: { fontFamily: F.d, fontSize: 18, color: D.sub },
  bars: { flexDirection: "row", gap: 2, height: 26, marginTop: 6 },
  bar: { flex: 1, borderRadius: 2 },
  bracketWrap: { height: 8, marginTop: 4 },
  bracket: {
    position: "absolute",
    top: 0,
    height: 8,
    borderLeftWidth: 1.5,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: D.primary,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  ideal: { fontFamily: F.s, fontSize: 12, color: D.primary, marginTop: 4 },
  message: { fontFamily: F.r, fontSize: 14, lineHeight: 20, color: D.ink, marginTop: 8 },

  // Environment
  envHead: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 20, marginTop: 28, marginBottom: 12 },
  envTitle: { fontFamily: F.x, fontSize: 26, lineHeight: 30, color: D.ink },
  envSub: { fontFamily: F.r, fontSize: 14, color: D.sub },
  tiles: { flexDirection: "row", gap: 8, marginHorizontal: 16 },
  tile: {
    flex: 1,
    minHeight: 196,
    padding: 12,
    borderRadius: R.tile + 4,
    backgroundColor: D.card,
    ...SHADOW,
  },
  tileHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  tileLabel: { flex: 1, fontFamily: F.s, fontSize: 11, letterSpacing: 0.6, color: D.sub },
  tileValue: { fontFamily: F.x, fontSize: 22, color: D.ink, marginTop: 10, fontVariant: ["tabular-nums"] },
  tileIdeal: { fontFamily: F.s, fontSize: 11, color: D.primary, marginTop: 6, textAlign: "center" },
  tileHint: { fontFamily: F.r, fontSize: 11, lineHeight: 15, color: D.sub, marginTop: 6, textAlign: "center" },
  tileBracketWrap: { height: 8, marginTop: 4 },
  thermo: { height: 14, marginTop: 10, justifyContent: "center" },
  thermoTrack: { height: 8, borderRadius: 4 },
  pinBox: { position: "absolute", top: 0, width: 0, alignItems: "center" },
  pin: { width: 14, height: 14, borderRadius: 7, backgroundColor: D.ink, borderWidth: 3, borderColor: D.card },
  tank: {
    height: 44,
    marginTop: 10,
    borderRadius: 8,
    backgroundColor: D.raised,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  water: { width: "100%" },
  tick: { position: "absolute", right: 0, width: 8, height: 1.5, backgroundColor: alpha(D.ink, 0.3) },
  rays: { flexDirection: "row", alignItems: "flex-end", gap: 3, height: 50, marginTop: 8 },
  ray: { flex: 1, borderRadius: 3 },
});
