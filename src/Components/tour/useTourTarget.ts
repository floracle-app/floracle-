// Hooks screens use to take part in the walkthrough. None of them change how a screen behaves
// when the tour is closed.
import { useCallback, useContext, useEffect, useRef } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView, View } from "react-native";
import { TourControlContext, TourRegistryContext } from "./tourContext";
import type { TourTab, TourTargetId } from "./walkthroughSteps";

// Marks a spot Sprout can point at: spread the result on a View, e.g.
//   <View {...useTourTarget("home.weather")}>...</View>
// collapsable={false} stops Android from optimising the View away, which would make it
// impossible to measure. onLayout tells the tour to re-measure if the spot moves.
export function useTourTarget(id: TourTargetId) {
  const { registerTarget, notifyLayout } = useContext(TourRegistryContext);
  const ref = useCallback((node: View | null) => registerTarget(id, node), [id, registerTarget]);
  const onLayout = useCallback(() => notifyLayout(id), [id, notifyLayout]);
  return { ref, onLayout, collapsable: false as const };
}

// Lets the tour scroll a tab's main ScrollView so a spot comes into view. Spread the result on
// that ScrollView (it must not already have its own ref or onScroll).
export function useTourScroller(tab: TourTab) {
  const { registerScroller } = useContext(TourRegistryContext);
  const ref = useRef<ScrollView>(null);
  const offset = useRef(0);
  useEffect(() => {
    registerScroller(tab, {
      scrollBy: (dy, animated) =>
        ref.current?.scrollTo({ y: Math.max(0, offset.current + dy), animated }),
    });
    return () => registerScroller(tab, null);
  }, [tab, registerScroller]);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = e.nativeEvent.contentOffset.y;
  }, []);
  return { ref, onScroll, scrollEventThrottle: 32 };
}

// The tab bar hands over its own "go to this tab" call, so the tour switches tabs exactly the
// way a tap on the bar does (no extra screens on the back stack).
export function useTourTabSwitcher(switchTab: (tab: TourTab) => void) {
  const { registerTabSwitcher } = useContext(TourRegistryContext);
  const latest = useRef(switchTab);
  latest.current = switchTab;
  useEffect(() => {
    registerTabSwitcher((tab) => latest.current(tab));
    return () => registerTabSwitcher(null);
  }, [registerTabSwitcher]);
}

export const useTour = () => useContext(TourControlContext);
