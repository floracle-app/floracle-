import { useFocusEffect } from 'expo-router';
import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import VideoBackground from './VideoBackground';

// Flip to true once assets/videos/wallpaper_loop.mp4 is your real video file.
export const USE_VIDEO_BACKGROUND = false;
import { Dimensions, Image, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import {
  Circle, ClipPath, Defs, Ellipse, G, Line,
  Path, RadialGradient, Stop, Svg,
} from 'react-native-svg';

import rawBeams from '../../assets/beam-paths.json';

function useIsFocused(): boolean {
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return focused;
}

// ── Layout constants ──────────────────────────────────────────────────────────

const IMG_W  = 1290;
const IMG_H  = 2796;
const DASH   = 220;   // standard streak length, in image-px
const DASH_L = 380;   // slow-glow mode — wider, dimmer sweep

const SW            = Dimensions.get('window').width;
const SH            = Dimensions.get('window').height;
const IMG_DISPLAY_H = SW * (IMG_H / IMG_W);

// ── Static data ───────────────────────────────────────────────────────────────

type BeamEntry = { d: string; len: number };

const BEAMS: BeamEntry[] = [...(rawBeams as BeamEntry[])]
  .sort((a, b) => b.len - a.len)
  .slice(0, 6);

const GLOBES: [number, number, number][] = [
  [1006, 1789, 500],
  [129,  699,  300],
  [774,  1062, 130],
];

// ── Animated component wrappers ───────────────────────────────────────────────

const AnimatedPath   = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedG      = Animated.createAnimatedComponent(G);

// ── Globe art ─────────────────────────────────────────────────────────────────
// A precision botanical illustration drawn over the background globe sketch.
// Grid lines (blue) give a technical globe feel; stem+leaves (green) represent
// the Floracle brand. clipPath keeps everything inside the circle.

const GRID_BLUE   = '#6B8EFF';
const FLORA_GREEN = '#6F9A5B';

function buildLeaf(
  cx: number, fy: number, jy: number,
  sign: number, sp: number, gr: number,
): string {
  const tipX = cx + sign * sp;
  const tipY = (fy + jy) / 2 - gr * 0.06;
  const c1x  = cx + sign * sp * 0.72;  const c1y = fy  - gr * 0.06;
  const c2x  = cx + sign * sp * 1.10;  const c2y = tipY + gr * 0.04;
  const c3x  = cx + sign * sp * 0.42;  const c3y = tipY - gr * 0.04;
  return (
    `M ${cx},${fy} ` +
    `C ${c1x},${c1y} ${c2x},${c2y} ${tipX},${tipY} ` +
    `C ${c3x},${c3y} ${cx},${jy} ${cx},${jy}`
  );
}

function GlobeArt({
  cx, cy, r, clipId,
}: { cx: number; cy: number; r: number; clipId: string }) {
  if (r < 200) return null;

  const gr   = r * 0.92;
  const comp = 0.25;   // latitude ellipse ry/rx ratio

  const top  = cy - gr;
  const bot  = cy + gr;
  const mx   = gr * 0.44;   // meridian arc x-radius

  const latTs: readonly number[] = [-0.60, -0.32, 0, 0.32, 0.60];

  const stemBot = cy + gr * 0.32;
  const stemTop = cy - gr * 0.53;
  const sp      = gr * 0.26;   // leaf lateral spread
  const bloomR  = gr * 0.058;

  const leafRows = [
    { fy: stemBot - gr * 0.07, jy: stemBot - gr * 0.25, op: 0.46 },
    { fy: stemBot - gr * 0.28, jy: stemBot - gr * 0.48, op: 0.42 },
    { fy: stemTop + gr * 0.22, jy: stemTop + gr * 0.05, op: 0.36 },
  ];

  return (
    <G>
      {/* Soft veil: slightly mutes the background sketch */}
      <Circle cx={cx} cy={cy} r={gr} fill="rgba(15,18,22,0.28)" />

      {/* Globe ring */}
      <Circle cx={cx} cy={cy} r={gr} fill="none" stroke={GRID_BLUE}
        strokeWidth={r > 250 ? 2.5 : 1.5} opacity={0.45} />

      <G clipPath={`url(#${clipId})`}>
        {/* Latitude bands */}
        {latTs.map((t, i) => {
          const lrx = gr * Math.sqrt(Math.max(0, 1 - t * t));
          return (
            <Ellipse key={i}
              cx={cx} cy={cy + t * gr}
              rx={lrx} ry={lrx * comp}
              fill="none" stroke={GRID_BLUE} strokeWidth={1}
              opacity={0.20 - Math.abs(t) * 0.10}
            />
          );
        })}

        {/* Meridian arcs — center + two offset arcs */}
        <Line x1={cx} y1={top} x2={cx} y2={bot}
          stroke={GRID_BLUE} strokeWidth={1} opacity={0.18} />
        <Path d={`M ${cx},${top} A ${mx},${gr} 0 0 0 ${cx},${bot}`}
          fill="none" stroke={GRID_BLUE} strokeWidth={1} opacity={0.18} />
        <Path d={`M ${cx},${top} A ${mx},${gr} 0 0 1 ${cx},${bot}`}
          fill="none" stroke={GRID_BLUE} strokeWidth={1} opacity={0.18} />

        {/* Botanical — only on the large main globe (r > 400) */}
        {r > 400 && (
          <>
            {/* Stem */}
            <Path d={`M ${cx},${stemBot} L ${cx},${stemTop}`}
              fill="none" stroke={FLORA_GREEN}
              strokeWidth={2.5} strokeLinecap="round" opacity={0.55} />

            {/* Symmetric leaf pairs at three heights */}
            {leafRows.map((row, i) => (
              <G key={i}>
                <Path d={buildLeaf(cx, row.fy, row.jy, -1, sp, gr)}
                  fill="none" stroke={FLORA_GREEN}
                  strokeWidth={2} strokeLinecap="round" opacity={row.op} />
                <Path d={buildLeaf(cx, row.fy, row.jy,  1, sp, gr)}
                  fill="none" stroke={FLORA_GREEN}
                  strokeWidth={2} strokeLinecap="round" opacity={row.op} />
              </G>
            ))}

            {/* Apex bud — pointed oval, like a leaf just before it opens */}
            <Path
              d={
                `M ${cx - bloomR * 0.5},${stemTop} ` +
                `C ${cx - bloomR},${stemTop - bloomR * 1.4} ` +
                `  ${cx - bloomR},${stemTop - bloomR * 2.6} ` +
                `  ${cx},${stemTop - bloomR * 2} ` +
                `C ${cx + bloomR},${stemTop - bloomR * 2.6} ` +
                `  ${cx + bloomR},${stemTop - bloomR * 1.4} ` +
                `  ${cx + bloomR * 0.5},${stemTop} Z`
              }
              fill="rgba(111,154,91,0.20)" stroke={FLORA_GREEN}
              strokeWidth={1.8} strokeLinejoin="round" opacity={0.42} />
          </>
        )}
      </G>
    </G>
  );
}

// ── Beam ─────────────────────────────────────────────────────────────────────
// Four movement personalities, distributed by index % 4:
//
//   0 → standard sweep   single pass, brief rest
//   1 → double-flash     two rapid shots, long rest
//   2 → slow glow        large dash, ease-in-out, lingers
//   3 → interrupted      hesitates ~40% through, then continues
//
// Different speeds, timings, and dash sizes make the field look alive rather
// than identical copies of one loop.

function Beam({ d, len, index, paused }: BeamEntry & { index: number; paused: boolean }) {
  const mode   = (index % 4) as 0 | 1 | 2 | 3;
  const start  = mode === 2 ? DASH_L : DASH;
  const offset = useSharedValue(start);

  const normal = (len / 250 + 0.9) * 1000;
  const fast   = (len / 350 + 0.6) * 1000;
  const slow   = (len / 145 + 1.7) * 1000;
  const stagger = (index * 1400) % 8200;

  useEffect(() => {
    if (paused) { cancelAnimation(offset); return; }
    offset.value = start;

    switch (mode) {
      case 0:
        offset.value = withDelay(stagger, withRepeat(
          withSequence(
            withTiming(-len, { duration: normal, easing: Easing.linear }),
            withDelay(normal * 0.65, withTiming(start, { duration: 0 })),
          ), -1,
        ));
        break;

      case 1:
        // Two quick shots — fast, tiny gap, fast again, then long rest
        offset.value = withDelay(stagger + 1200, withRepeat(
          withSequence(
            withTiming(-len, { duration: fast, easing: Easing.linear }),
            withTiming(start, { duration: 0 }),
            withDelay(140, withTiming(-len, { duration: fast * 0.75, easing: Easing.linear })),
            withDelay(normal * 1.4, withTiming(start, { duration: 0 })),
          ), -1,
        ));
        break;

      case 2:
        // Soft wide glow eases gracefully across, long pause before repeat
        offset.value = withDelay(stagger + 3500, withRepeat(
          withSequence(
            withTiming(-len, { duration: slow, easing: Easing.inOut(Easing.quad) }),
            withDelay(slow * 0.9, withTiming(start, { duration: 0 })),
          ), -1,
        ));
        break;

      case 3:
        // Advances ~40%, pauses briefly, then completes the path
        offset.value = withDelay(stagger + 600, withRepeat(
          withSequence(
            withTiming(-len * 0.40, { duration: normal * 0.40, easing: Easing.linear }),
            withDelay(260, withTiming(-len, { duration: normal * 0.60, easing: Easing.linear })),
            withDelay(normal * 0.80, withTiming(start, { duration: 0 })),
          ), -1,
        ));
        break;
    }
  }, [paused]);

  const dash   = mode === 2 ? DASH_L : DASH;
  const bloomW = mode === 2 ? 16 : 9;
  const coreW  = mode === 2 ? 3  : 2;
  const bloomO = mode === 2 ? 0.16 : 0.10;
  const coreO  = mode === 2 ? 0.38 : 0.58;

  const animProps = useAnimatedProps(() => ({ strokeDashoffset: offset.value }));

  return (
    <>
      {/* Bloom — wide soft indigo glow */}
      <AnimatedPath d={d} fill="none" stroke="#4B6CF5" strokeWidth={bloomW}
        strokeLinecap="round" strokeDasharray={[dash, len + dash]}
        opacity={bloomO} animatedProps={animProps} />
      {/* Core — narrow bright periwinkle streak */}
      <AnimatedPath d={d} fill="none" stroke="#B8CFFF" strokeWidth={coreW}
        strokeLinecap="round" strokeDasharray={[dash, len + dash]}
        opacity={coreO} animatedProps={animProps} />
    </>
  );
}

// ── Globe effects (animated) ──────────────────────────────────────────────────

function GlobeEffects({
  cx, cy, r, index, paused,
}: { cx: number; cy: number; r: number; index: number; paused: boolean }) {
  const glowOp     = useSharedValue(0);
  const glowPeriod = (9 + 2 * index) * 1000;
  const glowDelay  = 3 * index * 1000;

  const circ      = 2 * Math.PI * r;
  const rimDash   = circ * 0.045;
  const rimOffset = useSharedValue(0);
  const rimPeriod = (16 + 4 * index) * 1000;

  const sparkleOp     = useSharedValue(0.65 * 0.25);
  const sparklePeriod = (4 + index) * 1000;

  useEffect(() => {
    if (paused) {
      cancelAnimation(glowOp);
      cancelAnimation(rimOffset);
      cancelAnimation(sparkleOp);
      return;
    }

    glowOp.value = withDelay(
      glowDelay,
      withRepeat(withSequence(
        withTiming(1,   { duration: glowPeriod / 2, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.1, { duration: glowPeriod / 2, easing: Easing.inOut(Easing.ease) }),
      ), -1),
    );

    rimOffset.value = 0;
    rimOffset.value = withRepeat(
      withTiming(-circ, { duration: rimPeriod, easing: Easing.linear }), -1,
    );

    sparkleOp.value = withRepeat(withSequence(
      withTiming(0.65,        { duration: sparklePeriod / 2, easing: Easing.inOut(Easing.ease) }),
      withTiming(0.65 * 0.25, { duration: sparklePeriod / 2, easing: Easing.inOut(Easing.ease) }),
    ), -1);
  }, [paused]);

  const glowProps    = useAnimatedProps(() => ({ opacity: glowOp.value }));
  const rimProps     = useAnimatedProps(() => ({ strokeDashoffset: rimOffset.value }));
  const sparkleProps = useAnimatedProps(() => ({ opacity: sparkleOp.value }));

  const sz = Math.max(9, 0.05 * r);
  const sx = cx + 0.18 * r;
  const sy = cy - 0.16 * r;
  const k  = 0.22;
  const star = [
    `M${sx},${sy - sz}`,
    `L${sx + sz * k},${sy - sz * k}`,
    `L${sx + sz},${sy}`,
    `L${sx + sz * k},${sy + sz * k}`,
    `L${sx},${sy + sz}`,
    `L${sx - sz * k},${sy + sz * k}`,
    `L${sx - sz},${sy}`,
    `L${sx - sz * k},${sy - sz * k}`,
    'Z',
  ].join(' ');

  return (
    <>
      <AnimatedCircle
        cx={cx} cy={cy - 0.1 * r} r={0.8 * r}
        fill={`url(#g${index})`}
        animatedProps={glowProps}
      />
      <AnimatedCircle
        cx={cx} cy={cy} r={r}
        fill="none" stroke="#8BAAFF" strokeWidth={2.5} opacity={0.28}
        strokeDasharray={[rimDash, circ - rimDash]}
        rotation={-120} origin={`${cx},${cy}`}
        animatedProps={rimProps}
      />
      <AnimatedG animatedProps={sparkleProps}>
        <Path d={star} fill="#FFFFFF" />
      </AnimatedG>
    </>
  );
}

// ── Root component ────────────────────────────────────────────────────────────

export default function AnimatedWallpaper({ children }: { children?: ReactNode }) {
  if (USE_VIDEO_BACKGROUND) return <VideoBackground>{children}</VideoBackground>;
  const reduceMotion = useReducedMotion();
  const isFocused    = useIsFocused();
  const paused       = !isFocused;
  const beams        = useMemo(() => BEAMS, []);

  return (
    <View style={s.root}>
      <Image
        source={require('../../assets/images/sketch-theme.jpg')}
        style={s.image}
        resizeMode="stretch"
        accessibilityIgnoresInvertColors
      />

      {!reduceMotion && (
        <View style={s.svgWrap} pointerEvents="none">
          <Svg width={SW} height={IMG_DISPLAY_H} viewBox={`0 0 ${IMG_W} ${IMG_H}`}>
            <Defs>
              {/* Radial gradients for globe breathing glow */}
              {GLOBES.map((_, i) => (
                <RadialGradient key={i} id={`g${i}`} cx="50%" cy="50%" r="50%">
                  <Stop offset="0%"   stopColor="#3B5CE8" stopOpacity={0.22} />
                  <Stop offset="100%" stopColor="#3B5CE8" stopOpacity={0}    />
                </RadialGradient>
              ))}
              {/* ClipPaths restrict globe art to the globe boundary */}
              {GLOBES.map(([gx, gy, gr], i) => (
                <ClipPath key={`cp${i}`} id={`gc${i}`}>
                  <Circle cx={gx} cy={gy} r={gr * 0.92} />
                </ClipPath>
              ))}
            </Defs>

            {/* 1. Globe art (static) — covers background sketch with a precision illustration */}
            {GLOBES.map(([gx, gy, gr], i) => (
              <GlobeArt key={i} cx={gx} cy={gy} r={gr} clipId={`gc${i}`} />
            ))}

            {/* 2. Beam streaks — light sweeping circuit traces */}
            {beams.map((b, i) => (
              <Beam key={i} d={b.d} len={b.len} index={i} paused={paused} />
            ))}

            {/* 3. Animated globe effects (glow, rim glint, sparkle) on top */}
            {GLOBES.map(([gx, gy, gr], i) => (
              <GlobeEffects key={i} cx={gx} cy={gy} r={gr} index={i} paused={paused} />
            ))}
          </Svg>
        </View>
      )}

      {children}
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root:    { flex: 1, backgroundColor: '#15171A' },
  image:   { position: 'absolute', top: 0, left: 0, width: SW, height: IMG_DISPLAY_H },
  svgWrap: { position: 'absolute', top: 0, left: 0, width: SW, height: Math.min(IMG_DISPLAY_H, SH), overflow: 'hidden' },
});
