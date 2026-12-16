// Sprout sticker poses (assets/sprout/sprout_poses), drawn in a fixed-size box.
// The poses are cropped differently (a watering can or confetti makes one wider than another), so
// each one is scaled to fit the box and stood on its bottom edge: swapping poses never makes the
// pot jump. See docs/SPROUT_POSE_CATALOG.md for what each pose shows.
// The older painted poses stay in SproutArt.tsx; don't mix the two styles on one screen.
// Some poses also have a looping animated version (`animated`), see ANIMATED below.
import { Image as AnimatedImage } from "expo-image";
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

// React Native needs every image path written out, so the map is static.
// w and h are the file's pixel size.
const POSES = {
  neutral: { src: require("../../../assets/sprout/sprout_poses/sprout_01_neutral.png"), w: 202, h: 351 },
  laughing: { src: require("../../../assets/sprout/sprout_poses/sprout_02_laughing.png"), w: 236, h: 351 },
  camera: { src: require("../../../assets/sprout/sprout_poses/sprout_03_camera.png"), w: 209, h: 352 },
  magnifier: { src: require("../../../assets/sprout/sprout_poses/sprout_04_magnifier.png"), w: 229, h: 354 },
  confused: { src: require("../../../assets/sprout/sprout_poses/sprout_05_confused.png"), w: 214, h: 356 },
  reading: { src: require("../../../assets/sprout/sprout_poses/sprout_06_reading.png"), w: 237, h: 357 },
  sleeping: { src: require("../../../assets/sprout/sprout_poses/sprout_07_sleeping.png"), w: 227, h: 335 },
  laptop: { src: require("../../../assets/sprout/sprout_poses/sprout_08_laptop.png"), w: 218, h: 336 },
  surprised: { src: require("../../../assets/sprout/sprout_poses/sprout_09_surprised.png"), w: 226, h: 330 },
  watering: { src: require("../../../assets/sprout/sprout_poses/sprout_10_watering.png"), w: 254, h: 334 },
  love: { src: require("../../../assets/sprout/sprout_poses/sprout_11_love.png"), w: 232, h: 335 },
  chart: { src: require("../../../assets/sprout/sprout_poses/sprout_12_chart.png"), w: 248, h: 331 },
  explorer: { src: require("../../../assets/sprout/sprout_poses/sprout_13_explorer.png"), w: 223, h: 331 },
  babySprout: { src: require("../../../assets/sprout/sprout_poses/sprout_14_baby_sprout.png"), w: 244, h: 330 },
  rain: { src: require("../../../assets/sprout/sprout_poses/sprout_15_rain.png"), w: 239, h: 336 },
  sunglasses: { src: require("../../../assets/sprout/sprout_poses/sprout_16_sunglasses.png"), w: 222, h: 337 },
  breeze: { src: require("../../../assets/sprout/sprout_poses/sprout_17_breeze.png"), w: 245, h: 332 },
  celebrate: { src: require("../../../assets/sprout/sprout_poses/sprout_18_celebrate.png"), w: 240, h: 333 },
} as const;

export type SproutPoseKey = keyof typeof POSES;

// Looping animated WebP versions (Sprout breathes and sways), made from the stills by
// scripts/make_sprout_webp.py. Only the walkthrough's poses have one (30 fps, ~450-630 KB each).
// Each file is the still scaled to SRC_H px tall, with a little extra canvas around it so the sway
// isn't cut off; w and h are the file's pixel size. Bottom edge and centre line up with the still.
const SRC_H = 270;
const ANIMATED: Partial<Record<SproutPoseKey, { src: number; w: number; h: number }>> = {
  neutral: { src: require("../../../assets/sprout/sprout_poses_animated/sprout_01_neutral.webp"), w: 179, h: 286 },
  laughing: { src: require("../../../assets/sprout/sprout_poses_animated/sprout_02_laughing.webp"), w: 212, h: 286 },
  magnifier: { src: require("../../../assets/sprout/sprout_poses_animated/sprout_04_magnifier.webp"), w: 203, h: 286 },
  reading: { src: require("../../../assets/sprout/sprout_poses_animated/sprout_06_reading.webp"), w: 207, h: 286 },
  laptop: { src: require("../../../assets/sprout/sprout_poses_animated/sprout_08_laptop.webp"), w: 203, h: 286 },
  surprised: { src: require("../../../assets/sprout/sprout_poses_animated/sprout_09_surprised.webp"), w: 215, h: 286 },
  watering: { src: require("../../../assets/sprout/sprout_poses_animated/sprout_10_watering.webp"), w: 237, h: 286 },
  explorer: { src: require("../../../assets/sprout/sprout_poses_animated/sprout_13_explorer.webp"), w: 212, h: 286 },
  babySprout: { src: require("../../../assets/sprout/sprout_poses_animated/sprout_14_baby_sprout.webp"), w: 232, h: 286 },
  rain: { src: require("../../../assets/sprout/sprout_poses_animated/sprout_15_rain.webp"), w: 222, h: 286 },
  celebrate: { src: require("../../../assets/sprout/sprout_poses_animated/sprout_18_celebrate.webp"), w: 227, h: 286 },
};
export const SPROUT_POSE_KEYS = Object.keys(POSES) as SproutPoseKey[];

// Widest pose's width ÷ height, so every pose fits the box without being cut off.
const BOX_RATIO = Math.max(...Object.values(POSES).map((p) => p.w / p.h));

// Largest height (pt) at which every pose stays sharp on a 3x screen (shortest file ÷ 3).
export const SPROUT_MAX_CRISP = Math.floor(Math.min(...Object.values(POSES).map((p) => p.h)) / 3);

// Box width for a given height, for laying out things beside Sprout.
export const sproutImageWidth = (size: number) => Math.round(size * BOX_RATIO);

export function SproutImage({
  pose,
  size,
  style,
  animated = false,
}: {
  pose: SproutPoseKey;
  size: number; // box height in points
  style?: StyleProp<ViewStyle>;
  // Play the pose's looping animation, if it has one. Falls back to the still when it doesn't,
  // or when the phone's Reduce Motion setting is on.
  animated?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const p = POSES[pose];
  const anim = animated && !reduceMotion ? ANIMATED[pose] : undefined;
  const boxW = sproutImageWidth(size);
  // Fit inside the box ("contain"), keeping the pose's own shape.
  const scale = Math.min(size / p.h, boxW / p.w);
  const w = p.w * scale;
  const h = p.h * scale;

  if (__DEV__ && size > SPROUT_MAX_CRISP) {
    console.warn(`[SproutImage] size ${size} is over ${SPROUT_MAX_CRISP}pt; Sprout will look blurry.`);
  }

  if (anim) {
    // Same size and spot as the still: SRC_H px of the file = the still's drawn height. The extra
    // canvas (for the sway) spills just past the box's sides and top, which nothing clips.
    const k = h / SRC_H;
    const aw = anim.w * k;
    const ah = anim.h * k;
    return (
      <View style={[{ width: boxW, height: size }, style]} pointerEvents="none">
        <AnimatedImage
          source={anim.src}
          style={[st.img, { width: aw, height: ah, left: (boxW - aw) / 2 }]}
          contentFit="fill"
          autoplay
          accessible={false}
        />
      </View>
    );
  }

  return (
    <View style={[{ width: boxW, height: size }, style]} pointerEvents="none">
      <Image
        source={p.src}
        style={[st.img, { width: w, height: h, left: (boxW - w) / 2 }]}
        resizeMode="contain"
        accessible={false}
      />
    </View>
  );
}

const st = StyleSheet.create({
  img: { position: "absolute", bottom: 0 },
});
