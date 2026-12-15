import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Alert, Image, ImageSourcePropType, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import { clearPendingZone } from "../store/garden";
import { D, SHADOW } from "./dashTheme";

// Leaves the setup wizard for the dashboard. Nothing is saved until the last step, so
// leaving drops what was entered; ask first when `confirm` is true.
export function leaveWizard(confirm = true) {
  const leave = () => {
    clearPendingZone();
    router.replace("/dashboard");
  };
  if (!confirm) return leave();
  Alert.alert("Leave setup?", "Anything you entered so far will not be saved.", [
    { text: "Keep going", style: "cancel" },
    { text: "Leave", style: "destructive", onPress: leave },
  ]);
}

// Round close button for the wizard screens.
export function CloseButton({ confirm = true }: { confirm?: boolean }) {
  return (
    <Pressable
      onPress={() => leaveWizard(confirm)}
      accessibilityRole="button"
      accessibilityLabel="Close setup"
      hitSlop={8}
      style={({ pressed }) => [s.back, pressed && { backgroundColor: D.raised }]}
    >
      <Ionicons name="close" size={22} color={D.ink} />
    </Pressable>
  );
}

export function StepNav() {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[s.nav, { paddingTop: top + 8 }]}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/dashboard"))}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        hitSlop={8}
        style={({ pressed }) => [s.back, pressed && { backgroundColor: D.raised }]}
      >
        <Ionicons name="chevron-back" size={22} color={D.ink} />
      </Pressable>
      <Image
        source={require("../../assets/images/updated_floracle_logo.png")}
        style={s.mark}
      />
      <CloseButton />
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
        <RadialGradient id="ambient" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
          <Stop offset="0" stopColor={D.shadow} stopOpacity={opacity * 0.45} />
          <Stop offset="1" stopColor={D.shadow} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="contact" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
          <Stop offset="0" stopColor={D.shadow} stopOpacity={opacity} />
          <Stop offset="0.6" stopColor={D.shadow} stopOpacity={opacity * 0.3} />
          <Stop offset="1" stopColor={D.shadow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={width / 2} cy={height / 2} rx={width / 2} ry={height / 2} fill="url(#ambient)" />
      <Ellipse cx={width / 2} cy={height / 2} rx={width * 0.32} ry={height * 0.3} fill="url(#contact)" />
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
    <View style={{ height: height + shadowHeight / 2, alignItems: "center", justifyContent: "flex-start" }}>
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
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.card,
    ...SHADOW,
    shadowOpacity: 0.08,
    elevation: 2,
  },
  mark: { width: 120, height: 56, resizeMode: "contain" },
});
