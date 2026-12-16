// What the walkthrough draws over the app: a dim layer with a rounded hole around the spot being
// explained, a gold ring around the hole, and Sprout with a speech bubble standing right next to
// the hole, with a small gold arrow pointing at it.
// The whole layer catches every touch (including the hole), so nothing underneath can be tapped
// while the tour is open. Only the bubble's buttons respond.
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { alpha, D, R } from "../dashTheme";
import { Sparkles } from "../motion";
import SproutBubble from "../sprout/SproutBubble";
import { SproutImage } from "../sprout/SproutImage";
import { cutoutPath, guideSpot, type Rect } from "./tourState";
import type { WalkthroughStep } from "./walkthroughSteps";

const RADIUS = R.tile + 4;
const DIM = alpha(D.shadow, 0.72);
const GLIDE = { damping: 19, stiffness: 150, mass: 0.9 }; // the hole's spring: a small overshoot
const AnimatedPath = Animated.createAnimatedComponent(Path);

// A light tick on the phone for Next / Back, and a happy buzz for the last "Let's grow!".
// Fire-and-forget: a phone without haptics just stays quiet.
const tick = () => void Haptics.selectionAsync().catch(() => {});
const cheer = () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

type Props = {
  step: WalkthroughStep;
  index: number;
  total: number;
  frame: Rect | null | undefined; // undefined: still finding the spot; null: nothing to point at
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
};

export default function TourOverlay({ step, index, total, frame, onNext, onBack, onSkip }: Props) {
  const win = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  // The dim layer fades in once when the tour opens.
  const shade = useSharedValue(0);
  useEffect(() => {
    shade.value = withTiming(1, { duration: reduceMotion ? 150 : 220 });
  }, []);
  const shadeStyle = useAnimatedStyle(() => ({ opacity: shade.value }));

  // The hole (and its ring) live in shared values so they can move smoothly. It starts as the
  // whole screen, so on opening the dim closes in around the first spot.
  // While the next spot is being found (the app may be scrolling or switching tabs), the hole
  // shrinks shut on its own centre; when the spot is found it springs open there. With nothing
  // to point at, it stays shut.
  const hx = useSharedValue(0);
  const hy = useSharedValue(0);
  const hw = useSharedValue(win.width);
  const hh = useSharedValue(win.height);
  const ring = useSharedValue(0);
  useEffect(() => {
    if (frame) {
      const go = (v: typeof hx, to: number) => {
        v.value = reduceMotion ? to : withSpring(to, GLIDE);
      };
      go(hx, frame.x);
      go(hy, frame.y);
      go(hw, frame.width);
      go(hh, frame.height);
      ring.value = withTiming(1, { duration: reduceMotion ? 0 : 280 });
    } else {
      const shut = { duration: reduceMotion ? 0 : 220, easing: Easing.in(Easing.cubic) };
      hx.value = withTiming(hx.value + hw.value / 2, shut);
      hy.value = withTiming(hy.value + hh.value / 2, shut);
      hw.value = withTiming(0, shut);
      hh.value = withTiming(0, shut);
      ring.value = withTiming(0, { duration: reduceMotion ? 0 : 140 });
    }
  }, [frame?.x, frame?.y, frame?.width, frame?.height, frame === null]);

  const W = win.width;
  const H = win.height;
  const holeProps = useAnimatedProps(() => ({
    d: cutoutPath(
      { width: W, height: H },
      { x: hx.value, y: hy.value, width: Math.max(0, hw.value), height: Math.max(0, hh.value) },
      RADIUS,
    ),
  }));
  const ringStyle = useAnimatedStyle(() => ({
    left: hx.value,
    top: hy.value,
    width: Math.max(0, hw.value),
    height: Math.max(0, hh.value),
    opacity: ring.value,
  }));

  // A soft gold glow that breathes out from the ring, so the eye lands on the spot.
  const breath = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    breath.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false);
    return () => cancelAnimation(breath);
  }, [reduceMotion]);
  const glowStyle = useAnimatedStyle(() => {
    const g = 10 * breath.value;
    return {
      left: hx.value - g,
      top: hy.value - g,
      width: Math.max(0, hw.value) + 2 * g,
      height: Math.max(0, hh.value) + 2 * g,
      borderRadius: RADIUS + g,
      opacity: ring.value * 0.55 * (1 - breath.value),
    };
  });

  // A step whose spot is missing (no plants yet, say) uses its fallback words.
  const text = frame === null && step.target ? (step.fallbackText ?? step.text) : step.text;
  const isLast = index === total - 1;

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, shadeStyle]}
      onStartShouldSetResponder={() => true}
      accessibilityViewIsModal
    >
      <Svg width={win.width} height={win.height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <AnimatedPath animatedProps={holeProps} fill={DIM} fillRule="evenodd" />
      </Svg>
      {reduceMotion ? null : <Animated.View pointerEvents="none" style={[st.glow, glowStyle]} />}
      <Animated.View pointerEvents="none" style={[st.ring, ringStyle]} />

      {/* Waits until the spot is found, so Sprout never lands on top of it. A new key per step
          makes Sprout slide in again. */}
      {frame !== undefined ? (
        <SproutGuide
          key={step.id}
          frame={frame}
          pose={step.pose}
          text={text}
          step={{ index, total }}
          nextLabel={isLast ? "Let's grow!" : "Next"}
          celebrate={isLast}
          onNext={() => {
            (isLast ? cheer : tick)();
            onNext();
          }}
          onBack={
            index > 0
              ? () => {
                  tick();
                  onBack();
                }
              : undefined
          }
          onSkip={onSkip}
          reduceMotion={reduceMotion}
        />
      ) : null}
    </Animated.View>
  );
}

