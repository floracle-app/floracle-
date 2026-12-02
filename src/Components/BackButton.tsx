import { useRouter } from "expo-router";
import { Pressable } from "react-native";
import Svg, { Path } from "react-native-svg";
import { alpha, D } from "./dashTheme";

export default function BackButton({ dark = true }) {
  const ink = dark ? D.ink : "#1e2633";
  const pressedBg = dark ? alpha(D.ink, 0.1) : "#dde2e7";
  const router = useRouter();

  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
      accessibilityRole="button"
      accessibilityLabel="Back"
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        marginLeft: -10,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? pressedBg : "transparent",
      })}
    >
      {
        <Svg width={30} height={30} viewBox="0 0 24 24" fill="none">
          <Path
            d="M15 5l-7 7 7 7"
            stroke={ink}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      }
    </Pressable>
  );
}
