import { useState } from "react";
import {
    StyleSheet,
    Text,
    TextInput,
    TextInputProps,
    useColorScheme,
} from "react-native";

type Props = TextInputProps & { label: string };

export default function FormField({
  label,
  style,
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const [focused, setFocused] = useState(false);
  const dark = useColorScheme() === "dark";

  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={dark ? "#9796BF" : "#6F6C90"}
        selectionColor={dark ? "#D9A94A" : "#6F6C90"}
        {...rest}
        style={[styles.input, focused && styles.inputFocused, style]}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  label: {
    color: "#d6d6e3",
    fontSize: 14,
    alignSelf: "flex-start",
    marginLeft: 10,
    marginTop: 2,
  },
  input: {
    borderWidth: 1,
    borderColor: "#4A4C85",
    borderRadius: 12,
    padding: 10,
    margin: 10,
    width: 350,
    height: 60,
    color: "white",
  },
  inputFocused: { borderColor: "#D9A94A", backgroundColor: "rgb(26, 26, 45)" },
});
