import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import {
    AccessibilityInfo,
    Animated,
    Easing,
    StyleSheet,
    Text,
    View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { alpha, D } from "./dashTheme";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const V = {
  signin: {
    badge: "#7BC47F",
    ink: "#10201A",
    ring: "#7BC47F",
    spark: D.primary,
    paths: [{ d: "M8 16.5 L13.5 22 L24 11", len: 30 }],
  },
  welcome: {
    badge: D.primary,
    ink: "#1A1407",
    ring: D.primary,
    spark: "#9FD8A2",
    paths: [
      { d: "M16 25 L16 13", len: 12 }, // stem
      { d: "M16 15 C16 10 19.5 7.5 24 7.5 C24 12 21 15 16 15", len: 22 }, // leaf
    ],
  },
} as const;
type Variant = keyof typeof V;

const SPARKS = [
  { x: -46, y: -30, size: 7 },
  { x: 48, y: -22, size: 9 },
  { x: -40, y: 36, size: 6 },
  { x: 44, y: 38, size: 7 },
];

type Props = {
  visible: boolean;
  title: string;
  subtitle?: string;
  onDone: () => void;
  hold?: number;
  variant?: Variant;
};

export function SuccessBanner({
  visible,
  title,
  subtitle,
  onDone,
  hold = 550,
  variant = "signin",
}: Props) {
  const c = V[variant];
  const fade = useRef(new Animated.Value(0)).current; // backdrop + card opacity
  const pop = useRef(new Animated.Value(0)).current; // card scale 0.92 → 1
  const draw = useRef(new Animated.Value(0)).current; // icon stroke 0 → 1
  const burst = useRef(new Animated.Value(0)).current; // ring + sparkles 0 → 1

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    [fade, pop, draw, burst].forEach((v) => v.setValue(0));
    AccessibilityInfo.announceForAccessibility(`${title}. ${subtitle ?? ""}`);

    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (reduce) {
        fade.setValue(1);
        pop.setValue(1);
        draw.setValue(1);
        setTimeout(() => !cancelled && onDone(), hold + 400);
        return;
      }
      const out = Easing.out(Easing.cubic);
      Animated.sequence([
        Animated.parallel([
          Animated.timing(fade, {
            toValue: 1,
            duration: 140,
            useNativeDriver: false,
          }),
          Animated.spring(pop, {
            toValue: 1,
            damping: 16,
            stiffness: 420,
            mass: 0.7,
            useNativeDriver: false,
          }),
        ]),
        Animated.parallel([
          Animated.timing(draw, {
            toValue: 1,
            duration: c.paths.length > 1 ? 340 : 260,
            easing: out,
            useNativeDriver: false,
          }),
          Animated.timing(burst, {
            toValue: 1,
            duration: 420,
            delay: 120,
            easing: out,
            useNativeDriver: false,
          }),
        ]),
        Animated.delay(hold),
        Animated.timing(fade, {
          toValue: 0,
          duration: 160,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: false,
        }),
      ]).start(() => !cancelled && onDone());
    });
    return () => {
      cancelled = true;
    };
  }, [visible]);

  if (!visible) return null;

  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] });
  const n = c.paths.length;
  const dashes = c.paths.map((p, i) =>
    draw.interpolate({
      inputRange: [i / n, (i + 1) / n],
      outputRange: [p.len, 0],
      extrapolate: "clamp",
    }),
  );

  return (
    <View style={[StyleSheet.absoluteFill, s.overlay]}>
      <Animated.View
        style={[StyleSheet.absoluteFill, s.backdrop, { opacity: fade }]}
      />

      <Animated.View
        style={[s.card, { opacity: fade, transform: [{ scale }] }]}
        accessibilityRole="alert"
      >
        <View style={s.badgeWrap}>
          {/* ripple ring */}
          <Animated.View
            style={[
              s.ring,
              {
                borderColor: c.ring,
                opacity: burst.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.5, 0],
                }),
                transform: [
                  {
                    scale: burst.interpolate({
                      inputRange: [0, 1],
                      outputRange: [1, 1.7],
                    }),
                  },
                ],
              },
            ]}
          />
          {/* sparkles */}
          {SPARKS.map((p, i) => (
            <Animated.View
              key={i}
              style={[
                s.spark,
                {
                  backgroundColor: c.spark,
                  width: p.size,
                  height: p.size,
                  opacity: burst.interpolate({
                    inputRange: [0, 0.3, 1],
                    outputRange: [0, 1, 0],
                  }),
                  transform: [
                    {
                      translateX: burst.interpolate({
                        inputRange: [0, 1],
                        outputRange: [p.x * 0.55, p.x],
                      }),
                    },
                    {
                      translateY: burst.interpolate({
                        inputRange: [0, 1],
                        outputRange: [p.y * 0.55, p.y],
                      }),
                    },
                    { rotate: "45deg" },
                    {
                      scale: burst.interpolate({
                        inputRange: [0, 0.4, 1],
                        outputRange: [0.4, 1, 0.6],
                      }),
                    },
                  ],
                },
              ]}
            />
          ))}
          <View style={[s.badge, { backgroundColor: c.badge }]}>
            <Svg width={32} height={32} viewBox="0 0 32 32">
              {c.paths.map((p, i) => (
                <AnimatedPath
                  key={i}
                  d={p.d}
                  stroke={c.ink}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                  strokeDasharray={p.len}
                  strokeDashoffset={dashes[i]}
                />
              ))}
            </Svg>
          </View>
        </View>

        <Text style={s.title}>{title}</Text>
        {subtitle ? <Text style={s.sub}>{subtitle}</Text> : null}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  overlay: {
    zIndex: 100,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  backdrop: { backgroundColor: alpha(D.bg, 0.6) },
  card: {
    width: "100%",
    maxWidth: 300,
    alignItems: "center",
    paddingTop: 28,
    paddingBottom: 24,
    paddingHorizontal: 24,
    borderRadius: 24,
    backgroundColor: D.card,
    borderWidth: 1,
    borderColor: D.hair,
    shadowColor: D.shadow,
    shadowOpacity: 0.45,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
  badgeWrap: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  ring: {
    position: "absolute",
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
  },
  spark: { position: "absolute", borderRadius: 1.5 },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: "IBMPlexSans_600SemiBold",
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.3,
    color: D.ink,
    textAlign: "center",
  },
  sub: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 15,
    lineHeight: 21,
    color: D.sub,
    textAlign: "center",
    marginTop: 6,
  },
});
