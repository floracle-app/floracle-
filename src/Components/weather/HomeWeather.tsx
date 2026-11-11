// Home's weather header: a photo of today's sky in the top right corner, fading into the
// page, with the greeting, temperature, readings and a plant tip over it. No card around
// it. Data comes from useWeather (services/weather.ts).
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Defs,
  Image as SvgImage,
  JsxAST,
  LinearGradient,
  Mask,
  Rect,
  Stop,
  SvgAst,
  parse,
} from "react-native-svg";
import { getCurrentFirstName, getCurrentTempUnit } from "../../auth";
import { plantTip, toUnit, weatherLook } from "../../services/weather";
import type { Weather } from "../../types/api";
import { D, F, SURFACE, alpha, mix } from "../dashTheme";
import { WEATHER_ART, WeatherArtKey } from "./weatherArt";

export type WeatherState = {
  data: Weather | null;
  loading: boolean;
  stale: boolean;
};

// Sky photos, one per illustration key. A key missing here falls back to the SVG with the
// same name (weatherArt.ts). Static requires: Metro bundles exactly these files.
const PHOTO: Partial<Record<WeatherArtKey, number>> = {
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

const BACKDROP = 360; // px, square

// The colour of the condition words ("Clear night", "Rain"...), a soft echo of the sky.
const ACCENT: Record<WeatherArtKey, string> = {
  clear_day: mix(D.sun, D.ink, 0.35),
  partly_day: mix(D.sun, D.ink, 0.45),
  clear_night: mix(D.sun, D.ink, 0.5), // pale moonlight
  partly_night: mix(D.sun, D.ink, 0.55),
  cloudy: mix(D.sub, D.ink, 0.3),
  fog: mix(D.sub, D.ink, 0.3),
  rain: mix(D.blue, D.ink, 0.3),
  snow: mix(D.blue, D.ink, 0.6),
  storm: mix(D.blue, D.ink, 0.2),
};

// Ease-out fade stops (cosine), so the photo thins out with no visible edge.
const ease = (n: number) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return { t, k: 0.5 + 0.5 * Math.cos(Math.PI * t) }; // 1 → 0
  });
const FADE = ease(8);

// Each SVG fallback is parsed once, the first time it's shown.
const parsed = new Map<WeatherArtKey, JsxAST | null>();
function artFor(key: WeatherArtKey) {
  if (!parsed.has(key)) parsed.set(key, parse(WEATHER_ART[key]));
  return parsed.get(key) ?? null;
}

// The sky photo, top right, bleeding off the right edge and up under the status bar.
// Its left ~40% and bottom ~35% fade out through an alpha mask, so it melts into
// whatever is behind it (the background video) with no rectangle edge. Put it first
// inside the view that holds the top bar and header; `above` is how far that view starts
// below the top of the screen. No weather = nothing (the plain background).
export function WeatherBackdrop({
  art,
  above,
}: {
  art: WeatherArtKey | null;
  above: number;
}) {
  if (!art) return null;
  const photo = PHOTO[art];
  const ast = photo ? null : artFor(art);
  const S = BACKDROP;
  return (
    // Keyed by the weather, so a change fades in instead of jumping.
    <Animated.View
      key={art}
      entering={FadeIn.duration(500)}
      pointerEvents="none"
      style={[st.backdrop, { top: -above }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {photo ? (
        <Svg width={S} height={S}>
          <Defs>
            {/* Mask: white shows the photo, black hides it. Two dark fades are
                painted over a white square: from the left edge and from the bottom. */}
            <LinearGradient id="bdLeft" x1="0" y1="0" x2="0.4" y2="0">
              {FADE.map(({ t, k }) => (
                <Stop key={t} offset={t} stopColor={D.shadow} stopOpacity={k} />
              ))}
            </LinearGradient>
            <LinearGradient id="bdBottom" x1="0" y1="1" x2="0" y2="0.65">
              {FADE.map(({ t, k }) => (
                <Stop key={t} offset={t} stopColor={D.shadow} stopOpacity={k} />
              ))}
            </LinearGradient>
            <Mask
              id="bdMask"
              x="0"
              y="0"
              width={S}
              height={S}
              maskUnits="userSpaceOnUse"
            >
              <Rect width={S} height={S} fill={D.ink} />
              <Rect width={S} height={S} fill="url(#bdLeft)" />
              <Rect width={S} height={S} fill="url(#bdBottom)" />
            </Mask>
          </Defs>
          <SvgImage
            href={photo}
            width={S}
            height={S}
            preserveAspectRatio="xMidYMid slice"
            mask="url(#bdMask)"
          />
        </Svg>
      ) : ast ? (
        <View style={st.fallbackArt}>
          <SvgAst ast={ast} override={{ width: "100%", height: "100%" }} />
        </View>
      ) : null}
    </Animated.View>
  );
}

function greeting(name: string | null) {
  const h = new Date().getHours();
  const part =
    h < 5 ? "evening" : h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
  return name ? `Good ${part}, ${name}` : `Good ${part}`;
}

// Grey placeholder bars in the shape of the temperature and the readings, gently pulsing.
function Skeleton() {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!reduceMotion)
      pulse.value = withRepeat(withTiming(0.5, { duration: 800 }), -1, true);
  }, [reduceMotion]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View style={style} accessibilityLabel="Loading the weather">
      <View style={[st.tempRow, st.pad]}>
        <View style={[st.sk, { width: 104, height: 64, borderRadius: 16 }]} />
        <View style={{ gap: 8 }}>
          <View style={[st.sk, { width: 88, height: 14 }]} />
          <View style={[st.sk, { width: 96, height: 12 }]} />
        </View>
      </View>
      <View style={[st.sk, st.skStats]} />
    </Animated.View>
  );
}

