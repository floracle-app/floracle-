// Floracle dark theme: premium near-black with brass gold.
// Rounder type (Fredoka headlines, Nunito body), bigger corners, and a colour per kind of reading.
// Every screen reads colours from here, so a tweak in this file restyles the whole app.

// Premium dark: almost-black surfaces with only small steps between them, a thin gilded
// edge on every card, parchment-ivory text, a muted brass-gold accent, and reading colours
// kept quiet so the gold and the plant photos carry the colour.
export const D = {
  bg: "#050506",
  card: "#0E0F11",
  raised: "#17181B",
  hair: "rgba(201,164,92,0.16)", // gold hairline: the outline of every card
  line: "rgba(239,232,218,0.06)", // dividers inside cards stay neutral
  ink: "#EFE8DA",
  sub: "#8F8A80",
  faint: "#57534C",

  primary: "#C9A45C", // brass gold: buttons, active icons, ideal-range marks
  onPrimary: "#120C02",
  gold: "#C9A45C", // old name, same colour
  onGold: "#120C02",
  mustard: "#C9A45C",
  mustardSoft: "rgba(201,164,92,0.12)",
  onMustard: "#120C02",
  sage: "#5F8A52",
  sageSoft: "rgba(110,156,94,0.12)",

  green: "#6E9C5E",
  greenText: "#8EB57E",
  orange: "#C99252",
  orangeText: "#DCAA70",
  red: "#C4665A",
  redText: "#D98376",
  blue: "#7096BF",
  blueText: "#87A8CC",

  // One colour per kind of reading, so the data is the personality.
  water: "#7096BF",
  sun: "#C9A45C",
  heat: "#D98376",
  air: "#8EB57E",

  track: "rgba(239,232,218,0.07)", // empty bar / unlit ray
  band: "rgba(110,156,94,0.36)", // ideal range on bars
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
  shadowOpacity: 0.6, // deep and soft, so cards lift off the near-black
  shadowRadius: 24,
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
