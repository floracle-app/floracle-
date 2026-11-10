// Bottom tab bar: a floating rounded pill. A drop of translucent glass flows behind the
// active tab, and only its icon and label turn amber (iOS style, like the light segment).
import { Ionicons } from "@expo/vector-icons";
import type { Tabs } from "expo-router";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";
import { D, F } from "./dashTheme";
import GlassSurface from "./GlassSurface";

const AnimatedPath = Animated.createAnimatedComponent(Path);

type BottomTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const ICONS: Record<
  string,
  [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]
> = {
  dashboard: ["home", "home-outline"],
  plants: ["flower", "flower-outline"],
  discover: ["compass", "compass-outline"],
  settings: ["settings", "settings-outline"],
};

// Springs for the drop's two ends. The head (facing the new tab) shoots over and stops
// almost dead. The tail lets go a moment later on a looser spring: it drains in late,
// overshoots, and the drop squashes and wobbles before it settles (about 0.8–0.9 s).
const LEAD = { damping: 20, stiffness: 300, mass: 0.6 } as const;
const TRAIL = { damping: 13, stiffness: 120, mass: 0.9 } as const;
const TAIL_DELAY = 60; // ms

const BAR_HEIGHT = 66;
const PAD = 6; // bar padding around the row of tabs
const ROW_H = BAR_HEIGHT - PAD * 2;

// Outline of the drop, from its left edge l to its right edge r, rebuilt every frame.
// At rest it is a plain capsule one tab wide. Stretched, it keeps its volume: the head
// stays round, the tail thins, and the middle pinches into a neck. Squashed shorter
// than a tab (as the tail lands), it bulges taller instead.
function dropShape(l: number, r: number, dir: number, tabW: number) {
  "worklet";
  const cy = PAD + ROW_H / 2;
  const h = ROW_H / 2; // half-height at rest
  const len = Math.max(r - l, 1);
  const k = Math.min(Math.max((len - tabW) / (tabW * 0.9), 0), 1); // 0 rest → 1 fully stretched
  const grow = len < tabW ? Math.min(tabW / len, 1.2) : 1;
  const head = h * (1 - 0.1 * k) * grow;
  const tail = h * (1 - 0.55 * k) * grow;
  const neck = h * (1 - 0.8 * k) * grow;
  const hl = dir > 0 ? tail : head;
  const hr = dir > 0 ? head : tail;
  const rl = Math.min(hl, len / 2);
  const rr = Math.min(hr, len / 2);
  const x0 = l + rl;
  const x1 = r - rr;
  // The neck sits nearer the tail, where the liquid drains first.
  const xm = x0 + (x1 - x0) * (dir > 0 ? 0.4 : 0.6);
  return { cy, hl, hr, neck, rl, rr, x0, x1, xm };
}

function dropPath(l: number, r: number, dir: number, tabW: number) {
  "worklet";
  const { cy, hl, hr, neck, rl, rr, x0, x1, xm } = dropShape(l, r, dir, tabW);
  const d1 = (xm - x0) / 2;
  const d2 = (x1 - xm) / 2;
  return (
    `M${x0},${cy - hl}` +
    `C${x0 + d1},${cy - hl} ${xm - d1},${cy - neck} ${xm},${cy - neck}` +
    `C${xm + d2},${cy - neck} ${x1 - d2},${cy - hr} ${x1},${cy - hr}` +
    `A${rr},${hr} 0 0 1 ${x1},${cy + hr}` +
    `C${x1 - d2},${cy + hr} ${xm + d2},${cy + neck} ${xm},${cy + neck}` +
    `C${xm - d1},${cy + neck} ${x0 + d1},${cy + hl} ${x0},${cy + hl}` +
    `A${rl},${hl} 0 0 1 ${x0},${cy - hl}Z`
  );
}

const barOffset = (bottomInset: number) => Math.max(bottomInset, 12);

// Space the floating bar covers at the bottom of a tab screen. Add it to a ScrollView's
// bottom padding so the last row can scroll clear of the bar.
export function useTabBarSpace() {
  const { bottom } = useSafeAreaInsets();
  return BAR_HEIGHT + barOffset(bottom);
}

