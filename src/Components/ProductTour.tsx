import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, D, F, R, SHADOW } from "./dashTheme";

export type TourStep = {
  id: string;
  badge: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  pointerLabel: string;
};

export const PRODUCT_TOUR_STEPS: TourStep[] = [
  {
    id: "weather",
    badge: "Step 1 of 5 • Home",
    icon: "partly-sunny-outline",
    title: "Live weather & pot tiles",
    body: "See local weather conditions at the top and swipe through all your plants. Each pot shows live soil moisture alongside its next watering forecast.",
    pointerLabel: "Top of Home",
  },
  {
    id: "care",
    badge: "Step 2 of 5 • Care",
    icon: "water-outline",
    title: "Smart watering & alerts",
    body: "Tap any plant tile to check its moisture history curve, tap 'Mark as watered' after watering, or review threshold alerts under Needs attention.",
    pointerLabel: "Plant tiles & Needs attention",
  },
  {
    id: "diagnostics",
    badge: "Step 3 of 5 • Diagnostics",
    icon: "medkit-outline",
    title: "Combined Diagnostics hub",
    body: "Open the Diagnostics tab anytime to run a Plant Clinic leaf photo check-up, view sensor stress screening, or recalculate watering predictions.",
    pointerLabel: "Bottom bar → Diagnostics",
  },
  {
    id: "discover",
    badge: "Step 4 of 5 • Discover",
    icon: "compass-outline",
    title: "Find your next plant",
    body: "Take Sprout's quick matching quiz inside Discover to browse houseplants tailored to your rooms, light levels, and care preferences.",
    pointerLabel: "Bottom bar → Discover",
  },
  {
    id: "settings",
    badge: "Step 5 of 5 • Settings",
    icon: "settings-outline",
    title: "Units, alerts & sensors",
    body: "Switch between °F and °C, customize reminder schedules, pair Wi-Fi/Bluetooth sensors, or replay this tour whenever you want.",
    pointerLabel: "Bottom bar → Settings",
  },
];

export default function ProductTour({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (visible) setStepIndex(0);
  }, [visible]);

  if (!visible) return null;
  const step = PRODUCT_TOUR_STEPS[stepIndex] ?? PRODUCT_TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === PRODUCT_TOUR_STEPS.length - 1;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close tour" />
        <View style={[s.card, { marginBottom: Math.max(bottom, 18) }]}>
          <View style={s.topRow}>
            <View style={s.badge}>
              <Text style={s.badgeText}>{step.badge}</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Skip tour">
              <Text style={s.skip}>Skip</Text>
            </Pressable>
          </View>

          <View style={s.hero}>
            <View style={s.iconCircle}>
              <Ionicons name={step.icon} size={28} color={D.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.title}>{step.title}</Text>
              <View style={s.pointerPill}>
                <Ionicons name="arrow-forward-circle-outline" size={14} color={D.sage} />
                <Text style={s.pointerText}>{step.pointerLabel}</Text>
              </View>
            </View>
          </View>

          <Text style={s.body}>{step.body}</Text>

          <View style={s.dots}>
            {PRODUCT_TOUR_STEPS.map((st, idx) => (
              <Pressable
                key={st.id}
                onPress={() => setStepIndex(idx)}
                accessibilityRole="button"
                accessibilityLabel={`Go to tour step ${idx + 1}`}
                style={[s.dot, idx === stepIndex && s.dotActive]}
              />
            ))}
          </View>

          <View style={s.actions}>
            {!isFirst ? (
              <Pressable
                onPress={() => setStepIndex((i) => Math.max(0, i - 1))}
                accessibilityRole="button"
                style={({ pressed }) => [s.backBtn, pressed && { opacity: 0.75 }]}
              >
                <Text style={s.backText}>Back</Text>
              </Pressable>
            ) : (
              <View style={{ flex: 1 }} />
            )}

            <Pressable
              onPress={() => (isLast ? onClose() : setStepIndex((i) => Math.min(PRODUCT_TOUR_STEPS.length - 1, i + 1)))}
              accessibilityRole="button"
              style={({ pressed }) => [s.nextBtn, pressed && { opacity: 0.85 }]}
            >
              <Text style={s.nextText}>{isLast ? "Get started" : "Next"}</Text>
              <Ionicons
                name={isLast ? "checkmark" : "arrow-forward"}
                size={16}
                color={D.onPrimary}
              />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: alpha(D.shadow, 0.72),
    justifyContent: "flex-end",
    paddingHorizontal: 16,
  },
  card: {
    backgroundColor: D.card,
    borderRadius: R.card,
    padding: 20,
    ...SHADOW,
    borderColor: alpha(D.primary, 0.35),
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: R.pill,
    backgroundColor: D.raised,
  },
  badgeText: {
    fontFamily: F.s,
    fontSize: 12,
    color: D.primary,
  },
  skip: {
    fontFamily: F.s,
    fontSize: 14,
    color: D.sub,
  },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 12,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: alpha(D.primary, 0.14),
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: F.d,
    fontSize: 20,
    color: D.ink,
  },
  pointerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
  },
  pointerText: {
    fontFamily: F.s,
    fontSize: 12,
    color: D.sage,
  },
  body: {
    fontFamily: F.r,
    fontSize: 14,
    lineHeight: 21,
    color: D.sub,
    marginBottom: 16,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 7,
    marginBottom: 16,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: D.line,
  },
  dotActive: {
    width: 20,
    backgroundColor: D.primary,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  backBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: D.line,
    alignItems: "center",
    justifyContent: "center",
  },
  backText: {
    fontFamily: F.s,
    fontSize: 15,
    color: D.ink,
  },
  nextBtn: {
    flex: 1.4,
    minHeight: 46,
    borderRadius: R.pill,
    backgroundColor: D.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  nextText: {
    fontFamily: F.d,
    fontSize: 15,
    color: D.onPrimary,
  },
});
