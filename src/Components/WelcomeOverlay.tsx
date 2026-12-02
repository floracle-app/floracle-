import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import React from "react";
import {
    AccessibilityInfo,
    Animated,
    Easing,
    Platform,
    StyleSheet,
    View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { alpha, D } from "./dashTheme";

const SafePath = Platform.OS === "web"
  ? React.forwardRef<any, any>(({ collapsable: _c, ...props }, ref) => <Path ref={ref} {...props} />)
  : Path;
const AnimatedPath = Animated.createAnimatedComponent(SafePath);

const GREEN = "#7BC47F";
const GOLD = D.primary;
const INK_ON_GREEN = "#10201A";

const SPARKS = [
  { x: -62, y: -40, size: 8 },
  { x: 66, y: -30, size: 10 },
  { x: -56, y: 48, size: 7 },
  { x: 60, y: 52, size: 8 },
];

type Props = {
  visible: boolean;
  title: string;
  subtitle?: string;
  onDone: () => void;
  hold?: number;
  variant?: "welcome" | "signin";
};

export function WelcomeOverlay({
  visible,
  title,
  subtitle,
  onDone,
  hold,
  variant = "welcome",
}: Props) {
  const holdMs = hold ?? (variant === "signin" ? 450 : 600);

  const bg = useRef(new Animated.Value(0)).current; // whole overlay opacity
  const text = useRef(new Animated.Value(0)).current;
  // welcome (sprout)
  const ground = useRef(new Animated.Value(0)).current;
  const stem = useRef(new Animated.Value(0)).current;
  const leafL = useRef(new Animated.Value(0)).current;
  const leafR = useRef(new Animated.Value(0)).current;
  // signin (check)
  const pop = useRef(new Animated.Value(0)).current;
  const check = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;

  const all = [bg, text, ground, stem, leafL, leafR, pop, check, burst];

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    all.forEach((v) => v.setValue(0));
    AccessibilityInfo.announceForAccessibility(`${title}. ${subtitle ?? ""}`);

    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (reduce) {
        all.forEach((v) => v.setValue(1));
        burst.setValue(1);
        setTimeout(() => !cancelled && onDone(), holdMs + 500);
        return;
      }
      const out = Easing.out(Easing.cubic);
      const grow = (v: Animated.Value, duration: number, delay = 0) =>
        Animated.timing(v, {
          toValue: 1,
          duration,
          delay,
          easing: out,
          useNativeDriver: false,
        });
      const fadeOut = (ms: number) =>
        Animated.timing(bg, {
          toValue: 0,
          duration: ms,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: false,
        });

      const steps =
        variant === "signin"
          ? [
              grow(bg, 120),
              Animated.parallel([
                Animated.spring(pop, {
                  toValue: 1,
                  damping: 12,
                  stiffness: 380,
                  mass: 0.7,
                  useNativeDriver: false,
                }),
                grow(check, 240, 100),
                grow(burst, 420, 140),
                grow(text, 220, 120),
              ]),
              Animated.delay(holdMs),
              fadeOut(160),
            ]
          : [
              grow(bg, 150),
              Animated.parallel([
                grow(ground, 200),
                grow(stem, 260, 60),
                grow(leafL, 240, 220),
                grow(leafR, 240, 300),
                grow(text, 260, 240),
              ]),
              Animated.delay(holdMs),
              fadeOut(180),
            ];

      Animated.sequence(steps).start(() => !cancelled && onDone());
    });
    return () => {
      cancelled = true;
    };
  }, [visible]);

  if (!visible) return null;

  const off = (v: Animated.Value, len: number) =>
    v.interpolate({ inputRange: [0, 1], outputRange: [len, 0] });
  const fill = (v: Animated.Value) =>
    v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0, 0.95] });

  const titleStyle = [
    variant === "signin" ? s.titleSm : s.title,
    {
      opacity: text,
      transform: [
        {
          translateY: text.interpolate({
            inputRange: [0, 1],
            outputRange: [14, 0],
          }),
        },
      ],
    },
  ];

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, s.overlay, { opacity: bg }]}
      accessibilityRole="alert"
    >
      {variant === "welcome" ? (
        <Svg width={150} height={150} viewBox="0 0 120 120">
          <AnimatedPath
            d="M28 98 Q60 90 92 98"
            stroke={GOLD}
            strokeWidth={3.5}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={70}
            strokeDashoffset={off(ground, 70)}
          />
          <AnimatedPath
            d="M60 94 L60 56"
            stroke={GREEN}
            strokeWidth={3.5}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={40}
            strokeDashoffset={off(stem, 40)}
          />
          <AnimatedPath
            d="M60 74 C44 74 34 64 32 50 C46 50 58 58 60 74"
            stroke={GREEN}
            strokeWidth={2}
            strokeLinejoin="round"
            fill={GREEN}
            fillOpacity={fill(leafL)}
            strokeDasharray={90}
            strokeDashoffset={off(leafL, 90)}
          />
          <AnimatedPath
            d="M60 62 C60 46 72 36 90 36 C90 54 78 64 60 62"
            stroke={GREEN}
            strokeWidth={2}
            strokeLinejoin="round"
            fill={GREEN}
            fillOpacity={fill(leafR)}
            strokeDasharray={100}
            strokeDashoffset={off(leafR, 100)}
          />
        </Svg>
      ) : (
        <View style={s.badgeWrap}>
          <Animated.View
            style={[
              s.ring,
              {
                opacity: burst.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.5, 0],
                }),
                transform: [
                  {
                    scale: burst.interpolate({
                      inputRange: [0, 1],
                      outputRange: [1, 1.8],
                    }),
                  },
                ],
              },
            ]}
          />
          {SPARKS.map((p, i) => (
            <Animated.View
              key={i}
              style={[
                s.spark,
                {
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
          <Animated.View
            style={[
              s.badge,
              {
                transform: [
                  {
                    scale: pop.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.6, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <Svg width={44} height={44} viewBox="0 0 32 32">
              <AnimatedPath
                d="M8 16.5 L13.5 22 L24 11"
                stroke={INK_ON_GREEN}
                strokeWidth={3.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                strokeDasharray={30}
                strokeDashoffset={off(check, 30)}
              />
            </Svg>
          </Animated.View>
        </View>
      )}

      <Animated.Text style={titleStyle}>{title}</Animated.Text>
      {subtitle ? (
        <Animated.Text style={[s.sub, { opacity: text }]}>
          {subtitle}
        </Animated.Text>
      ) : null}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  overlay: {
    zIndex: 100,
    backgroundColor: alpha(D.bg, 0.97),
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  title: {
    fontFamily: "Fredoka_600SemiBold",
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.5,
    color: D.ink,
    textAlign: "center",
    marginTop: 20,
  },
  titleSm: {
    fontFamily: "Fredoka_600SemiBold",
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.4,
    color: D.ink,
    textAlign: "center",
    marginTop: 26,
  },
  sub: {
    fontFamily: "Nunito_400Regular",
    fontSize: 17,
    lineHeight: 25,
    color: D.sub,
    textAlign: "center",
    marginTop: 10,
  },
  badgeWrap: {
    width: 88,
    height: 88,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2,
    borderColor: GREEN,
  },
  spark: { position: "absolute", backgroundColor: GOLD, borderRadius: 1.5 },
  badge: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
  },
});
