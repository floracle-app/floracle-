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

const ART = 176; // illustration size, px
const SKY_A = 0.16; // sky tint strength at the very top; kept low so Home stays dark

// A muted sky colour per illustration: a token pulled most of the way towards the
// background, so the tint darkens the page rather than lighting it up.
const SKY: Record<WeatherArtKey, string> = {
  clear_day: mix(D.blue, D.bg, 0.35),
  partly_day: mix(D.blue, D.bg, 0.45),
  clear_night: mix(D.blue, D.bg, 0.55),
  partly_night: mix(D.blue, D.bg, 0.6),
  cloudy: mix(D.sub, D.bg, 0.55),
  fog: mix(D.sub, D.bg, 0.5),
  rain: mix(D.blue, D.bg, 0.5),
  snow: mix(D.ink, D.bg, 0.5),
  storm: mix(D.faint, D.bg, 0.4),
};

// The colour of the condition words ("Clear night", "Rain"...), so they echo the picture.
const ACCENT: Record<WeatherArtKey, string> = {
  clear_day: D.sun,
  partly_day: D.sun,
  clear_night: mix(D.sun, D.ink, 0.45), // pale moonlight
  partly_night: mix(D.sun, D.ink, 0.45),
  cloudy: D.sub,
  fog: D.sub,
  rain: D.water,
  snow: D.ink,
  storm: D.primary,
};

// Fade stops on an ease-out curve (cosine), so the tint thins out gradually and has no
// visible end line.
const FADE = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map((o) => ({
  o,
  k: 0.5 + 0.5 * Math.cos(Math.PI * o),
}));

// Each illustration is parsed once, the first time it's shown.
const parsed = new Map<WeatherArtKey, JsxAST | null>();
function artFor(key: WeatherArtKey) {
  if (!parsed.has(key)) parsed.set(key, parse(WEATHER_ART[key]));
  return parsed.get(key) ?? null;
}

// The sky layer. Put it first inside the view that holds the header and the plant
// avatars; it covers that view (plus `above` px up to the top of the screen) and fades out
// below the avatars. It never takes touches. No weather = no tint.
export function WeatherSky({
  art,
  above,
}: {
  art: WeatherArtKey | null;
  above: number;
}) {
  if (!art) return null;
  return (
    // Keyed by the weather, so a change fades in instead of jumping.
    <Animated.View
      key={art}
      entering={FadeIn.duration(500)}
      pointerEvents="none"
      style={[st.sky, { top: -above }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="homeSky" x1="0" y1="0" x2="0" y2="1">
            {FADE.map(({ o, k }) => (
              <Stop
                key={o}
                offset={o}
                stopColor={SKY[art]}
                stopOpacity={SKY_A * k}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#homeSky)" />
      </Svg>
    </Animated.View>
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
        <View style={[st.sk, { width: 104, height: 52, borderRadius: 14 }]} />
        <View style={{ gap: 6 }}>
          <View style={[st.sk, { width: 84, height: 14 }]} />
          <View style={[st.sk, { width: 96, height: 12 }]} />
        </View>
      </View>
      <View style={[st.sk, st.skLine, { width: 240 }]} />
    </Animated.View>
  );
}

function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <Text style={st.line}>
      {label} <Text style={[st.value, { color }]}>{value}</Text>
    </Text>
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
            accessibilityLabel={`${toUnit(data.temperatureC, unit)} degrees, ${look.label}, feels like ${toUnit(data.feelsLikeC, unit)}`}
          >
            <Text style={st.temp}>{t(data.temperatureC)}</Text>
            <View style={st.condCol}>
              <Text style={[st.cond, { color: ACCENT[look.art] }]}>
                {look.label}
              </Text>
              <Text style={st.line}>Feels like {t(data.feelsLikeC)}</Text>
            </View>
          </View>
          {/* Each reading in its own colour, the same ones the plant cards use. */}
          <View style={st.stats}>
            <Stat label="High" value={t(data.highC)} color={D.heat} />
            <Stat label="Low" value={t(data.lowC)} color={D.blue} />
            <Stat
              label="Humidity"
              value={`${Math.round(data.humidity)}%`}
              color={D.air}
            />
            <Stat
              label="Rain"
              value={`${Math.round(data.precipProbability)}%`}
              color={D.water}
            />
            <Stat
              label="UV"
              value={`${Math.round(data.uvIndexMax)}`}
              color={D.sun}
            />
          </View>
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
  // Runs well past the avatars so the fade has room to thin out.
  sky: { position: "absolute", left: 0, right: 0, bottom: -120 },
  wrap: { paddingHorizontal: 16, marginTop: 8 },
  art: {
    position: "absolute",
    width: ART,
    height: ART,
    right: -36, // partly off the screen's right edge
    top: -16, // beside the temperature, clear of the readings row below
    opacity: 0.9,
  },
  greeting: { fontFamily: F.d, fontSize: 24, lineHeight: 32, color: D.ink },
  tempRow: { flexDirection: "row", alignItems: "flex-end", gap: 12 },
  temp: {
    fontFamily: F.dm,
    fontSize: 64,
    lineHeight: 72,
    letterSpacing: -1,
    color: D.ink,
  },
  condCol: { paddingBottom: 12, gap: 2 },
  cond: { fontFamily: F.dm, fontSize: 17, lineHeight: 22 },
  // Same size as the card captions further down Home.
  line: { fontFamily: F.dr, fontSize: 13, lineHeight: 18, color: D.sub },
  value: { fontFamily: F.dm },
  stats: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 14,
    rowGap: 2,
    marginTop: 4,
  },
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
    gap: 12,
    height: 72,
    paddingBottom: 12,
  },
  skLine: { height: 12, marginVertical: 4 },
});
