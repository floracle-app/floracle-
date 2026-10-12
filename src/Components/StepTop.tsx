import { Image, ImageSourcePropType, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import { BackButton } from "./BackButton";

export function StepNav() {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[s.nav, { paddingTop: top + 8 }]}>
      <BackButton dark />
      <Image
        source={require("../../assets/images/updated_floracle_logo.png")}
        style={s.mark}
      />
      <View style={{ width: 44 }} />
    </View>
  );
}

function ContactShadow({
  width,
  height,
  opacity = 0.6,
}: {
  width: number;
  height: number;
  opacity?: number;
}) {
  return (
    <Svg width={width} height={height} pointerEvents="none">
      <Defs>
        {/* wide, faint ambient falloff */}
        <RadialGradient id="ambient" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
          <Stop offset="0" stopColor="#000" stopOpacity={opacity * 0.45} />
          <Stop offset="1" stopColor="#000" stopOpacity={0} />
        </RadialGradient>
        {/* tight, darker contact patch where the pot meets the surface */}
        <RadialGradient id="contact" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
          <Stop offset="0" stopColor="#000" stopOpacity={opacity} />
          <Stop offset="0.6" stopColor="#000" stopOpacity={opacity * 0.3} />
          <Stop offset="1" stopColor="#000" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse
        cx={width / 2}
        cy={height / 2}
        rx={width / 2}
        ry={height / 2}
        fill="url(#ambient)"
      />
      <Ellipse
        cx={width / 2}
        cy={height / 2}
        rx={width * 0.32}
        ry={height * 0.3}
        fill="url(#contact)"
      />
    </Svg>
  );
}

export function StepArt({
  source,
  height,
  shadowWidth,
  label,
}: {
  source: ImageSourcePropType;
  height: number;
  shadowWidth: number;
  label: string;
}) {
  const shadowHeight = Math.round(shadowWidth * 0.11);

  return (
    // Extra room below the image so the shadow isn't clipped on Android
    <View
      style={{
        height: height + shadowHeight / 2,
        alignItems: "center",
        justifyContent: "flex-start",
      }}
    >
      {/* Shadow renders first so the pot sits on top of it.
          Its center lines up with the bottom edge of the image (the pot base). */}
      <View style={{ position: "absolute", bottom: 0 }}>
        <ContactShadow width={shadowWidth} height={shadowHeight} />
      </View>
      <Image
        source={source}
        style={{ height, width: "100%" }}
        resizeMode="contain"
        accessible
        accessibilityLabel={label}
      />
    </View>
  );
}

const s = StyleSheet.create({
  nav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  mark: { width: 28, height: 28, resizeMode: "contain" },
});
