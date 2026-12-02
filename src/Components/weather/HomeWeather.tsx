// Home's weather card: the greeting, today's temperature and condition, and five readings,
// on a card framed by marigold corner brackets with a photo of today's sky on its right.
// The plant tip sits under the card. Data comes from useWeather (services/weather.ts).
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { getCurrentFirstName, getCurrentTempUnit } from "../../auth";
import { plantTip, toUnit, weatherLook } from "../../services/weather";
import type { Weather } from "../../types/api";
import CornerBrackets from "../CornerBrackets";
import { D, F, R, SHADOW, SIZE, alpha } from "../dashTheme";
import type { WeatherArtKey } from "./weatherArt";

export type WeatherState = {
  data: Weather | null;
  loading: boolean;
  stale: boolean;
};

type IconName = keyof typeof Ionicons.glyphMap;

// Sky photos, one per kind of weather. Static requires: Metro bundles exactly these files.
const PHOTO: Record<WeatherArtKey, number> = {
  clear_day: require("../../../assets/weather/photo/clear_day.png"),
  clear_night: require("../../../assets/weather/photo/clear_night.png"),
  partly_day: require("../../../assets/weather/photo/partly_day.png"),
  partly_night: require("../../../assets/weather/photo/partly_night.png"),
  cloudy: require("../../../assets/weather/photo/cloudy.png"),
  fog: require("../../../assets/weather/photo/fog.png"),
  rain: require("../../../assets/weather/photo/rain.png"),
  snow: require("../../../assets/weather/photo/snow.png"),
  storm: require("../../../assets/weather/photo/storm.png"),
};

// The small icon in the condition pill.
const COND_ICON: Record<WeatherArtKey, IconName> = {
  clear_day: "sunny-outline",
  clear_night: "moon-outline",
  partly_day: "partly-sunny-outline",
  partly_night: "cloudy-night-outline",
  cloudy: "cloud-outline",
  fog: "cloud-outline",
  rain: "rainy-outline",
  snow: "snow-outline",
  storm: "thunderstorm-outline",
};

function greeting(name: string | null) {
  const h = new Date().getHours();
  const part = h < 5 ? "evening" : h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
  return name ? `Good ${part}, ${name}` : `Good ${part}`;
}

// Placeholder bars in the shape of the temperature and the readings, gently pulsing.
function Skeleton() {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!reduceMotion) pulse.value = withRepeat(withTiming(0.5, { duration: 800 }), -1, true);
  }, [reduceMotion]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View style={style} accessibilityLabel="Loading the weather">
      <View style={st.tempRow}>
        <View style={[st.sk, { width: 104, height: 64, borderRadius: 16 }]} />
        <View style={{ gap: 8 }}>
          <View style={[st.sk, { width: 96, height: 30, borderRadius: R.pill }]} />
          <View style={[st.sk, { width: 88, height: 12 }]} />
        </View>
      </View>
      <View style={[st.sk, st.skStats]} />
    </Animated.View>
  );
}

