import { LinearGradient } from "expo-linear-gradient";
import {
  Image,
  ImageSourcePropType,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { D, F } from "./dashTheme";

// Same keys as before, now pointing at the soft theme, so anything that
// imports C (FormField, other steps) picks up the new look automatically.
export const C = {
  bg: D.bg,
  ink: D.ink,
  sub: D.sub,
  gold: D.primary, // accent colour: forest green
  field: D.card,
  raised: D.raised,
  border: D.line,
};

type Props = {
  step: number;
  title: string;
  image: ImageSourcePropType;
  imageLabel: string;
  height?: number;
};

export default function StepHero({
  step,
  title,
  image,
  imageLabel,
  height = 320,
}: Props) {
  return (
    <View style={[s.hero, { height }]}>
      <Image
        source={image}
        style={s.fill}
        resizeMode="cover"
        accessible
        accessibilityLabel={imageLabel}
      />
      <LinearGradient
        colors={["#15171AB3", "#15171A00", "#15171A00", "#15171AD9", D.bg]}
        locations={[0, 0.3, 0.52, 0.8, 1]}
        style={s.fill}
      />
      <Image
        source={require("../../assets/images/updated_floracle_logo.png")}
        style={s.mark}
      />
      <View style={s.text}>
        <Text style={s.kicker}>Step {step} of 4</Text>
        <Text style={s.title} accessibilityRole="header">
          {title}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { justifyContent: "space-between", overflow: "hidden", borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  fill: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  mark: { width: 72, height: 72, alignSelf: "center", marginTop: 44 },
  text: { paddingHorizontal: 24, paddingBottom: 12 },
  kicker: { fontFamily: F.s, fontSize: 14, color: D.primary },
  title: { fontFamily: F.x, fontSize: 32, lineHeight: 37, letterSpacing: -0.6, color: D.ink, marginTop: 6 },
});
