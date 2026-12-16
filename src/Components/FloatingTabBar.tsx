// Bottom tab bar: a floating rounded pill. A drop of translucent glass (LiquidDrop) flows
// behind the active tab, and only its icon and label turn amber. GlassSegment matches it.
import { Ionicons } from "@expo/vector-icons";
import type { Tabs } from "expo-router";
import { useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { D, F } from "./dashTheme";
import GlassSurface from "./GlassSurface";
import LiquidDrop from "./LiquidDrop";
import { useTourTabSwitcher, useTourTarget } from "./tour/useTourTarget";

type BottomTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const ICONS: Record<
  string,
  [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]
> = {
  dashboard: ["home", "home-outline"],
  plants: ["medkit", "medkit-outline"],
  discover: ["compass", "compass-outline"],
  settings: ["settings", "settings-outline"],
};

const BAR_HEIGHT = 66;
const PAD = 6; // bar padding around the row of tabs
const ROW_H = BAR_HEIGHT - PAD * 2;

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

  const [rowW, setRowW] = useState(0);

  // The walkthrough switches tabs with the same call a tap uses, and points at the
  // Diagnostics button.
  useTourTabSwitcher((name) => navigation.navigate(name));
  const diagnosticsTarget = useTourTarget("tab.plants");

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
          {rowW > 0 && (
            // Reaches into the bar's padding, so the drop has room to bulge as it lands.
            <LiquidDrop
              id="tabDrop"
              index={state.index}
              count={state.routes.length}
              width={rowW}
              rowH={ROW_H}
              pad={PAD}
            />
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
                {...(route.name === "plants" ? diagnosticsTarget : null)}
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
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  label: { fontFamily: F.m, fontSize: 11, color: D.sub },
  labelOn: { fontFamily: F.s, color: D.primary },
});
