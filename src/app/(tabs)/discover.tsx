import { Ionicons } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import { D, F, R } from "../../Components/dashTheme";

export default function Discover() {
  return (
      <AnimatedWallpaper>
        <View style={s.center}>
          <View style={s.iconWrap}>
            <Ionicons name="compass" size={36} color={D.primary} />
          </View>
          <Text style={s.title}>Discover</Text>
          <Text style={s.sub}>
            Browse plant care guides, identify species by photo,
            and explore recommendations tailored to your zones.
          </Text>
          <Pressable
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
  iconWrap: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "rgba(111,154,91,0.14)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
    borderWidth: 1.5,
    borderColor: "rgba(111,154,91,0.30)",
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