// One reading: icon and label over the value, centred in its column.
function Stat({ icon, label, value, tint, hot }: { icon: IconName; label: string; value: string; tint: string; hot?: boolean }) {
  return (
    <View style={st.stat} accessible accessibilityLabel={`${label} ${value}`}>
      <View style={st.statHead}>
        <Ionicons name={icon} size={SIZE.iconSm - 2} color={tint} />
        <Text style={[st.statLabel, { color: tint }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={[st.statValue, hot && { color: D.orangeText }]}>{value}</Text>
    </View>
  );
}

export function WeatherCard({ weather, noZip }: { weather: WeatherState; noZip: boolean }) {
  const { data, loading } = weather;
  const unit = getCurrentTempUnit();
  const look = data ? weatherLook(data.weatherCode, data.daytime) : null;
  const t = (c: number) => `${toUnit(c, unit)}°`;

  const stats: { icon: IconName; label: string; value: string; tint: string; hot?: boolean }[] = data
    ? [
        { icon: "arrow-up", label: "High", value: t(data.highC), tint: D.redText, hot: data.highC > 30 },
        { icon: "arrow-down", label: "Low", value: t(data.lowC), tint: D.blueText },
        { icon: "water-outline", label: "Humidity", value: `${Math.round(data.humidity)}%`, tint: D.greenText },
        {
          icon: "umbrella-outline",
          label: "Rain",
          value: `${Math.round(data.precipProbability)}%`,
          tint: D.sub,
          hot: data.precipProbability > 50,
        },
        { icon: "sunny-outline", label: "UV", value: `${Math.round(data.uvIndexMax)}`, tint: D.sun, hot: data.uvIndexMax >= 6 },
      ]
    : [];

  return (
    <>
      <View style={st.card}>
        {/* Today's sky on the right, fading into the card on the left and at the bottom.
            No entering animation: on Android it drew the photo outside the rounded corner
            for a moment. The box clips itself to the card's corner. */}
        {look ? (
          <View style={st.photoBox} pointerEvents="none">
            <Image source={PHOTO[look.art]} style={StyleSheet.absoluteFill} resizeMode="cover" accessible={false} />
            <LinearGradient
              colors={[D.card, D.card, alpha(D.card, 0.7), alpha(D.card, 0)]}
              locations={[0, 0.06, 0.38, 0.8]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
            {/* Fully faded into the card well before the readings, so no edge shows there */}
            <LinearGradient
              colors={[alpha(D.card, 0), alpha(D.card, 0.75), D.card]}
              locations={[0.3, 0.55, 0.72]}
              style={StyleSheet.absoluteFill}
            />
          </View>
        ) : null}
        <CornerBrackets variant="edge" radius={R.card + 4} />

        <View style={st.inner}>
          <Text style={st.greeting} accessibilityRole="header" numberOfLines={1}>
            {greeting(getCurrentFirstName())}
          </Text>

          {data && look ? (
            <>
              <View
                style={st.tempRow}
                accessible
                accessibilityLabel={`${toUnit(data.temperatureC, unit)} degrees, ${look.label}, feels like ${toUnit(data.feelsLikeC, unit)}`}
              >
                <View style={st.tempBox}>
                  <Text style={st.temp}>{toUnit(data.temperatureC, unit)}</Text>
                  <Text style={st.deg}>°</Text>
                </View>
                <View style={{ gap: 8 }}>
                  <View style={st.condPill}>
                    <Ionicons name={COND_ICON[look.art]} size={SIZE.iconSm + 2} color={D.ink} />
                    <Text style={st.cond}>{look.label}</Text>
                  </View>
                  <Text style={st.feels}>Feels like {t(data.feelsLikeC)}</Text>
                </View>
              </View>

              {/* Five readings in one row, divided by hairlines */}
              <View style={st.stats}>
                {stats.map((x, i) => (
                  <View key={x.label} style={st.statCell}>
                    {i > 0 ? <View style={st.divider} /> : null}
                    <Stat {...x} />
                  </View>
                ))}
              </View>
            </>
          ) : loading ? (
            <Skeleton />
          ) : noZip ? (
            <Pressable
              onPress={() => router.push("/(tabs)/settings")}
              accessibilityRole="button"
              style={({ pressed }) => [st.note, pressed && { opacity: 0.6 }]}
            >
              <Text style={st.feels}>Add your zip code to see local weather</Text>
            </Pressable>
          ) : (
            <Text style={[st.feels, st.note]}>Local weather isn't available right now</Text>
          )}
        </View>
      </View>

      {data ? (
        <View style={st.tip}>
          <Ionicons name="bulb-outline" size={SIZE.icon - 2} color={D.primary} />
          <Text style={st.tipText}>{plantTip(data)}</Text>
        </View>
      ) : null}
    </>
  );
}

const st = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: R.card + 4,
    backgroundColor: D.card,
    overflow: "hidden",
    ...SHADOW,
  },
  // The full height of the card, so its bottom is the card's bottom: no edge inside the card.
  photoBox: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    width: "72%",
    overflow: "hidden",
    borderTopRightRadius: R.card + 3, // the card's corners, inside its 1px edge
    borderBottomRightRadius: R.card + 3,
  },
  inner: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 16 },
  greeting: { fontFamily: F.d, fontSize: SIZE.title, lineHeight: SIZE.title + 6, color: D.ink },
  tempRow: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 2 },
  tempBox: { flexDirection: "row", alignItems: "flex-start" },
  temp: { fontFamily: F.dm, fontSize: SIZE.display, lineHeight: SIZE.display + 8, letterSpacing: -1.5, color: D.ink },
  deg: { fontFamily: F.dr, fontSize: SIZE.title, lineHeight: SIZE.title + 6, color: D.ink, marginTop: 8, marginLeft: 2 },
  condPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: R.pill,
    backgroundColor: alpha(D.raised, 0.8),
    borderWidth: 1,
    borderColor: D.line,
  },
  cond: { fontFamily: F.d, fontSize: SIZE.body + 1, color: D.ink },
  feels: { fontFamily: F.dr, fontSize: SIZE.body - 1, lineHeight: 18, color: D.sub, paddingLeft: 4 },
  stats: { flexDirection: "row", marginTop: 14 },
  statCell: { flex: 1, flexDirection: "row", alignItems: "center" },
  divider: { width: 1, height: 30, backgroundColor: D.line },
  stat: { flex: 1, alignItems: "center", gap: 2 },
  statHead: { flexDirection: "row", alignItems: "center", gap: 3 },
  statLabel: { fontFamily: F.dr, fontSize: SIZE.caption - 1, lineHeight: 15 },
  statValue: { fontFamily: F.dm, fontSize: SIZE.value, lineHeight: SIZE.value + 5, color: D.ink, fontVariant: ["tabular-nums"] },
  tip: {
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: R.card,
    backgroundColor: D.card,
    ...SHADOW,
  },
  tipText: { flex: 1, fontFamily: F.dr, fontSize: SIZE.body, lineHeight: SIZE.body + 6, color: D.ink },
  note: { marginTop: 12, minHeight: 44, justifyContent: "center" },
  sk: { backgroundColor: alpha(D.ink, 0.08), borderRadius: 6 },
  skStats: { height: 44, marginTop: 18 },
});
