import { useColorScheme } from "react-native";

export function usePalette() {
  const dark = useColorScheme() === "dark";
  return dark
    ? {
        dark,
        bg: "#15171A",
        ink: "#EEEDE8",
        mute: "#9EA3A0",
        placeholder: "#8A8F8C",
        field: "#1E2124",
        fieldFocus: "#25292D",
        line: "#2B2F33",
        focusLine: "#FFB224",
        segTrack: "#1E2124",
        segSel: "#33383D",
        kicker: "#FFB224",
        accent: "#FFB224",
        accentPressed: "#E89C10",
        onAccent: "#15171A",
        chipSelBg: "rgba(255,178,36,0.10)",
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
