// What the walkthrough draws over the app: a dim layer with a rounded hole around the spot being
// explained, a gold ring around the hole, and Sprout with a speech bubble standing right next to
// the hole, with a small gold arrow pointing at it.
// The whole layer catches every touch (including the hole), so nothing underneath can be tapped
// while the tour is open. Only the bubble's buttons respond.
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { alpha, D, R } from "../dashTheme";
import SproutBubble from "../sprout/SproutBubble";
import { SproutImage } from "../sprout/SproutImage";
import { cutoutPath, guideSpot, type Rect } from "./tourState";
import type { WalkthroughStep } from "./walkthroughSteps";

const RADIUS = R.tile + 4;
const DIM = alpha(D.shadow, 0.72);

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

  const d = frame ? cutoutPath(win, frame, RADIUS) : `M0 0H${win.width}V${win.height}H0Z`;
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
        <Path d={d} fill={DIM} fillRule="evenodd" />
      </Svg>
      {frame ? (
        <View
          pointerEvents="none"
          style={[st.ring, { left: frame.x, top: frame.y, width: frame.width, height: frame.height }]}
        />
      ) : null}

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
          onNext={onNext}
          onBack={index > 0 ? onBack : undefined}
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
        <Svg
          width={ARROW_W}
          height={ARROW_H}
          pointerEvents="none"
          style={{ position: "absolute", left: spot.arrowX - SIDE_L - ARROW_W / 2, top: arrowTop }}
        >
          <Path d={arrowPath} fill={D.primary} />
        </Svg>
      ) : null}
      <View style={[st.row, spot.sproutRight && st.rowRight]}>
        <SproutImage pose={pose} size={size} animated />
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
  guide: { position: "absolute", left: SIDE_L, right: SIDE_R },
  row: { flexDirection: "row", alignItems: "flex-end" },
  rowRight: { flexDirection: "row-reverse" },
});
