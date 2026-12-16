// Small shared animations, all on Reanimated (already in the app, no extra package).
// Every loop and bounce here stops when the phone's Reduce Motion setting is on.
import { forwardRef, useEffect, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";

// A Pressable that squishes a little while held, then springs back.
// Takes every Pressable prop (including a walkthrough target's ref and onLayout); containerStyle
// goes on the outer box that does the squishing, for flex or margin.
export const PressScale = forwardRef<
  View,
  PressableProps & { scaleTo?: number; containerStyle?: StyleProp<ViewStyle> }
>(function PressScale({ scaleTo = 0.96, containerStyle, onPressIn, onPressOut, ...rest }, ref) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[containerStyle, style]}>
      <Pressable
        ref={ref}
        {...rest}
        onPressIn={(e) => {
          if (!reduce) scale.value = withSpring(scaleTo, { damping: 20, stiffness: 400 });
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          scale.value = withSpring(1, { damping: 12, stiffness: 260 });
          onPressOut?.(e);
        }}
      />
    </Animated.View>
  );
});

// A slow up-and-down bob (a few points), for Sprout and other characters.
// `on` lets a caller switch it off without breaking the rules of hooks.
export function useFloat(amp = 4, duration = 1800, on = true) {
  const reduce = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce || !on) return;
    t.value = withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(t);
  }, [reduce, on, duration]);
  return useAnimatedStyle(() => ({ transform: [{ translateY: -amp * t.value }] }));
}

// A soft ring that grows out from a small dot and fades, over and over ("something's new here").
// Put it inside the dot's parent, positioned like the dot.
export function PulseHalo({
  size,
  color,
  style,
}: {
  size: number;
  color: string;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    p.value = withRepeat(
      withDelay(400, withTiming(1, { duration: 1400, easing: Easing.out(Easing.cubic) })),
      -1,
      false,
    );
    return () => cancelAnimation(p);
  }, [reduce]);
  const anim = useAnimatedStyle(() => ({
    opacity: 0.7 * (1 - p.value),
    transform: [{ scale: 1 + 1.6 * p.value }],
  }));
  if (reduce) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: "absolute", width: size, height: size, borderRadius: size / 2, backgroundColor: color },
        style,
        anim,
      ]}
    />
  );
}

// A one-time burst of little sparkles flying out from the middle of their box, then fading.
// For a celebration (the walkthrough's last step).
export function Sparkles({ colors, count = 12, reach = 70 }: { colors: string[]; count?: number; reach?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: count }, (_, i) => (
        <Spark
          key={i}
          angle={(i / count) * Math.PI * 2 + (i % 2 ? 0.2 : -0.1)}
          dist={reach * (i % 3 === 0 ? 1 : i % 3 === 1 ? 0.75 : 0.55)}
          color={colors[i % colors.length]}
          size={i % 3 === 0 ? 7 : 5}
          delay={(i % 4) * 40}
        />
      ))}
    </View>
  );
}

function Spark({ angle, dist, color, size, delay }: { angle: number; dist: number; color: string; size: number; delay: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, []);
  const style = useAnimatedStyle(() => ({
    opacity: p.value < 0.15 ? p.value / 0.15 : 1 - (p.value - 0.15) / 0.85,
    transform: [
      { translateX: Math.cos(angle) * dist * p.value },
      { translateY: Math.sin(angle) * dist * p.value },
      { scale: 1 - 0.4 * p.value },
      { rotate: `${45 + p.value * 90}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: "50%",
          top: "45%",
          width: size,
          height: size,
          marginLeft: -size / 2,
          marginTop: -size / 2,
          borderRadius: 1.5,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

// Wraps anything in a bob (see useFloat).
export function Float({ children, amp, style }: { children: ReactNode; amp?: number; style?: StyleProp<ViewStyle> }) {
  const f = useFloat(amp);
  return <Animated.View style={[style, f]}>{children}</Animated.View>;
}
