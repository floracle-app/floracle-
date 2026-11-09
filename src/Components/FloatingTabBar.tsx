// Bottom tab bar: a floating rounded pill. The active tab gets an amber highlight.
import { Ionicons } from "@expo/vector-icons";
import type { Tabs } from "expo-router";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { D, F } from "./dashTheme";
import GlassSurface from "./GlassSurface";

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

const BAR_HEIGHT = 66;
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
  return (
    <View
      style={[s.wrap, { bottom: barOffset(bottom) }]}
      pointerEvents="box-none"
    >
      {/* Android: no blur here. The screens behind the bar live outside this component,
          so there is no BlurTargetView to sample; tint, edge and sheen carry the glass. */}
      <GlassSurface radius={33} blur interactive style={s.bar}>
        {state.routes.map((route: any, index: number) => {
          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const [on, off] = ICONS[route.name] ?? ["ellipse", "ellipse-outline"];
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
              <View style={[s.pill, focused && s.pillOn]}>
                <Ionicons
                  name={focused ? on : off}
                  size={21}
                  color={focused ? D.primary : D.faint}
                />
                {focused ? <Text style={s.label}>{label}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </GlassSurface>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16 },
  // Fill, edge and rounding come from GlassSurface. No drop shadow: it would be clipped
  // by the glass's overflow: hidden, and the lighter edge already lifts the bar.
  bar: {
    flexDirection: "row",
    height: BAR_HEIGHT,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
  },
  pillOn: { backgroundColor: D.mustardSoft },
  label: { fontFamily: F.s, fontSize: 13, color: D.primary },
});
