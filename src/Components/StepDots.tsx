import { useEffect, useRef } from "react";
import { Animated, View, useColorScheme } from "react-native";

const ACTIVE = "#D9A94A";
const IDLE = "#3A3F44";

function Dot({
  state,
  colors,
}: {
  state: "done" | "current" | "todo";
  colors: { on: string; off: string };
}) {
  const w = useRef(new Animated.Value(state === "current" ? 1 : 0)).current;
  const c = useRef(new Animated.Value(state === "todo" ? 0 : 1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(w, {
        toValue: state === "current" ? 1 : 0,
        duration: 250,
        useNativeDriver: false,
      }),
      Animated.timing(c, {
        toValue: state === "todo" ? 0 : 1,
        duration: 250,
        useNativeDriver: false,
      }),
    ]).start();
  }, [state]);

  return (
    <Animated.View
      style={{
        height: 8,
        borderRadius: 4,
        width: w.interpolate({ inputRange: [0, 1], outputRange: [8, 24] }),
        backgroundColor: c.interpolate({
          inputRange: [0, 1],
          outputRange: [colors.off, colors.on],
        }),
      }}
    />
  );
}

export function StepDots({ index, total }: { index: number; total: number }) {
  const dark = useColorScheme() === "dark";
  const colors = dark
    ? { on: "#FFB224", off: "#3A3F44" }
    : { on: "#F5A623", off: "#C9CFD5" };
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${index + 1} of ${total}`}
      style={{ flexDirection: "row", justifyContent: "center", gap: 8 }}
    >
      {Array.from({ length: total }, (_, i) => (
        <Dot
          key={i}
          colors={colors}
          state={i < index ? "done" : i === index ? "current" : "todo"}
        />
      ))}
    </View>
  );
}
