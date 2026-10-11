import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";

const ACTIVE = "#D9A94A";
const IDLE = "#3A3F44";

function Dot({ active }: { active: boolean }) {
  const v = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(v, {
      toValue: active ? 1 : 0,
      duration: 250,
      useNativeDriver: false,
    }).start();
  }, [active]);

  return (
    <Animated.View
      style={{
        height: 8,
        borderRadius: 4,
        width: v.interpolate({ inputRange: [0, 1], outputRange: [8, 24] }),
        backgroundColor: v.interpolate({
          inputRange: [0, 1],
          outputRange: [IDLE, ACTIVE],
        }),
      }}
    />
  );
}

export function StepDots({ index, total }: { index: number; total: number }) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${index + 1} of ${total}`}
      style={{ flexDirection: "row", justifyContent: "center", gap: 8 }}
    >
      {Array.from({ length: total }, (_, i) => (
        <Dot key={i} active={i === index} />
      ))}
    </View>
  );
}
