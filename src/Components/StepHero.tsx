import { LinearGradient } from "expo-linear-gradient";
import {
    Image,
    ImageSourcePropType,
    StyleSheet,
    Text,
    View,
} from "react-native";

export const C = {
  bg: "#15171A",
  ink: "#EEEDE8",
  sub: "#9EA3A0",
  gold: "#D9A94A",
  field: "#1E2124",
  raised: "#33383D",
  border: "#3A3F44",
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
        colors={["#15171AB3", "#15171A00", "#15171A00", "#15171AD9", C.bg]}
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
  hero: { justifyContent: "space-between", overflow: "hidden" },
  fill: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
  },
  mark: { width: 72, height: 72, alignSelf: "center", marginTop: 44 },
  text: { paddingHorizontal: 24, paddingBottom: 4 },
  kicker: { fontFamily: "IBMPlexSans_500Medium", fontSize: 14, color: C.gold },
  title: {
    fontFamily: "IBMPlexSans_600SemiBold",
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.9,
    color: C.ink,
    marginTop: 8,
  },
});
