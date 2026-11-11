// End of Sprout's onboarding: a happy Sprout hands off to the existing create-zone flow.
import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { D, F, R } from "../../Components/dashTheme";
import SproutSays from "../../Components/sprout/SproutSays";

export default function OnboardingDone() {
  const { userId } = useLocalSearchParams<{ userId?: string }>();
  const { top, bottom } = useSafeAreaInsets();

  // The answers are saved; Android's back button shouldn't reopen the quiz.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, []);

  return (
    <View
      style={[
        st.screen,
        { paddingTop: top + 24, paddingBottom: Math.max(bottom, 16) },
      ]}
    >
      {/* Sprout and the button stay together as one group, centred on the screen. */}
      <View style={st.center}>
        <SproutSays
          face="delighted"
          text="All set! Let's plant your first zone."
          cue="done"
          height={200}
        />
        <Pressable
          onPress={() =>
            router.replace({ pathname: "/setup/zone", params: { userId } })
          }
          accessibilityRole="button"
          style={({ pressed }) => [st.cta, pressed && { opacity: 0.85 }]}
        >
          <Text style={st.ctaText}>Create my first zone</Text>
        </Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg, paddingHorizontal: 20 },
  center: { flex: 1, justifyContent: "center" },
  cta: {
    marginTop: 32,
    height: 56,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { fontFamily: F.d, fontSize: 17, color: D.onPrimary },
});
