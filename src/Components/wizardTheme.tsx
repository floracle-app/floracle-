import { useColorScheme } from "react-native";
import { alpha, D, mix } from "./dashTheme";

export function usePalette() {
  const dark = useColorScheme() === "dark";
  return dark
    ? {
        dark,
        // Dark mode follows the app theme (dashTheme).
        bg: D.bg,
        ink: D.ink,
        mute: D.sub,
        placeholder: D.sub,
        field: D.card,
        fieldFocus: D.raised,
        line: alpha(D.ink, 0.12),
        focusLine: D.primary,
        segTrack: D.card,
        segSel: D.raised,
        kicker: D.primary,
        accent: D.primary,
        accentPressed: mix(D.primary, D.shadow, 0.15),
        onAccent: D.onPrimary,
        chipSelBg: D.mustardSoft,
      }
    : {
        dark,
        bg: "#F2F4F6",
        ink: "#1E2633",
        mute: "#56606C",
        placeholder: "#56606C",
        field: "#FFFFFF",
        fieldFocus: "#FFFFFF",
        line: "#D7DCE1",
        focusLine: "#B87700",
        segTrack: "#E6E9ED",
        segSel: "#FFFFFF",
        kicker: "#8F5B00",
        accent: "#F5A623",
        accentPressed: "#DB9112",
        onAccent: "#1E2633",
        chipSelBg: "rgba(245,166,35,0.12)",
      };
}

export const F = {
  regular: "IBMPlexSans_400Regular",
  medium: "IBMPlexSans_500Medium",
  semibold: "IBMPlexSans_600SemiBold",
};
