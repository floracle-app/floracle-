// The setup wizard's bottom bar: progress dots above the step's main button.
// Rendered by the setup layout for most steps; a step that needs its own layout
// (the zone step) renders it itself as a sibling below its ScrollView.
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { D, F, R } from "./dashTheme";
import { STEPS } from "./WizardContext";

type Props = {
  index: number; // current step, 0-based
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  bottomInset: number; // from useSafeAreaInsets, keeps the bar above the system navigation bar
  dots?: boolean; // false hides the progress dots (a one-screen flow, like adding just a zone)
};

// Progress dots: the current step stretches into a pill.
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

export default function WizardFooter({
  index,
  label,
  onPress,
  disabled,
  loading,
  bottomInset,
  dots = true,
}: Props) {
  const off = disabled || loading || !onPress;
  const grey = disabled || !onPress;
  return (
    <View style={[s.footer, { paddingBottom: bottomInset }]}>
      <View style={s.inner}>
        {dots && <Dots index={index} total={STEPS.length} />}
        <Pressable
          onPress={onPress}
          disabled={off}
          accessibilityRole="button"
          style={({ pressed }) => [
            s.cta,
            { backgroundColor: grey ? D.line : D.primary },
            pressed && !grey && { opacity: 0.85 },
          ]}
        >
          {loading ? (
            <ActivityIndicator color={D.onPrimary} />
          ) : (
            <Text style={[s.ctaText, { color: grey ? D.faint : D.onPrimary }]}>
              {label}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  footer: { paddingHorizontal: 24 },
  inner: { paddingTop: 12, paddingBottom: 16, gap: 16 },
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
