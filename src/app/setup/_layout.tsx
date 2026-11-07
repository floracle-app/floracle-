import { Stack, usePathname } from "expo-router";
import { ActivityIndicator, KeyboardAvoidingView, Pressable, StyleSheet, Text, View } from "react-native";
import { useIsKeyboardVisible } from "../../Components/useIsKeyboardVisible";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import { D, F, R } from "../../Components/dashTheme";
import {
  STEPS,
  Step,
  WizardProvider,
  useWizard,
} from "../../Components/WizardContext";

// Progress dots: the current step stretches into a forest-green pill.
function Dots({ index, total }: { index: number; total: number }) {
  return (
    <View
      style={s.dots}
      accessible
      accessibilityLabel={`Step ${index + 1} of ${total}`}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[s.dot, i === index ? s.dotOn : i < index ? s.dotDone : null]}
        />
      ))}
    </View>
  );
}

function Footer({ typing }: { typing: boolean }) {
  const { footer } = useWizard();
  const raw = usePathname().split("/").pop() as string;
  if (raw === "scan" || raw === "sensor") return null;
  const step = (raw === "scan" ? "search" : raw) as Step;
  const index = Math.max(0, STEPS.indexOf(step));
  const { bottom } = useSafeAreaInsets();
  const off = !footer || footer.disabled || footer.loading;
  const grey = !footer || footer.disabled;

  return (
    <View
      style={[
        s.footer,
        { paddingBottom: typing ? 12 : bottom + 16, gap: typing ? 0 : 18 },
      ]}
    >
      {!typing && <Dots index={index} total={STEPS.length} />}
      <Pressable
        onPress={footer?.onPress}
        disabled={off}
        accessibilityRole="button"
        style={({ pressed }) => [
          s.cta,
          { backgroundColor: grey ? D.line : D.primary },
          pressed && !grey && { opacity: 0.85 },
        ]}
      >
        {footer?.loading ? (
          <ActivityIndicator color={D.onPrimary} />
        ) : (
          <Text style={[s.ctaText, { color: grey ? D.faint : D.onPrimary }]}>
            {footer?.label}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

export default function SetupLayout() {
  const typing = useIsKeyboardVisible();
  return (
    <WizardProvider>
      <AnimatedWallpaper>
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1 }}
      >
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "slide_from_right",
            contentStyle: { backgroundColor: "transparent" },
          }}
        />
        <Footer typing={typing} />
      </KeyboardAvoidingView>
      </AnimatedWallpaper>
    </WizardProvider>
  );
}

const s = StyleSheet.create({
  footer: {
    paddingHorizontal: 24,
    paddingTop: 16,
    backgroundColor: D.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    shadowColor: D.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  dots: { flexDirection: "row", alignSelf: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: D.line },
  dotDone: { backgroundColor: D.sage },
  dotOn: { width: 24, backgroundColor: D.primary },
  cta: {
    height: 56,
    borderRadius: R.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { fontFamily: F.d, fontSize: 17 },
});