export default function FloatingTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets();

  // Every tab is the same width, so tab i spans [i × tabW, (i + 1) × tabW].
  const [rowW, setRowW] = useState(0);
  const tabW = rowW / state.routes.length;
  const reduceMotion = useReducedMotion();

  // The drop's two ends move separately: the head on LEAD, the tail on TRAIL.
  const left = useSharedValue(0);
  const right = useSharedValue(0);
  const dir = useSharedValue(1); // +1 flowing right, -1 flowing left
  const placed = useRef(false);
  const prevIndex = useRef(state.index);
  useEffect(() => {
    if (!tabW) return;
    const toL = state.index * tabW;
    const toR = toL + tabW;
    const goingRight = state.index > prevIndex.current;
    prevIndex.current = state.index;
    if (!placed.current || reduceMotion) {
      // First layout, or Reduce Motion: jump into place.
      left.value = toL;
      right.value = toR;
      placed.current = true;
      return;
    }
    dir.value = goingRight ? 1 : -1;
    const head = (to: number) => withSpring(to, LEAD);
    const tail = (to: number) => withDelay(TAIL_DELAY, withSpring(to, TRAIL));
    left.value = goingRight ? tail(toL) : head(toL);
    right.value = goingRight ? head(toR) : tail(toR);
  }, [state.index, tabW, reduceMotion]);

  const drop = useAnimatedProps(
    () => ({ d: dropPath(left.value, right.value, dir.value, tabW) }),
    [tabW],
  );
  // Same outline again, for the reflection layer (one animatedProps per component).
  const gloss = useAnimatedProps(
    () => ({ d: dropPath(left.value, right.value, dir.value, tabW) }),
    [tabW],
  );

  return (
    <View
      style={[s.wrap, { bottom: barOffset(bottom) }]}
      pointerEvents="box-none"
    >
      {/* Android: no blur here. The screens behind the bar live outside this component,
          so there is no BlurTargetView to sample; tint, edge and sheen carry the glass. */}
      <GlassSurface radius={33} blur interactive style={s.bar}>
        <View
          style={s.row}
          onLayout={(e) => setRowW(e.nativeEvent.layout.width)}
        >
          {tabW > 0 && (
            // Drawn as one shape so it can pinch and bulge. Clear glass: the body is nearly
            // see-through (a faint sheen up top, a faint reflection along the bottom), and
            // what you mostly see is the rim catching light, brightest along the top.
            // Both gradients follow the drop's own bounds, so the light moves with it.
            <Svg
              pointerEvents="none"
              style={s.drop}
              width={rowW}
              height={ROW_H + PAD * 2}
            >
              <Defs>
                <LinearGradient id="tabDropBody" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={D.ink} stopOpacity={0.09} />
                  <Stop offset="0.4" stopColor={D.ink} stopOpacity={0.01} />
                  <Stop offset="0.75" stopColor={D.ink} stopOpacity={0.01} />
                  <Stop offset="1" stopColor={D.ink} stopOpacity={0.05} />
                </LinearGradient>
                <LinearGradient id="tabDropRim" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={D.ink} stopOpacity={0.55} />
                  <Stop offset="0.45" stopColor={D.ink} stopOpacity={0.1} />
                  <Stop offset="1" stopColor={D.ink} stopOpacity={0.28} />
                </LinearGradient>
                {/* Reflection: a soft glow with no edge of its own, centred near the top and
                    a little left (light from the upper left), fading out well before the
                    middle. The drop's outline is its only boundary. */}
                <RadialGradient
                  id="tabDropGloss"
                  cx="0.38"
                  cy="0.05"
                  rx="0.55"
                  ry="0.7"
                  fx="0.32"
                  fy="0"
                >
                  <Stop offset="0" stopColor={D.ink} stopOpacity={0.2} />
                  <Stop offset="0.45" stopColor={D.ink} stopOpacity={0.07} />
                  <Stop offset="1" stopColor={D.ink} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <AnimatedPath
                animatedProps={drop}
                fill="url(#tabDropBody)"
                stroke="url(#tabDropRim)"
                strokeWidth={1.2}
              />
              <AnimatedPath animatedProps={gloss} fill="url(#tabDropGloss)" />
            </Svg>
          )}
          {state.routes.map((route: any, index: number) => {
            const focused = state.index === index;
            const { options } = descriptors[route.key];
            const [on, off] = ICONS[route.name] ?? [
              "ellipse",
              "ellipse-outline",
            ];
            const label = String(options.title ?? route.name);
            return (
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
                onPress={() => {
                  const e = navigation.emit({
                    type: "tabPress",
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !e.defaultPrevented)
                    navigation.navigate(route.name);
                }}
                style={s.tab}
              >
                <Ionicons
                  name={focused ? on : off}
                  size={22}
                  color={focused ? D.primary : D.sub}
                />
                <Text style={[s.label, focused && s.labelOn]} numberOfLines={1}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </GlassSurface>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16 },
  // Fill, edge and rounding come from GlassSurface. No drop shadow: it would be clipped
  // by the glass's overflow: hidden, and the lighter edge already lifts the bar.
  bar: {
    height: BAR_HEIGHT,
    padding: PAD,
  },
  row: { flex: 1, flexDirection: "row" },
  // Reaches into the bar's padding, so the drop has room to bulge as it lands.
  drop: { position: "absolute", top: -PAD, left: 0 },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  label: { fontFamily: F.m, fontSize: 11, color: D.sub },
  labelOn: { fontFamily: F.s, color: D.primary },
});
