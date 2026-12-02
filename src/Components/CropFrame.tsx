// The square camera frame shared by plant identification and the health check: the dark veil
// around it, the amber corner brackets, the caption under it, the scan line inside it, and the
// crop that sends only what is inside it.
import { LinearGradient } from "expo-linear-gradient";
import * as ImageManipulator from "expo-image-manipulator";
import { type ReactNode, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { alpha, D, F } from "./dashTheme";

export type Size = { w: number; h: number };
export type Frame = { x: number; y: number; size: number };

export const VEIL = alpha(D.shadow, 0.55); // darkens everything outside the frame
export const WHITE = D.ink; // the frame, icons and text drawn over the camera

// The square that is photographed and sent. The camera, preview and scanning steps all draw
// it from this one function, so it never moves between them.
export function frameFor({ w, h }: Size): Frame {
  const size = Math.round(Math.min(w * 0.8, h * 0.5));
  return { x: Math.round((w - size) / 2), y: Math.round(h * 0.42 - size / 2), size };
}

// Cuts the frame's square out of a photo shown full screen with "cover" (as the camera
// preview and the preview Image both are), so only what the user framed is sent.
export async function cropToFrame(
  uri: string,
  view: Size,
  frame: Frame,
  { maxSize = 1024, quality = 0.8 }: { maxSize?: number; quality?: number } = {},
): Promise<string> {
  // A first pass applies the photo's rotation, so width and height match the screen.
  const base = await ImageManipulator.manipulateAsync(uri, [], {
    compress: 1,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  const scale = Math.max(view.w / base.width, view.h / base.height);
  const offX = (view.w - base.width * scale) / 2;
  const offY = (view.h - base.height * scale) / 2;
  const side = Math.floor(Math.min(frame.size / scale, base.width, base.height));
  const clampTo = (v: number, max: number) => Math.round(Math.min(Math.max(0, v), max));
  const crop = {
    originX: clampTo((frame.x - offX) / scale, base.width - side),
    originY: clampTo((frame.y - offY) / scale, base.height - side),
    width: side,
    height: side,
  };
  const actions: ImageManipulator.Action[] = [{ crop }];
  if (side > maxSize) actions.push({ resize: { width: maxSize, height: maxSize } });
  const out = await ImageManipulator.manipulateAsync(base.uri, actions, {
    compress: quality,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  // TODO: remove after debugging "No plant found". Numbers only, never the photo.
  if (__DEV__) {
    console.log(
      `[crop debug] photo ${base.width}x${base.height} (upright), screen ${Math.round(view.w)}x${Math.round(view.h)}, ` +
        `square on screen x${frame.x} y${frame.y} size ${frame.size}, scale ${scale.toFixed(4)}, ` +
        `cut x${crop.originX} y${crop.originY} side ${side}, out ${out.width}x${out.height}`,
    );
  }
  return out.uri;
}

// Darkens everything outside the square. Children are drawn inside it, clipped to it.
export function FrameMask({
  frame,
  veil = VEIL,
  glow = false,
  children,
}: {
  frame: Frame;
  veil?: string;
  glow?: boolean; // a soft amber light around the square while it is being read
  children?: ReactNode;
}) {
  const { x, y, size } = frame;
  const v = { backgroundColor: veil };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[st.veil, v, { top: 0, left: 0, right: 0, height: y }]} />
      <View style={[st.veil, v, { top: y + size, left: 0, right: 0, bottom: 0 }]} />
      <View style={[st.veil, v, { top: y, left: 0, width: x, height: size }]} />
      <View style={[st.veil, v, { top: y, left: x + size, right: 0, height: size }]} />
      {glow && (
        <View
          style={{
            position: "absolute",
            left: x,
            top: y,
            width: size,
            height: size,
            borderRadius: 4,
            boxShadow: `0 0 36px 6px ${alpha(D.primary, 0.32)}`,
          }}
        />
      )}
      {/* Inside the square: anything drawn here (the scan line) is clipped to it */}
      <View style={{ position: "absolute", left: x, top: y, width: size, height: size, overflow: "hidden" }}>
        {children}
      </View>
      <View style={{ position: "absolute", left: x, top: y, width: size, height: size }}>
        <View style={[st.corner, { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 }]} />
        <View style={[st.corner, { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 }]} />
        <View style={[st.corner, { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 }]} />
        <View style={[st.corner, { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 }]} />
      </View>
    </View>
  );
}

// Text just under the square.
export function FrameCaption({ frame, children }: { frame: Frame; children: ReactNode }) {
  return (
    <View style={[st.caption, { top: frame.y + frame.size + 16 }]} pointerEvents="none">
      {children}
    </View>
  );
}

// One quiet sweep, top to bottom, inside whatever box it is placed in.
const TRAIL = 72;

export function ScanLine({ size }: { size: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(
      withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) }),
      -1,
      false,
    );
    return () => cancelAnimation(t);
  }, [t]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -TRAIL + t.value * (size + TRAIL) }],
  }));
  return (
    <Animated.View style={[{ position: "absolute", left: 0, right: 0, height: TRAIL }, style]}>
      <LinearGradient
        colors={[alpha(D.primary, 0), alpha(D.primary, 0.2)]}
        style={StyleSheet.absoluteFill}
      />
      <View style={st.scanLine} />
    </Animated.View>
  );
}

export const frameText = StyleSheet.create({
  caption: {
    fontFamily: F.r,
    fontSize: 14,
    lineHeight: 20,
    color: alpha(D.ink, 0.72),
    textAlign: "center",
  },
});

const st = StyleSheet.create({
  veil: { position: "absolute", backgroundColor: VEIL },
  corner: {
    position: "absolute",
    width: 28,
    height: 28,
    borderColor: D.primary,
    borderRadius: 4,
  },
  caption: {
    position: "absolute",
    left: 24,
    right: 24,
    alignItems: "center",
    gap: 4,
  },
  scanLine: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: D.primary,
  },
});
