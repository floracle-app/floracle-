// Floracle dark theme, refreshed: same slate-and-amber identity, but softer.
// Rounder type (Fredoka headlines, Nunito body), bigger corners, and a colour per kind of reading.
// Every screen reads colours from here, so a tweak in this file restyles the whole app.

export const D = {
  bg: "#15171A",
  card: "#1B1E22",
  raised: "#25292D",
  hair: "rgba(255,255,255,0.07)", // card hairline
  line: "rgba(255,255,255,0.07)", // dividers inside cards
  ink: "#F4F1EA",
  sub: "#A3A8AE",
  faint: "#6B7077",

  primary: "#F5A623", // amber: buttons, active icons, ideal-range marks
  onPrimary: "#1A1204",
  gold: "#F5A623", // old name, same colour
  onGold: "#1A1204",
  mustard: "#F5A623",
  mustardSoft: "rgba(245,166,35,0.14)",
  onMustard: "#1A1204",
  sage: "#6F9A5B",
  sageSoft: "rgba(127,181,97,0.14)",

  green: "#7FB561",
  greenText: "#9CCB80",
  orange: "#E8A24A",
  orangeText: "#F0B766",
  red: "#E5705F",
  redText: "#F08B7C",
  blue: "#7FB2E5",
  blueText: "#7FB2E5",

  // One colour per kind of reading, so the data is the personality.
  water: "#7FB2E5",
  sun: "#F5A623",
  heat: "#F08B7C",
  air: "#9CCB80",

  track: "rgba(255,255,255,0.10)", // empty bar / unlit ray
  band: "rgba(127,181,97,0.45)", // ideal range on bars
  shadow: "#000000",
} as const;

// A "#RRGGBB" token at a given opacity, e.g. alpha(D.ink, 0.2). For translucent layers like glass.
export const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

// Two "#RRGGBB" tokens blended: t = 0 gives a, t = 1 gives b. Returns "#RRGGBB", so it
// can go through alpha(). E.g. mix(D.blue, D.sub, 0.5) for a greyer blue.
export const mix = (a: string, b: string, t: number) => {
  const x = parseInt(a.slice(1, 7), 16);
  const y = parseInt(b.slice(1, 7), 16);
  const ch = (sh: number) =>
    Math.round(((x >> sh) & 255) * (1 - t) + ((y >> sh) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
};

// Corner radii: big and friendly.
export const R = { card: 24, tile: 16, pill: 999 } as const;

// The one surface for Home's pills and cards (tip pill, zone cards, list cards):
// same fill, hairline and corners everywhere.
export const SURFACE = {
  backgroundColor: D.card,
  borderWidth: 1,
  borderColor: D.hair,
  borderRadius: R.tile,
} as const;

// Cards: a hairline plus a deep soft shadow.
export const SHADOW = {
  borderWidth: 1,
  borderColor: D.hair,
  shadowColor: D.shadow,
  shadowOpacity: 0.35,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 4,
} as const;

// Fredoka: round, soft headlines. Nunito: body text and numbers.
// All loaded in the root layout (see the install notes).
export const F = {
  r: "Nunito_400Regular",
  m: "Nunito_600SemiBold",
  s: "Nunito_700Bold",
  dr: "Fredoka_400Regular", // Fredoka body text (Home weather header)
  dm: "Fredoka_500Medium", // Fredoka numbers and emphasis
  d: "Fredoka_600SemiBold", // headings, buttons
  x: "Fredoka_700Bold", // big titles
  n: "Nunito_900Black", // big numbers (digits stay the same width)
} as const;

export type Status = "dry" | "soon" | "good" | "none";

export const STATUS: Record<Status, { dot: string; text: string }> = {
  dry: { dot: D.red, text: D.redText },
  soon: { dot: D.orange, text: D.orangeText },
  good: { dot: D.green, text: D.greenText },
  none: { dot: D.faint, text: D.sub },
};
