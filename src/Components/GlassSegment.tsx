// Segmented control that matches the tab bar: a glass track, a liquid glass drop that
// flows behind the chosen option, and only the chosen label turns amber.
// Used for "How much light does it get?" and "Pot size" in the setup wizard.
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { D, F, R } from "./dashTheme";
import GlassSurface from "./GlassSurface";
import LiquidDrop from "./LiquidDrop";

const PAD = 4; // track padding around the options; the drop bulges into it
const GAP = 4;

type Option<K extends string> = {
  key: K;
  label: string;
  a11y?: string; // what a screen reader says, if more than the label
};

export default function GlassSegment<K extends string>({
  id,
  options,
  value,
  onChange,
}: {
  id: string; // unique per control on screen
  options: readonly Option<K>[];
  value: K;
  onChange: (k: K) => void;
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const index = Math.max(
    0,
    options.findIndex((o) => o.key === value),
  );

  return (
    <GlassSurface radius={R.pill} style={s.track}>
      <View
        style={s.row}
        accessibilityRole="radiogroup"
        onLayout={(e) =>
          setSize({
            w: e.nativeEvent.layout.width,
            h: e.nativeEvent.layout.height,
          })
        }
      >
        {size.w > 0 && (
          <LiquidDrop
            id={id}
            index={index}
            count={options.length}
            width={size.w}
            rowH={size.h}
            pad={PAD}
            gap={GAP}
          />
        )}
        {options.map((o) => {
          const on = o.key === value;
          return (
            <Pressable
              key={o.key}
              onPress={() => onChange(o.key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={o.a11y ?? o.label}
              style={s.item}
            >
              <Text style={[s.text, on && s.textOn]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </GlassSurface>
  );
}

const s = StyleSheet.create({
  // Fill, edge and rounding come from GlassSurface, as on the tab bar.
  track: { padding: PAD },
  row: { flexDirection: "row", gap: GAP },
  item: {
    flex: 1,
    minHeight: 46,
    borderRadius: R.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { fontFamily: F.m, fontSize: 15, color: D.sub },
  textOn: { fontFamily: F.d, color: D.primary },
});
