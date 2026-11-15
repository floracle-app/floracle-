// A pane of glass for floating chrome (tab bar, segmented-control thumb).
// iOS 26+: real Liquid Glass via expo-glass-effect.
// Everywhere else: layered frosted glass, built from tokens:
//   1. a real blur of what's behind (iOS always; Android 12+ only with a BlurTargetView ref)
//   2. a translucent tint
//   3. a hairline border with a brighter top edge
//   4. a faint diagonal sheen
import { BlurView } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode, RefObject } from "react";
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { D, alpha } from "./dashTheme";

// Checked once: the answer can't change while the app runs.
const LIQUID =
  Platform.OS === "ios" && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

type Props = {
  radius?: number;
  // Blur what's behind. Android also needs blurTarget, the ref of a BlurTargetView that wraps
  // the content behind this surface in the same screen; without it Android skips the blur.
  blur?: boolean;
  blurTarget?: RefObject<View | null>;
  tint?: string; // translucent fill; defaults to the card colour, stronger when there's no blur
  interactive?: boolean; // iOS 26: glass reacts to touch
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

export default function GlassSurface({
  radius = 24,
  blur = false,
  blurTarget,
  tint,
  interactive = false,
  style,
  children,
}: Props) {
  if (LIQUID) {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme="dark"
        isInteractive={interactive}
        style={[{ borderRadius: radius }, style]}
      >
        {children}
      </GlassView>
    );
  }

  const blurred = blur && (Platform.OS === "ios" || !!blurTarget);
  return (
    // overflow: hidden does the rounding; BlurView ignores its own borderRadius.
    <View style={[s.pane, { borderRadius: radius }, style]}>
      {blurred ? (
        <BlurView
          blurTarget={blurTarget}
          blurMethod="dimezisBlurViewSdk31Plus" // Android 12+; older phones get a plain translucent view
          intensity={60}
          tint="dark"
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: tint ?? alpha(D.card, blurred ? 0.55 : 0.85) },
        ]}
      />
      <LinearGradient
        colors={[alpha(D.ink, 0.14), alpha(D.ink, 0)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  pane: {
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: alpha(D.ink, 0.16),
    borderTopColor: alpha(D.ink, 0.32), // light catching the top edge
  },
});
