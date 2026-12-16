// Sprout's speech bubble: the words, plus optional step dots and Back / Next / Skip buttons.
// Used by the walkthrough; works on its own for a single tip too (pass only text and onNext).
// The tail on its lower edge points at Sprout, who stands to its left (or right, with tail="right").
import { forwardRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { alpha, D, F, R, SHADOW } from "../dashTheme";

const TAIL_W = 14; // how far the tail sticks out to the left
const TAIL_H = 20;
const TAP = 44; // smallest touch target, in points

type Props = {
  text: string;
  step?: { index: number; total: number }; // shows "Step 3 of 11" and the dots
  onNext?: () => void;
  nextLabel?: string;
  onBack?: () => void; // hidden when missing
  onSkip?: () => void; // hidden when missing
  tail?: "left" | "right"; // which side Sprout stands on; default left
};

const SproutBubble = forwardRef<Text, Props>(function SproutBubble(
  { text, step, onNext, nextLabel = "Next", onBack, onSkip, tail = "left" },
  textRef,
) {
  const label = step ? `Step ${step.index + 1} of ${step.total}` : null;
  return (
    <View style={[st.wrap, tail === "right" && st.wrapRight]}>
      <View style={st.bubble}>
        {label || onSkip ? (
          <View style={st.top}>
            {label ? (
              <Text style={st.counter} importantForAccessibility="no" accessibilityElementsHidden>
                {label}
              </Text>
            ) : (
              <View />
            )}
            {onSkip ? (
              <Pressable
                onPress={onSkip}
                accessibilityRole="button"
                accessibilityLabel="Skip the walkthrough"
                style={({ pressed }) => [st.skip, pressed && { opacity: 0.6 }]}
              >
                <Text style={st.skipText}>Skip</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <Text
          ref={textRef}
          style={st.text}
          accessibilityLabel={label ? `${label}. ${text}` : text}
          accessibilityLiveRegion="polite"
        >
          {text}
        </Text>

        {step ? (
          <View style={st.dots} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            {Array.from({ length: step.total }, (_, i) => (
              <View key={i} style={[st.dot, i === step.index && st.dotOn]} />
            ))}
          </View>
        ) : null}

        {onNext ? (
          <View style={st.actions}>
            {onBack ? (
              <Pressable
                onPress={onBack}
                accessibilityRole="button"
                accessibilityLabel="Back"
                style={({ pressed }) => [st.btn, st.backBtn, pressed && { opacity: 0.7 }]}
              >
                <Text style={st.backText}>Back</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={onNext}
              accessibilityRole="button"
              accessibilityLabel={nextLabel}
              style={({ pressed }) => [st.btn, st.nextBtn, pressed && { opacity: 0.85 }]}
            >
              <Text style={st.nextText}>{nextLabel}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Tail: points down and out to the side, towards Sprout's face. */}
      <Svg
        width={TAIL_W + 2}
        height={TAIL_H}
        style={tail === "right" ? st.tailRight : st.tail}
        pointerEvents="none"
      >
        <Path d={`M${TAIL_W + 2} 0 Q4 ${TAIL_H * 0.55} 0 ${TAIL_H} Q8 ${TAIL_H * 0.8} ${TAIL_W + 2} ${TAIL_H * 0.75} Z`} fill={D.card} />
      </Svg>
    </View>
  );
});

export default SproutBubble;

const st = StyleSheet.create({
  wrap: { flex: 1, marginLeft: TAIL_W - 2 },
  wrapRight: { marginLeft: 0, marginRight: TAIL_W - 2 },
  bubble: {
    backgroundColor: D.card,
    borderRadius: R.tile + 4,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    ...SHADOW,
  },
  tail: { position: "absolute", left: -TAIL_W, bottom: 26 },
  tailRight: { position: "absolute", right: -TAIL_W, bottom: 26, transform: [{ scaleX: -1 }] },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginRight: -10, // lets Skip's touch area reach the edge without pushing the text in
  },
  counter: { fontFamily: F.m, fontSize: 12, color: D.sub },
  // Full 44 pt touch area; the negative margin keeps the row from looking tall.
  skip: { minWidth: TAP, minHeight: TAP, marginVertical: -6, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  skipText: { fontFamily: F.d, fontSize: 14, color: D.sub },
  text: { fontFamily: F.dr, fontSize: 16, lineHeight: 22, color: D.ink, marginTop: 2 },
  dots: { flexDirection: "row", gap: 5, marginTop: 12 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: alpha(D.ink, 0.18) },
  dotOn: { width: 16, backgroundColor: D.primary },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 12 },
  btn: { minHeight: TAP, minWidth: 76, borderRadius: R.pill, paddingHorizontal: 18, alignItems: "center", justifyContent: "center" },
  backBtn: { borderWidth: 1, borderColor: D.line },
  backText: { fontFamily: F.d, fontSize: 15, color: D.sub },
  nextBtn: { backgroundColor: D.primary },
  nextText: { fontFamily: F.d, fontSize: 15, color: D.onPrimary },
});
