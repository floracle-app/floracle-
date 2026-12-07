// The square camera frame shared by plant identification and the health check: the dark veil
// around it, the amber corner brackets, the caption under it, the scan line inside it, and the
// crop that sends only what is inside it.
import { LinearGradient } from "expo-linear-gradient";
import * as ImageManipulator from "expo-image-manipulator";
import { type MutableRefObject, type ReactNode, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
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

// ── The photo under the frame ─────────────────────────────────────────────────

// A photo that is already upright (camera photos are; gallery photos go through
// uprightPhoto first), with its real size in pixels.
export type Photo = { uri: string; w: number; h: number };

// Where the photo sits on screen: its scale (screen points per photo pixel) and its centre.
export type PhotoLayout = { scale: number; cx: number; cy: number };

// Gallery photos can carry a rotation tag; this writes an upright copy and reads its size,
// so what is shown and what is cut are the same pixels.
export async function uprightPhoto(uri: string): Promise<Photo> {
  const out = await ImageManipulator.manipulateAsync(uri, [], {
    compress: 1,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return { uri: out.uri, w: out.width, h: out.height };
}

// Cuts exactly what is inside the frame, given where the photo sits on screen.
export async function cropPhoto(
  photo: Photo,
  layout: PhotoLayout,
  frame: Frame,
  { maxSize = 1024, quality = 0.8 }: { maxSize?: number; quality?: number } = {},
): Promise<string> {
  const left = layout.cx - (photo.w * layout.scale) / 2; // photo's left edge on screen
  const top = layout.cy - (photo.h * layout.scale) / 2;
  const side = Math.floor(Math.min(frame.size / layout.scale, photo.w, photo.h));
  const clampTo = (v: number, max: number) => Math.round(Math.min(Math.max(0, v), max));
  const crop = {
    originX: clampTo((frame.x - left) / layout.scale, photo.w - side),
    originY: clampTo((frame.y - top) / layout.scale, photo.h - side),
    width: side,
    height: side,
  };
  const actions: ImageManipulator.Action[] = [{ crop }];
  if (side > maxSize) actions.push({ resize: { width: maxSize, height: maxSize } });
  const out = await ImageManipulator.manipulateAsync(photo.uri, actions, {
    compress: quality,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  // TODO: remove after debugging "No plant found". Numbers only, never the photo.
  if (__DEV__) {
    console.log(
      `[crop debug] photo ${photo.w}x${photo.h}, scale ${layout.scale.toFixed(4)}, ` +
        `square on screen x${frame.x} y${frame.y} size ${frame.size}, ` +
        `cut x${crop.originX} y${crop.originY} side ${side}, out ${out.width}x${out.height}`,
    );
  }
  return out.uri;
}

// The photo behind the frame, which the user can pinch to zoom and drag to move.
//   fit "screen": starts filling the screen, exactly as the camera showed it
//   fit "frame":  starts filling the square (gallery photos)
// It can never be zoomed out or moved so far that the square shows empty space.
// readLayout is filled with a function that returns where the photo sits right now.
export function AdjustablePhoto({
  photo,
  view,
  frame,
  fit,
  readLayout,
}: {
  photo: Photo;
  view: Size;
  frame: Frame;
  fit: "screen" | "frame";
  readLayout: MutableRefObject<(() => PhotoLayout) | null>;
}) {
  const { w, h } = photo;
  const fx = frame.x;
  const fy = frame.y;
  const fs = frame.size;
  const coverFrame = fs / Math.min(w, h); // the smallest scale that still fills the square
  const base = fit === "screen" ? Math.max(view.w / w, view.h / h, coverFrame) : coverFrame;
  const c0x = fit === "screen" ? view.w / 2 : fx + fs / 2;
  const c0y = fit === "screen" ? view.h / 2 : fy + fs / 2;
  const minZoom = coverFrame / base;
  const maxZoom = Math.max(1, (coverFrame * 5) / base); // up to 5x closer than "just fills the square"

  const zoom = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startZoom = useSharedValue(1);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  // A new photo (or a new screen size) starts from its fitted position again.
  useEffect(() => {
    zoom.value = 1;
    tx.value = 0;
    ty.value = 0;
  }, [photo.uri, base, c0x, c0y, zoom, tx, ty]);

  readLayout.current = () => ({ scale: base * zoom.value, cx: c0x + tx.value, cy: c0y + ty.value });

  // Keeps the photo covering the square along one axis.
  const keepCovering = (t: number, z: number, size: number, c0: number, f0: number) => {
    "worklet";
    const half = (size * base * z) / 2;
    return Math.min(f0 + half - c0, Math.max(f0 + fs - half - c0, t));
  };

  const pinch = Gesture.Pinch()
    .onStart(() => {
      startZoom.value = zoom.value;
    })
    .onUpdate((e) => {
      const z = Math.min(maxZoom, Math.max(minZoom, startZoom.value * e.scale));
      zoom.value = z;
      tx.value = keepCovering(tx.value, z, w, c0x, fx);
      ty.value = keepCovering(ty.value, z, h, c0y, fy);
    });
  const pan = Gesture.Pan()
    .averageTouches(true)
    .onStart(() => {
      startX.value = tx.value;
      startY.value = ty.value;
    })
    .onUpdate((e) => {
      tx.value = keepCovering(startX.value + e.translationX, zoom.value, w, c0x, fx);
      ty.value = keepCovering(startY.value + e.translationY, zoom.value, h, c0y, fy);
    });

  const moved = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: zoom.value }],
  }));

  return (
    <GestureHandlerRootView style={StyleSheet.absoluteFill}>
      <GestureDetector gesture={Gesture.Simultaneous(pinch, pan)}>
        <View style={StyleSheet.absoluteFill} collapsable={false}>
          <Animated.Image
            source={{ uri: photo.uri }}
            accessibilityLabel="Your photo. Pinch to zoom, drag to move."
            style={[
              {
                position: "absolute",
                width: w * base,
                height: h * base,
                left: c0x - (w * base) / 2,
                top: c0y - (h * base) / 2,
              },
              moved,
            ]}
          />
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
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
