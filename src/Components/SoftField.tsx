// Wizard text field in the soft look: label above, white rounded field, forest ring on focus.
// Used by the setup steps. (The login screens keep using FormField.)
import { useState } from "react";
import { StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";
import { D, F, R, SHADOW } from "./dashTheme";

type Props = TextInputProps & { label: string };

export default function SoftField({ label, style, onFocus, onBlur, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.field, focused && s.fieldOn]}>
        <TextInput
          {...rest}
          accessibilityLabel={label}
          placeholderTextColor={D.faint}
          selectionColor={D.primary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[s.input, style]}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: F.s, fontSize: 14, color: D.sub },
  field: {
    minHeight: 56,
    justifyContent: "center",
    paddingHorizontal: 18,
    ...SHADOW,
    borderRadius: R.tile + 2,
    borderWidth: 2,
    borderColor: D.hair,
    backgroundColor: D.card,
  },
  fieldOn: { borderColor: D.primary },
  input: { fontFamily: F.m, fontSize: 17, color: D.ink, paddingVertical: 12 },
});
