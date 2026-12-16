// Sprout sticker poses (assets/sprout/sprout_poses), drawn in a fixed-size box.
// The poses are cropped differently (a watering can or confetti makes one wider than another), so
// each one is scaled to fit the box and stood on its bottom edge: swapping poses never makes the
// pot jump. See docs/SPROUT_POSE_CATALOG.md for what each pose shows.
// The older painted poses stay in SproutArt.tsx; don't mix the two styles on one screen.
import { Image, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import Animated from "react-native-reanimated";
import { useFloat } from "../motion";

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
  float = false,
}: {
  pose: SproutPoseKey;
  size: number; // box height in points
  style?: StyleProp<ViewStyle>;
  float?: boolean; // bob gently up and down (off under Reduce Motion)
}) {
  const p = POSES[pose];
  const bob = useFloat(Math.max(2, Math.round(size * 0.04)), 1900, float);
  const boxW = sproutImageWidth(size);
  // Fit inside the box ("contain"), keeping the pose's own shape.
  const scale = Math.min(size / p.h, boxW / p.w);
  const w = p.w * scale;
  const h = p.h * scale;

  if (__DEV__ && size > SPROUT_MAX_CRISP) {
    console.warn(`[SproutImage] size ${size} is over ${SPROUT_MAX_CRISP}pt; Sprout will look blurry.`);
  }

  return (
    <Animated.View style={[{ width: boxW, height: size }, style, float && bob]} pointerEvents="none">
      <Image
        source={p.src}
        style={[st.img, { width: w, height: h, left: (boxW - w) / 2 }]}
        resizeMode="contain"
        accessible={false}
      />
    </Animated.View>
  );
}

const st = StyleSheet.create({
  img: { position: "absolute", bottom: 0 },
});
