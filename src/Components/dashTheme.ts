// Dashboard colours, fonts and soil-status styles.
// Values are matched to the mockup (dark slate + amber). Tweak freely.

export const D = {
  bg: "#15171A",
  card: "#1B1E22",
  raised: "#25292D",
  hair: "rgba(255,255,255,0.07)", // card border
  line: "rgba(255,255,255,0.07)", // dividers inside cards
  ink: "#F4F1EA",
  sub: "#A3A8AE",
  faint: "#6B7077",
  gold: "#F5A623",
  onGold: "#1A1204",
  green: "#7FB561",
  greenText: "#9CCB80",
  orange: "#E8A24A",
  orangeText: "#F0B766",
  red: "#E5705F",
  redText: "#F08B7C",
  blue: "#7FB2E5",
  track: "rgba(255,255,255,0.10)",
  band: "rgba(127,181,97,0.45)", // ideal range on the moisture bar
} as const;

// Font families loaded in the root layout (IBM Plex Sans).
export const F = {
  r: "IBMPlexSans_400Regular",
  m: "IBMPlexSans_500Medium",
  s: "IBMPlexSans_600SemiBold",
} as const;

export type Status = "dry" | "soon" | "good" | "none";

export const STATUS: Record<Status, { dot: string; text: string }> = {
  dry: { dot: D.red, text: D.redText },
  soon: { dot: D.orange, text: D.orangeText },
  good: { dot: D.green, text: D.greenText },
  none: { dot: D.faint, text: D.sub },
};