const ARROW_W = 18;
const ARROW_H = 10;
const SIDE_L = 10; // the guide's left and right margins
const SIDE_R = 12;

function SproutGuide({
  frame,
  pose,
  text,
  step,
  nextLabel,
  celebrate,
  onNext,
  onBack,
  onSkip,
  reduceMotion,
}: {
  frame: Rect | null;
  pose: WalkthroughStep["pose"];
  text: string;
  step: { index: number; total: number };
  nextLabel: string;
  celebrate: boolean;
  onNext: () => void;
  onBack?: () => void;
  onSkip: () => void;
  reduceMotion: boolean;
}) {
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const small = win.width < 360 || win.height < 680;
  const size = small ? 80 : 96; // under the 110 pt sharpness limit of the sticker poses
  const textRef = useRef<Text>(null);

  // The guide's height decides whether it fits under or over the spot, so it is drawn once
  // invisibly, measured, then placed.
  const [h, setH] = useState(0);
  const spot = guideSpot(
    frame,
    h,
    win,
    { top: insets.top + 8, bottom: win.height - insets.bottom - 8 },
    { left: SIDE_L, right: win.width - SIDE_R },
  );

  // Once placed, Sprout slides a short way towards the spot (from below when standing under
  // it, from above when standing over it). With Reduce Motion on, it just fades in.
  const enter = useSharedValue(0);
  const from = spot.side === "above" ? -28 : 28;
  useEffect(() => {
    if (!h) return;
    enter.value = reduceMotion
      ? withTiming(1, { duration: 150 })
      : withSpring(1, { damping: 16, stiffness: 150, mass: 0.9 });
  }, [h > 0]);
  useEffect(() => {
    // Screen readers: move focus to the bubble, which reads "Step 3 of 11. <words>".
    const t = setTimeout(() => {
      if (textRef.current) AccessibilityInfo.sendAccessibilityEvent(textRef.current, "focus");
    }, 350);
    return () => clearTimeout(t);
  }, []);
  const enterStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion ? enter.value : Math.min(1, enter.value * 1.5),
    transform: [{ translateY: reduceMotion ? 0 : (1 - enter.value) * from }],
  }));

  // Sprout pops up from its pot a beat after the bubble arrives.
  const pop = useSharedValue(reduceMotion ? 1 : 0.6);
  useEffect(() => {
    if (!h || reduceMotion) return;
    pop.value = withSpring(1, { damping: 9, stiffness: 220, mass: 0.7 });
  }, [h > 0]);
  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value }],
  }));

  // The arrow nudges towards the spot, over and over, like a finger tapping on it.
  const nudge = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    nudge.value = withRepeat(withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(nudge);
  }, [reduceMotion]);
  const toward = spot.side === "above" ? 1 : -1; // down when the spot is below the arrow
  const nudgeStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: toward * 4 * nudge.value }],
  }));

  // The arrow only shows when there's a real gap between the guide and the spot (on a very
  // short screen the guide can be pushed against it).
  const gapOk =
    frame &&
    h > 0 &&
    (spot.side === "below"
      ? spot.top - (frame.y + frame.height) >= ARROW_H + 2
      : frame.y - (spot.top + h) >= ARROW_H + 2);
  const arrowTop = spot.side === "below" ? spot.arrowY - spot.top : spot.arrowY - spot.top - ARROW_H;
  const arrowPath =
    spot.side === "below"
      ? `M0 ${ARROW_H}L${ARROW_W / 2} 0L${ARROW_W} ${ARROW_H}Z` // points up at the spot
      : `M0 0L${ARROW_W / 2} ${ARROW_H}L${ARROW_W} 0Z`; // points down at it

  return (
    <Animated.View
      style={[st.guide, { top: spot.top }, enterStyle]}
      pointerEvents="box-none"
      onLayout={(e) => {
        const next = Math.round(e.nativeEvent.layout.height);
        if (Math.abs(next - h) > 1) setH(next);
      }}
    >
      {gapOk && spot.side !== "center" ? (
        <Animated.View
          pointerEvents="none"
          style={[{ position: "absolute", left: spot.arrowX - SIDE_L - ARROW_W / 2, top: arrowTop }, nudgeStyle]}
        >
          <Svg width={ARROW_W} height={ARROW_H}>
            <Path d={arrowPath} fill={D.primary} />
          </Svg>
        </Animated.View>
      ) : null}
      <View style={[st.row, spot.sproutRight && st.rowRight]}>
        {/* Grows from the bottom (its pot), bobs while talking, and on the last step a burst of
            sparkles flies out around it. */}
        <Animated.View style={[{ transformOrigin: "bottom" }, popStyle]}>
          <SproutImage pose={pose} size={size} float />
          {celebrate && h > 0 ? <Sparkles colors={[D.primary, D.green, D.ink]} reach={size * 0.85} /> : null}
        </Animated.View>
        {/* Lifted so the tail points at Sprout's face, not the pot. */}
        <View style={{ flex: 1, marginBottom: Math.round(size * 0.3) }}>
          <SproutBubble
            ref={textRef}
            text={text}
            step={step}
            nextLabel={nextLabel}
            onNext={onNext}
            onBack={onBack}
            onSkip={onSkip}
            tail={spot.sproutRight ? "right" : "left"}
          />
        </View>
      </View>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  ring: {
    position: "absolute",
    borderRadius: RADIUS,
    borderWidth: 2,
    borderColor: D.primary,
  },
  glow: {
    position: "absolute",
    borderWidth: 3,
    borderColor: D.primary,
  },
  guide: { position: "absolute", left: SIDE_L, right: SIDE_R },
  row: { flexDirection: "row", alignItems: "flex-end" },
  rowRight: { flexDirection: "row-reverse" },
});