type IconName = keyof typeof Ionicons.glyphMap;

// One reading: an outline icon and label over the value. `tint` colours the icon and
// label (one colour per kind of reading); `hot` turns the value amber when it matters now.
function Stat({
  icon,
  label,
  value,
  tint = D.sub,
  hot,
}: {
  icon: IconName;
  label: string;
  value: string;
  tint?: string;
  hot?: boolean;
}) {
  return (
    <View style={st.stat} accessible accessibilityLabel={`${label} ${value}`}>
      <View style={st.statHead}>
        <Ionicons name={icon} size={14} color={tint} />
        <Text style={[st.statLabel, { color: tint }]}>{label}</Text>
      </View>
      <Text style={[st.statValue, hot && { color: D.orangeText }]}>
        {value}
      </Text>
    </View>
  );
}

export function WeatherHeader({
  weather,
  noZip,
}: {
  weather: WeatherState;
  noZip: boolean;
}) {
  const { data, loading } = weather;
  const unit = getCurrentTempUnit();
  const look = data ? weatherLook(data.weatherCode, data.daytime) : null;
  const t = (c: number) => `${toUnit(c, unit)}°`;

  // Five readings: the backend sends no wind or other extra one yet.
  const stats: {
    icon: IconName;
    label: string;
    value: string;
    tint?: string;
    hot?: boolean;
  }[] = data
    ? [
        {
          icon: "arrow-up-outline",
          label: "High",
          value: t(data.highC),
          tint: D.redText,
          hot: data.highC > 30,
        },
        {
          icon: "arrow-down-outline",
          label: "Low",
          value: t(data.lowC),
          tint: D.blueText,
        },
        {
          icon: "water-outline",
          label: "Humidity",
          value: `${Math.round(data.humidity)}%`,
          tint: D.greenText,
        },
        {
          icon: "umbrella-outline",
          label: "Rain",
          value: `${Math.round(data.precipProbability)}%`,
          hot: data.precipProbability > 50,
        },
        {
          icon: "sunny-outline",
          label: "UV",
          value: `${Math.round(data.uvIndexMax)}`,
          tint: D.sun,
          hot: data.uvIndexMax >= 6,
        },
      ]
    : [];

  return (
    <View style={st.wrap}>
      <Text style={[st.greeting, st.pad]} accessibilityRole="header">
        {greeting(getCurrentFirstName())}
      </Text>

      {data && look ? (
        <>
          <View
            style={[st.tempRow, st.pad]}
            accessible
            accessibilityLabel={`${toUnit(data.temperatureC, unit)} degrees, ${look.label}, feels like ${toUnit(data.feelsLikeC, unit)}`}
          >
            <View style={st.tempBox}>
              <Text style={st.temp}>{toUnit(data.temperatureC, unit)}</Text>
              <Text style={st.deg}>°</Text>
            </View>
            <View style={st.condCol}>
              <Text style={[st.cond, { color: ACCENT[look.art] }]}>
                {look.label}
              </Text>
              <Text style={st.feels}>Feels like {t(data.feelsLikeC)}</Text>
            </View>
          </View>

          {/* One row with thin dividers; scrolls sideways on narrow screens, never wraps. */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={st.stats}
          >
            {stats.map((x, i) => (
              <View key={x.label} style={st.statCell}>
                {i > 0 ? <View style={st.divider} /> : null}
                <Stat {...x} />
              </View>
            ))}
          </ScrollView>

          <View style={st.tip}>
            <Ionicons name="bulb-outline" size={16} color={D.primary} />
            <Text style={st.tipText}>{plantTip(data)}</Text>
          </View>
        </>
      ) : loading ? (
        <Skeleton />
      ) : noZip ? (
        <Pressable
          onPress={() => router.push("/(tabs)/settings")}
          accessibilityRole="button"
          style={({ pressed }) => [
            st.note,
            st.pad,
            pressed && { opacity: 0.6 },
          ]}
        >
          <Text style={st.feels}>Add your zip code to see local weather</Text>
        </Pressable>
      ) : (
        <Text style={[st.feels, st.note, st.pad]}>
          Local weather isn't available right now
        </Text>
      )}
    </View>
  );
}

// Type scale (Fredoka only): 12 labels · 14 secondary · 17 values · 22 greeting · 76 temperature.
const st = StyleSheet.create({
  backdrop: {
    position: "absolute",
    right: -48, // bleeds off the right edge
    width: BACKDROP,
    height: BACKDROP,
  },
  fallbackArt: {
    position: "absolute",
    width: 200,
    height: 200,
    right: 48,
    top: 64,
    opacity: 0.9,
  },
  wrap: { marginTop: 8 },
  pad: { paddingHorizontal: 16 },
  greeting: { fontFamily: F.dm, fontSize: 22, lineHeight: 28, color: D.ink },
  tempRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 4,
  },
  tempBox: { flexDirection: "row", alignItems: "flex-start" },
  temp: {
    fontFamily: F.dr,
    fontSize: 76,
    lineHeight: 84,
    letterSpacing: -1.5,
    color: D.ink,
  },
  // Small raised degree sign.
  deg: {
    fontFamily: F.dr,
    fontSize: 22,
    lineHeight: 28,
    color: D.ink,
    marginTop: 12,
    marginLeft: 2,
  },
  condCol: { gap: 2 },
  cond: { fontFamily: F.dm, fontSize: 17, lineHeight: 22 },
  feels: { fontFamily: F.dr, fontSize: 14, lineHeight: 20, color: D.sub },
  stats: { paddingHorizontal: 16, marginTop: 8 },
  statCell: { flexDirection: "row", alignItems: "center" },
  divider: {
    width: 1,
    height: 32,
    backgroundColor: D.line,
    marginHorizontal: 14,
  },
  stat: { gap: 2 },
  statHead: { flexDirection: "row", alignItems: "center", gap: 4 },
  statLabel: { fontFamily: F.dr, fontSize: 12, lineHeight: 16, color: D.sub },
  statValue: { fontFamily: F.dm, fontSize: 17, lineHeight: 22, color: D.ink },
  // Same surface and width as the cards further down Home.
  tip: {
    ...SURFACE,
    marginHorizontal: 16,
    marginTop: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  tipText: {
    flex: 1,
    fontFamily: F.dr,
    fontSize: 14,
    lineHeight: 20,
    color: D.ink,
  },
  note: { marginTop: 8, minHeight: 44, justifyContent: "center" },
  sk: { backgroundColor: alpha(D.ink, 0.08), borderRadius: 6 },
  skStats: { height: 40, marginHorizontal: 16, marginTop: 12 },
});
