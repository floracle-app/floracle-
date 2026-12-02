// Marigold corner brackets around a card, like the camera's scan frame: the thing inside is
// "in view". Used by the plant photo on the plant screen and the weather card on Home.
import { StyleSheet, View } from "react-native";
import { D } from "./dashTheme";

export default function CornerBrackets({ inset = 10, size = 34 }: { inset?: number; size?: number }) {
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

const st = StyleSheet.create({
  box: { position: "absolute" },
  corner: { position: "absolute", borderColor: D.primary },
});
