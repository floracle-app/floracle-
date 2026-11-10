// Sprout in its pot with a speech bubble coming out of its mouth. Used on the onboarding
// question screens and the "All set" screen. Whenever `cue` changes (a new question),
// Sprout does a small hop and the bubble pops in again.
// Faces are pre-rendered from the eye and mouth layers by scripts/render_sprout.py.
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import faces from "../../../assets/sprout/sprout_faces.json";
import Svg, { Path } from "react-native-svg";
import { D, F, R, SHADOW } from "../dashTheme";

export type SproutFace =
  "curious" | "wondering" | "dreamy" | "happy" | "delighted";

const FACES: Record<SproutFace, number> = {
  curious: require("../../../assets/sprout/sprout_face_curious.png"),
  wondering: require("../../../assets/sprout/sprout_face_wondering.png"),
  dreamy: require("../../../assets/sprout/sprout_face_dreamy.png"),
  happy: require("../../../assets/sprout/sprout_face_happy.png"),
  delighted: require("../../../assets/sprout/sprout_face_delighted.png"),
};

const [FACE_W, FACE_H] = faces.size;
const MOUTH_Y = faces.mouth[1]; // fraction of the image height
const TAIL_H = 24; // how wide the tail is where it meets the bubble
const TAIL_LEN = 16; // how far the tail sticks out from the bubble
const TAIL_DROP = 12; // how far the tip points down, towards the mouth
const TAIL_BOTTOM = 16; // the tail leaves the bubble's left edge this far above its bottom
const SHIFT = 12; // bubble moved right of Sprout, px
const LIFT = 28; // where the tail leaves the bubble, this far above the mouth, px

type Props = {
  face: SproutFace;
  text: string;
  cue: number | string; // change it to make Sprout hop and the bubble pop again
  height?: number; // Sprout and pot, in px
};

export default function SproutSays({ face, text, cue, height = 150 }: Props) {
  const reduceMotion = useReducedMotion();
  const width = (height * FACE_W) / FACE_H;
  const mouthY = height * MOUTH_Y;
  // The bubble sits up and to the right of Sprout's mouth (overlapping Sprout would hide
  // a lens of its glasses). A short tail on its lower-left edge points down at the mouth,
  // so the words come from Sprout without anything touching its face.
  const [bubbleH, setBubbleH] = useState(84); // measured once the text is laid out
  const attach = bubbleH - TAIL_BOTTOM - TAIL_H; // tail's top edge on the bubble
  const marginTop = Math.max(mouthY - LIFT - attach - TAIL_H / 2, 0);
  // A short, wide wedge: it points down towards the mouth but stops well short of
  // Sprout's face. (Drops less when the bubble can't rise above the mouth.)
  const toMouth = mouthY - marginTop - attach - TAIL_H / 2;
  const drop = Math.min(Math.max(toMouth, 0), TAIL_DROP);
  const tipY = TAIL_H / 2 + drop; // from the tail's top edge
  const reach = TAIL_LEN;
  const tailPath =
    `M${reach} 0` +
    ` Q${reach * 0.4} ${TAIL_H * 0.3 + drop * 0.5} 0 ${tipY}` +
    ` Q${reach * 0.5} ${TAIL_H * 0.8 + drop * 0.4} ${reach} ${TAIL_H} Z`;

  const hop = useSharedValue(0);
  const pop = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    hop.value = withSequence(
      withTiming(1, { duration: 110 }),
      withSpring(0, { damping: 7, stiffness: 220 }),
    );
    pop.value = 0;
    pop.value = withSpring(1, { damping: 12, stiffness: 200 });
  }, [cue]);

  // A little jump: up, a touch taller and thinner, then settle.
  const sproutStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -10 * hop.value },
      { scaleY: 1 + 0.06 * hop.value },
      { scaleX: 1 - 0.04 * hop.value },
    ],
  }));
  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: Math.min(pop.value, 1),
    transform: [{ scale: 0.7 + 0.3 * pop.value }],
  }));

  return (
    <View style={st.row}>
      <Animated.View
        style={[{ width, height, transformOrigin: "bottom" }, sproutStyle]}
      >
        <Image
          source={FACES[face]}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          transition={120}
          accessible
          accessibilityLabel="Sprout, the Floracle mascot"
        />
      </Animated.View>

      {/* Up and to the right of Sprout; the tail points down at the mouth. */}
      <Animated.View
        style={[
          st.bubble,
          {
            marginLeft: SHIFT,
            marginTop,
            transformOrigin: [-reach, attach + tipY, 0],
          },
          bubbleStyle,
        ]}
        onLayout={(e) => setBubbleH(Math.round(e.nativeEvent.layout.height))}
      >
        <Svg
          width={reach}
          height={Math.max(TAIL_H, tipY + 2)}
          style={[st.tail, { left: -reach + 2, top: attach }]}
          pointerEvents="none"
        >
          <Path d={tailPath} fill={D.card} />
        </Svg>
        <Text
          style={st.text}
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
        >
          {text}
        </Text>
      </Animated.View>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start" },
  bubble: {
    flex: 1,
    backgroundColor: D.card,
    borderRadius: R.card,
    paddingHorizontal: 18,
    paddingVertical: 16,
    ...SHADOW,
  },
  tail: { position: "absolute" },
  text: { fontFamily: F.d, fontSize: 20, lineHeight: 26, color: D.ink },
});
