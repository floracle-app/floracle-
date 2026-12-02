import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
    FlatList,
    Modal,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    TextInputProps,
    View,
} from "react-native";
import { alpha, D, F } from "./dashTheme";

type TextProps = TextInputProps & { label: string; type?: "text" };
type SelectProps = {
  label: string;
  type: "select";
  options: string[];
  value?: string;
  onChange: (v: string) => void;
  placeholder?: string;
};
type Props = TextProps | SelectProps;

export default function FormField(props: Props) {
  return props.type === "select" ? (
    <SelectField {...props} />
  ) : (
    <TextField {...props} />
  );
}

function TextField({
  label,
  style,
  onFocus,
  onBlur,
  secureTextEntry,
  type,
  ...rest
}: TextProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const isPassword = !!secureTextEntry;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          placeholderTextColor={D.faint}
          selectionColor={D.primary}
          cursorColor={D.primary}
          {...rest}
          secureTextEntry={isPassword && hidden}
          style={[
            styles.input,
            isPassword && { paddingRight: 52 },
            focused && styles.inputFocused,
            style,
          ]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {isPassword && (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
            style={({ pressed }) => [
              styles.trailing,
              pressed && { opacity: 0.6 },
            ]}
          >
            <Ionicons
              name={hidden ? "eye-outline" : "eye-off-outline"}
              size={22}
              color={focused ? D.ink : D.sub}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
}

function SelectField({
  label,
  options,
  value,
  onChange,
  placeholder = "Select",
}: SelectProps) {
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value ?? "not selected"}`}
        style={[styles.input, styles.selectRow, open && styles.inputFocused]}
      >
        <Text
          style={[styles.value, !value && { color: D.faint }]}
          numberOfLines={1}
        >
          {value ?? placeholder}
        </Text>
        <Ionicons
          name="chevron-down"
          size={20}
          color={open ? D.ink : D.sub}
        />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={styles.scrim}
          onPress={() => setOpen(false)}
          accessibilityLabel="Close"
        />
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <Text style={styles.sheetTitle}>{label}</Text>
          <FlatList
            data={options}
            keyExtractor={(o) => o}
            ItemSeparatorComponent={() => <View style={styles.divider} />}
            renderItem={({ item }) => {
              const selected = item === value;
              return (
                <Pressable
                  onPress={() => {
                    onChange(item);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.option,
                    pressed && { backgroundColor: D.raised },
                  ]}
                >
                  <Text style={styles.optionText}>{item}</Text>
                  {selected && (
                    <Ionicons name="checkmark" size={22} color={D.primary} />
                  )}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: "stretch", gap: 6, marginBottom: 4 },
  label: { fontFamily: F.m, fontSize: 14, color: D.sub },
  input: {
    height: 54,
    backgroundColor: D.card,
    borderWidth: 1.5,
    borderColor: D.hair,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontFamily: F.r,
    fontSize: 17,
    color: D.ink,
  },
  inputFocused: { backgroundColor: D.raised, borderColor: D.primary },
  trailing: {
    position: "absolute",
    right: 4,
    top: 4,
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  selectRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  value: {
    flex: 1,
    fontFamily: F.r,
    fontSize: 17,
    color: D.ink,
  },
  scrim: { flex: 1, backgroundColor: alpha(D.shadow, 0.72) },
  sheet: {
    backgroundColor: D.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 34,
    maxHeight: "60%",
  },
  grabber: {
    alignSelf: "center",
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: D.line,
    marginTop: 10,
  },
  sheetTitle: {
    fontFamily: F.s,
    fontSize: 17,
    color: D.ink,
    textAlign: "center",
    paddingVertical: 16,
  },
  option: {
    minHeight: 52,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  optionText: {
    fontFamily: F.r,
    fontSize: 17,
    color: D.ink,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: D.line,
    marginLeft: 20,
  },
});
