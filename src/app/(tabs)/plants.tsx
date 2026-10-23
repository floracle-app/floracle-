import { Image, StyleSheet, Text, View } from "react-native";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import { D, F } from "../../Components/dashTheme";

export default function Plants() {
  return (
    <AnimatedWallpaper>
      <View style={s.center}>
        <Image
          source={require("../../../assets/images/monstera_black_pot.png")}
          style={s.plantImg}
          resizeMode="contain"
        />
        <Text style={s.title}>My Plants</Text>
        <Text style={s.sub}>
          Your full plant collection will live here.{"\n"}
          Head to the dashboard to add your first plant.
        </Text>
      </View>
    </AnimatedWallpaper>
  );
}

const s = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  plantImg: {
    width: 200,
    height: 220,
    marginBottom: 16,
  },
  title: {
    fontFamily: F.x,
    fontSize: 30,
    letterSpacing: -0.4,
    color: D.ink,
    textAlign: "center",
    marginBottom: 12,
  },
  sub: {
    fontFamily: F.r,
    fontSize: 15,
    lineHeight: 22,
    color: D.sub,
    textAlign: "center",
  },
});
