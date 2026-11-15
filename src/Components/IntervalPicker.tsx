import { Pressable, StyleSheet, Text, View } from "react-native";
import { INTERVAL_OPTIONS, formatInterval } from "../ble";
import { D, F, R } from "./dashTheme";

// Chips for how often a sensor sends a reading. A value the sensor already has that is not
// one of the presets is shown too, so the current setting is always visible.
export default function IntervalPicker({
  value,
  busy,
  onChange,
}: {
  value: number;
  busy: boolean;
  onChange: (seconds: number) => void;
}) {
  const options = [...new Set([...INTERVAL_OPTIONS, value])].sort((a, b) => a - b);
  return (
    <View style={{ gap: 8 }}>
      <View style={s.chips} accessibilityRole="radiogroup">
        {options.map((sec) => {
          const on = sec === value;
          return (
            <Pressable
              key={sec}
              onPress={() => onChange(sec)}
              disabled={busy || on}
              accessibilityRole="radio"
              accessibilityState={{ selected: on, disabled: busy }}
              style={({ pressed }) => [
                s.chip,
                on && s.chipOn,
                busy && !on && { opacity: 0.5 },
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={[s.chipText, on && s.chipTextOn]}>{formatInterval(sec)}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={s.hint}>
        Shorter gives fresher readings. Longer stores fewer readings, and alerts that need several
        readings in a row take longer to trigger.
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: R.pill,
    backgroundColor: D.raised,
    borderWidth: 2,
    borderColor: "transparent",
    justifyContent: "center",
  },
  chipOn: { backgroundColor: D.sageSoft, borderColor: D.primary },
  chipText: { fontFamily: F.m, fontSize: 15, color: D.ink },
  chipTextOn: { color: D.primary },
  hint: { fontFamily: F.r, fontSize: 13, lineHeight: 19, color: D.faint },
});
