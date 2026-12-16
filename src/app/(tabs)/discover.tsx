import { Ionicons } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import { D, F, R } from "../../Components/dashTheme";
import { SproutImage } from "../../Components/sprout/SproutImage";
import { useTour, useTourTarget } from "../../Components/tour/useTourTarget";

export default function Discover() {
  const findTarget = useTourTarget("discover.find"); // the walkthrough points at this button
  // During the walkthrough its own Sprout does the talking, so this one steps aside (kept in
  // the layout, so the button the tour points at doesn't move).
  const { active: touring } = useTour();
  return (
      <AnimatedWallpaper>
        <View style={s.center}>
          {/* Sprout the explorer, ready to match plants to your home. */}
          <SproutImage
            pose="explorer"
            size={96}
            float
            style={{ marginBottom: 16, opacity: touring ? 0 : 1 }}
          />
          <Text style={s.title}>Discover</Text>
          <Text style={s.sub}>
            Browse plant care guides, identify species by photo,
            and explore recommendations tailored to your zones.
          </Text>
          <Pressable
              {...findTarget}
              onPress={() => router.push("/quiz" as Href)}
              accessibilityRole="button"
              accessibilityLabel="Find your plant"
              style={({ pressed }) => [s.cta, pressed && { opacity: 0.8 }]}
          >
            <Ionicons name="leaf-outline" size={18} color={D.onPrimary} />
            <Text style={s.ctaText}>Find your plant</Text>
          </Pressable>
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
  cta: {
    marginTop: 28,
    minHeight: 52,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 28,
  },
  ctaText: { fontFamily: F.d, fontSize: 16, color: D.onPrimary },
});