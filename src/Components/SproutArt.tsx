import { Image, type ImageStyle, type StyleProp } from "react-native";

// Sprout in its pot, one pose per moment of the plant setup. All poses share one
// 357 x 591 canvas with the pot's base in the same place, so swapping poses never
// makes the pot jump.
const POSES = {
  camera: require("../../assets/sprout/sprout_ui/sprout_camera.png"),
  cheer: require("../../assets/sprout/sprout_ui/sprout_cheer.png"),
  magnifier: require("../../assets/sprout/sprout_ui/sprout_magnifier.png"),
  stand: require("../../assets/sprout/sprout_ui/sprout_stand.png"),
  wonder: require("../../assets/sprout/sprout_ui/sprout_wonder.png"),
};

export type SproutPose = keyof typeof POSES;

const W = 357;
const H = 591;
const FOOT = 32; // empty rows under the pot

export const sproutWidth = (height: number) => Math.round((height * W) / H);

// The negative bottom margin removes the empty rows under the pot, so the pot
// stands exactly on whatever is below it.
export function SproutArt({
  pose,
  height,
  style,
}: {
  pose: SproutPose;
  height: number;
  style?: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      source={POSES[pose]}
      style={[
        { height, width: sproutWidth(height), marginBottom: -Math.round((height * FOOT) / H) },
        style,
      ]}
      resizeMode="contain"
      accessible={false}
    />
  );
}
