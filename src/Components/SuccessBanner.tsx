import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import {
    AccessibilityInfo,
    Animated,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Props = {
  visible: boolean;
  title: string;
  subtitle?: string;
  onDone: () => void;
  hold?: number;
};

export function SuccessBanner({
  visible,
  title,
  subtitle,
  onDone,
  hold = 900,
}: Props) {
  const { top } = useSafeAreaInsets();
  const y = useRef(new Animated.Value(-140)).current;
  const check = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    AccessibilityInfo.announceForAccessibility(`${title}. ${subtitle ?? ""}`);
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (reduce) {
        y.setValue(0);
        check.setValue(1);
        setTimeout(onDone, hold + 300);
        return;
      }
      Animated.sequence([
        Animated.spring(y, {
          toValue: 0,
          useNativeDriver: true,
          damping: 16,
          stiffness: 220,
          mass: 0.9,
        }),
        Animated.spring(check, {
          toValue: 1,
          useNativeDriver: true,
          damping: 10,
          stiffness: 260,
        }),
        Animated.delay(hold),
        Animated.timing(y, {
          toValue: -140,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start(() => !cancelled && onDone());
    });
    return () => {
      cancelled = true;
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { zIndex: 100 }]}
    >
      <Animated.View
        style={[s.banner, { top: top + 8, transform: [{ translateY: y }] }]}
        accessibilityRole="alert"
      >
        <View style={s.badge}>
          <Animated.View
            style={{ transform: [{ scale: check }], opacity: check }}
          >
            <Ionicons name="checkmark" size={20} color="#15171A" />
          </Animated.View>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{title}</Text>
          {subtitle ? <Text style={s.sub}>{subtitle}</Text> : null}
        </View>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  banner: {
    position: "absolute",
    left: 16,
    right: 16,
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: "#1E2124",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#D9A94A",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: "IBMPlexSans_500Medium",
    fontSize: 15,
    color: "#EEEDE8",
  },
  sub: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 13,
    color: "#ADB2AE",
    marginTop: 2,
  },
});
