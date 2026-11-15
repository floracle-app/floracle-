// A drop of clear glass that flows behind the chosen item of a row of equal-width items
// (the tab bar, the setup segmented controls). On its way it stretches: the head shoots
// ahead, the tail drains in late, the middle pinches. Then it squashes and settles.
// Place it as the first child of the row (position: relative); it never takes touches.
import { useEffect, useRef } from "react";
import Animated, {
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";
import Svg, {
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";
import { D } from "./dashTheme";

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Springs for the drop's two ends. The head (facing the new item) shoots over and stops
// almost dead. The tail lets go a moment later on a looser spring: it drains in late,
// overshoots, and the drop squashes and wobbles before it settles (about 0.8–0.9 s).
const LEAD = { damping: 20, stiffness: 300, mass: 0.6 } as const;
const TRAIL = { damping: 13, stiffness: 120, mass: 0.9 } as const;
const TAIL_DELAY = 60; // ms

// Outline of the drop, from its left edge l to its right edge r, rebuilt every frame.
// cy is its centre line, h its half-height at rest, itemW one item's width.
// At rest it is a plain capsule one item wide. Stretched, it keeps its volume: the head
// stays round, the tail thins, and the middle pinches into a neck. Squashed shorter
// than an item (as the tail lands), it bulges taller instead.
function dropPath(
  l: number,
  r: number,
  dir: number,
  itemW: number,
  cy: number,
  h: number,
) {
  "worklet";
  const len = Math.max(r - l, 1);
  const k = Math.min(Math.max((len - itemW) / (itemW * 0.9), 0), 1); // 0 rest → 1 fully stretched
  const grow = len < itemW ? Math.min(itemW / len, 1.2) : 1;
  const head = h * (1 - 0.1 * k) * grow;
  const tail = h * (1 - 0.55 * k) * grow;
  const neck = h * (1 - 0.8 * k) * grow;
  const hl = dir > 0 ? tail : head;
  const hr = dir > 0 ? head : tail;
  const rl = Math.min(hl, len / 2);
  const rr = Math.min(hr, len / 2);
  const x0 = l + rl;
  const x1 = r - rr;
  // The neck sits nearer the tail, where the liquid drains first.
  const xm = x0 + (x1 - x0) * (dir > 0 ? 0.4 : 0.6);
  const d1 = (xm - x0) / 2;
  const d2 = (x1 - xm) / 2;
  return (
    `M${x0},${cy - hl}` +
    `C${x0 + d1},${cy - hl} ${xm - d1},${cy - neck} ${xm},${cy - neck}` +
    `C${xm + d2},${cy - neck} ${x1 - d2},${cy - hr} ${x1},${cy - hr}` +
    `A${rr},${hr} 0 0 1 ${x1},${cy + hr}` +
    `C${x1 - d2},${cy + hr} ${xm + d2},${cy + neck} ${xm},${cy + neck}` +
    `C${xm - d1},${cy + neck} ${x0 + d1},${cy + hl} ${x0},${cy + hl}` +
    `A${rl},${hl} 0 0 1 ${x0},${cy - hl}Z`
  );
}

type Props = {
  id: string; // unique per drop on screen, for the gradient ids
  index: number; // the chosen item
  count: number; // how many items
  width: number; // the row's measured width
  rowH: number; // the row's height (= the drop's height at rest)
  pad?: number; // room above and below the row that the drop may bulge into
  gap?: number; // space between items
};

export default function LiquidDrop({
  id,
  index,
  count,
  width,
  rowH,
  pad = 0,
  gap = 0,
}: Props) {
  // Item i spans [i × step, i × step + itemW].
  const itemW = (width - gap * (count - 1)) / count;
  const step = itemW + gap;
  const cy = pad + rowH / 2;
  const h = rowH / 2;
  const reduceMotion = useReducedMotion();

  // The drop's two ends move separately: the head on LEAD, the tail on TRAIL.
  const left = useSharedValue(0);
  const right = useSharedValue(0);
  const dir = useSharedValue(1); // +1 flowing right, -1 flowing left
  const placed = useRef(false);
  const prevIndex = useRef(index);
  useEffect(() => {
    if (!itemW) return;
    const toL = index * step;
    const toR = toL + itemW;
    const goingRight = index > prevIndex.current;
    prevIndex.current = index;
    if (!placed.current || reduceMotion) {
      // First layout, or Reduce Motion: jump into place.
      left.value = toL;
      right.value = toR;
      placed.current = true;
      return;
    }
    dir.value = goingRight ? 1 : -1;
    const head = (to: number) => withSpring(to, LEAD);
    const tail = (to: number) => withDelay(TAIL_DELAY, withSpring(to, TRAIL));
    left.value = goingRight ? tail(toL) : head(toL);
    right.value = goingRight ? head(toR) : tail(toR);
  }, [index, itemW, step, reduceMotion]);

  const drop = useAnimatedProps(
    () => ({ d: dropPath(left.value, right.value, dir.value, itemW, cy, h) }),
    [itemW, cy, h],
  );
  // Same outline again, for the reflection layer (one animatedProps per component).
  const gloss = useAnimatedProps(
    () => ({ d: dropPath(left.value, right.value, dir.value, itemW, cy, h) }),
    [itemW, cy, h],
  );

  if (!itemW) return null;
  return (
    // Drawn as one shape so it can pinch and bulge. Clear glass: the body is nearly
    // see-through (a faint sheen up top, a faint reflection along the bottom), and
    // what you mostly see is the rim catching light, brightest along the top.
    // Both gradients follow the drop's own bounds, so the light moves with it.
    <Svg
      pointerEvents="none"
      style={{ position: "absolute", top: -pad, left: 0 }}
      width={width}
      height={rowH + pad * 2}
    >
      <Defs>
        <LinearGradient id={`${id}Body`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={D.ink} stopOpacity={0.09} />
          <Stop offset="0.4" stopColor={D.ink} stopOpacity={0.01} />
          <Stop offset="0.75" stopColor={D.ink} stopOpacity={0.01} />
          <Stop offset="1" stopColor={D.ink} stopOpacity={0.05} />
        </LinearGradient>
        <LinearGradient id={`${id}Rim`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={D.ink} stopOpacity={0.55} />
          <Stop offset="0.45" stopColor={D.ink} stopOpacity={0.1} />
          <Stop offset="1" stopColor={D.ink} stopOpacity={0.28} />
        </LinearGradient>
        {/* Reflection: a soft glow with no edge of its own, centred near the top and
            a little left (light from the upper left), fading out well before the
            middle. The drop's outline is its only boundary. */}
        <RadialGradient
          id={`${id}Gloss`}
          cx="0.38"
          cy="0.05"
          rx="0.55"
          ry="0.7"
          fx="0.32"
          fy="0"
        >
          <Stop offset="0" stopColor={D.ink} stopOpacity={0.2} />
          <Stop offset="0.45" stopColor={D.ink} stopOpacity={0.07} />
          <Stop offset="1" stopColor={D.ink} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <AnimatedPath
        animatedProps={drop}
        fill={`url(#${id}Body)`}
        stroke={`url(#${id}Rim)`}
        strokeWidth={1.2}
      />
      <AnimatedPath animatedProps={gloss} fill={`url(#${id}Gloss)`} />
    </Svg>
  );
}
