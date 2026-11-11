// Home's weather header: a soft "sky" tint behind the top of the screen, today's weather
// over it, and a large illustration hanging off the right edge. No card: everything blends
// into the page. Data comes from useWeather (services/weather.ts).
import { router } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
  JsxAST,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
  SvgAst,
  parse,
} from "react-native-svg";
import { getCurrentFirstName, getCurrentTempUnit } from "../../auth";
import { plantTip, toUnit, weatherLook } from "../../services/weather";
import type { Weather } from "../../types/api";
import { D, F, alpha, mix } from "../dashTheme";
import { WEATHER_ART, WeatherArtKey } from "./weatherArt";

export type WeatherState = {
  data: Weather | null;
  loading: boolean;
  stale: boolean;
};

const ART = 236; // illustration size, px
const BASE_A = 0.14; // neutral sky strength at the top (always shown)
const TINT_A = 0.22; // weather tint on top of it: about a third together

// A low-saturation sky colour per illustration, blended from theme tokens.
const SKY: Record<WeatherArtKey, string> = {
  clear_day: mix(D.blue, D.sub, 0.35),
  partly_day: mix(D.blue, D.sub, 0.45),
  clear_night: mix(D.blue, D.bg, 0.4),
  partly_night: mix(D.blue, D.bg, 0.45),
  cloudy: D.sub,
  fog: D.sub,
  rain: mix(D.blue, D.sub, 0.6),
  snow: mix(D.ink, D.blue, 0.25),
  storm: mix(D.faint, D.blue, 0.3),
};
const NEUTRAL = mix(D.sub, D.bg, 0.4);

// Each illustration is parsed once, the first time it's shown.
const parsed = new Map<WeatherArtKey, JsxAST | null>();
function artFor(key: WeatherArtKey) {
  if (!parsed.has(key)) parsed.set(key, parse(WEATHER_ART[key]));
  return parsed.get(key) ?? null;
}

// One vertical fade, strongest at the top and gone at the bottom edge.
function Fade({ id, color, a }: { id: string; color: string; a: number }) {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={a} />
          <Stop offset="0.5" stopColor={color} stopOpacity={a * 0.45} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

// The sky layer. Put it first inside the view that holds the header and the plant
// avatars; it covers that view (plus `above` px up to the top of the screen) and fades out
// just below it. It never takes touches.
export function WeatherSky({
  art,
  above,
}: {
  art: WeatherArtKey | null;
  above: number;
}) {
  return (
    <View
      pointerEvents="none"
      style={[st.sky, { top: -above }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Fade id="skyBase" color={NEUTRAL} a={BASE_A} />
      {art ? (
        // Keyed by the weather, so a change fades in instead of jumping.
        <Animated.View
          key={art}
          entering={FadeIn.duration(500)}
          style={StyleSheet.absoluteFill}
        >
          <Fade id="skyTint" color={SKY[art]} a={TINT_A} />
        </Animated.View>
      ) : null}
      {/* A faint warm glow low on the left, where the sky meets the plant cards. */}
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient
            id="skyWarm"
            cx="0.05"
            cy="0.9"
            rx="0.7"
            ry="0.4"
            fx="0.05"
            fy="0.9"
          >
            <Stop offset="0" stopColor={D.orange} stopOpacity={0.07} />
            <Stop offset="1" stopColor={D.orange} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#skyWarm)" />
      </Svg>
    </View>
  );
}

function greeting(name: string | null) {
  const h = new Date().getHours();
  const part =
    h < 5 ? "evening" : h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
  return name ? `Good ${part}, ${name}` : `Good ${part}`;
}

// Grey placeholder bars the same height as the lines they stand in for, gently pulsing.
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
      <View style={st.skTempRow}>
        <View style={[st.sk, { width: 120, height: 60, borderRadius: 14 }]} />
        <View style={[st.sk, { width: 90, height: 16 }]} />
      </View>
      <View style={[st.sk, st.skLine, { width: 210 }]} />
      <View style={[st.sk, st.skLine, { width: 170 }]} />
    </Animated.View>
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
  const ast = look ? artFor(look.art) : null;
  const t = (c: number) => `${toUnit(c, unit)}°`;

  return (
    <View style={st.wrap}>
      {ast && look ? (
        // Behind the text, hanging off the right edge of the screen.
        <Animated.View
          key={look.art}
          entering={FadeIn.duration(500)}
          pointerEvents="none"
          style={st.art}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <SvgAst ast={ast} override={{ width: "100%", height: "100%" }} />
        </Animated.View>
      ) : null}

      <Text style={st.greeting} accessibilityRole="header">
        {greeting(getCurrentFirstName())}
      </Text>

      {data && look ? (
        <>
          <View
            style={st.tempRow}
            accessible
            accessibilityLabel={`${toUnit(data.temperatureC, unit)} degrees, ${look.label}`}
          >
            <Text style={st.temp}>{t(data.temperatureC)}</Text>
            <Text style={st.cond}>{look.label}</Text>
          </View>
          <Text style={st.line}>
            Feels like {t(data.feelsLikeC)} · High {t(data.highC)} · Low{" "}
            {t(data.lowC)}
          </Text>
          <Text style={st.line}>
            Humidity {Math.round(data.humidity)}% · Rain{" "}
            {Math.round(data.precipProbability)}% · UV{" "}
            {Math.round(data.uvIndexMax)}
          </Text>
          <View style={st.tip}>
            <Text style={st.tipText}>{plantTip(data)}</Text>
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
          <Text style={st.line}>Add your zip code to see local weather</Text>
        </Pressable>
      ) : (
        <Text style={[st.line, st.note]}>
          Local weather isn't available right now
        </Text>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  sky: { position: "absolute", left: 0, right: 0, bottom: -32 },
  wrap: { paddingHorizontal: 16, marginTop: 8 },
  art: {
    position: "absolute",
    width: ART,
    height: ART,
    right: -64,
    top: -8, // below the bell and profile buttons; the glow runs down to the avatars
  },
  greeting: { fontFamily: F.d, fontSize: 26, lineHeight: 34, color: D.ink },
  tempRow: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  temp: {
    fontFamily: F.dm,
    fontSize: 78,
    lineHeight: 88,
    letterSpacing: -1.5,
    color: D.ink,
  },
  cond: { fontFamily: F.dm, fontSize: 18, lineHeight: 24, color: D.ink },
  // Same size as the card captions further down Home.
  line: { fontFamily: F.dr, fontSize: 13, lineHeight: 18, color: D.sub },
  tip: {
    marginTop: 14,
    borderLeftWidth: 2,
    borderLeftColor: D.orange,
    paddingLeft: 10,
    paddingVertical: 2,
  },
  tipText: {
    fontFamily: F.dr,
    fontSize: 14,
    lineHeight: 20,
    color: D.orangeText,
  },
  note: { marginTop: 8, minHeight: 44, justifyContent: "center" },
  sk: { backgroundColor: alpha(D.ink, 0.08), borderRadius: 6 },
  skTempRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    height: 88,
    paddingBottom: 14,
  },
  skLine: { height: 12, marginVertical: 3 },
});
