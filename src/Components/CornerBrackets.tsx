// Corner brackets on a card.
//   "frame": marigold brackets set inside the card, like the camera's scan frame. For a
//            photo that is "in view" (the plant photo on the plant screen).
//   "edge":  thin bronze-gold arcs that hug the card's own rounded corners, with a soft
//            metallic shine. Subtle; for cards like Home's weather card.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { D } from "./dashTheme";

export default function CornerBrackets({
  variant = "frame",
  inset = 10,
  size = 34,
  radius = 28,
  arm = 26,
}: {
  variant?: "frame" | "edge";
  inset?: number; // frame: distance from the card's edge
  size?: number; // frame: length of each bracket
  radius?: number; // edge: the card's corner radius
  arm?: number; // edge: how far each bracket runs along the edge past the curve
}) {
  if (variant === "edge") return <EdgeArcs radius={radius} arm={arm} />;
  const c = [st.corner, { width: size, height: size }];
  return (
    <View style={[st.box, { top: inset, left: inset, right: inset, bottom: inset }]} pointerEvents="none">
      <View style={[c, { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 14 }]} />
      <View style={[c, { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 14 }]} />
      <View style={[c, { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 14 }]} />
      <View style={[c, { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 14 }]} />
    </View>
  );
}

const STROKE = 2;

// Four arcs drawn right on the card's edge, following its corner radius. The stroke runs
// light → mid → deep → mid → light bronze across the card, which reads as a soft shine.
function EdgeArcs({ radius, arm }: { radius: number; arm: number }) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const i = STROKE / 2; // centre the stroke on the card's 1px edge
  const r = radius - i;
  let d = "";
  if (box) {
    const { w, h } = box;
    d =
      `M${i},${radius + arm} L${i},${radius} A${r},${r} 0 0 1 ${radius},${i} L${radius + arm},${i} ` +
      `M${w - radius - arm},${i} L${w - radius},${i} A${r},${r} 0 0 1 ${w - i},${radius} L${w - i},${radius + arm} ` +
      `M${w - i},${h - radius - arm} L${w - i},${h - radius} A${r},${r} 0 0 1 ${w - radius},${h - i} L${w - radius - arm},${h - i} ` +
      `M${radius + arm},${h - i} L${radius},${h - i} A${r},${r} 0 0 1 ${i},${h - radius} L${i},${h - radius - arm}`;
  }
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setBox((b) => (b && b.w === width && b.h === height ? b : { w: width, h: height }));
      }}
    >
      {box ? (
        <Svg width={box.w} height={box.h}>
          <Defs>
            <LinearGradient id="bronzeShine" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={D.bronzeLight} />
              <Stop offset="0.3" stopColor={D.bronze} />
              <Stop offset="0.55" stopColor={D.bronzeDeep} />
              <Stop offset="0.8" stopColor={D.bronze} />
              <Stop offset="1" stopColor={D.bronzeLight} />
            </LinearGradient>
          </Defs>
          <Path d={d} stroke="url(#bronzeShine)" strokeWidth={STROKE} strokeLinecap="round" fill="none" opacity={0.75} />
        </Svg>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  box: { position: "absolute" },
  corner: { position: "absolute", borderColor: D.primary },
});
