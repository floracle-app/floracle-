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

const P = {
  ink: "#EEEDE8",
  label: "#9EA3A0",
  placeholder: "#9EA3A0",
  field: "#1E2124",
  fieldFocus: "#25292D",
  border: "#3A3F44",
  gold: "#D9A94A",
  sheet: "#1E2124",
  scrim: "#000000B3",
  divider: "#2B2F33",
};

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
          placeholderTextColor={P.placeholder}
          selectionColor={P.gold}
          cursorColor={P.gold}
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
              color={focused ? P.ink : P.label}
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
          style={[styles.value, !value && { color: P.placeholder }]}
          numberOfLines={1}
        >
          {value ?? placeholder}
        </Text>
        <Ionicons
          name="chevron-down"
          size={20}
          color={open ? P.ink : P.label}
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
                    pressed && { backgroundColor: P.fieldFocus },
                  ]}
                >
                  <Text style={styles.optionText}>{item}</Text>
                  {selected && (
                    <Ionicons name="checkmark" size={22} color={P.gold} />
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
  wrap: { alignSelf: "stretch", gap: 8, marginBottom: 20 },
  label: { fontFamily: "IBMPlexSans_500Medium", fontSize: 14, color: P.label },
  input: {
    height: 52,
    backgroundColor: P.field,
    borderWidth: 1.5,
    borderColor: P.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 17,
    color: P.ink,
  },
  inputFocused: { backgroundColor: P.fieldFocus, borderColor: P.gold },
  trailing: {
    position: "absolute",
    right: 4,
    top: 4,
    width: 44,
    height: 44,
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
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 17,
    color: P.ink,
  },
  scrim: { flex: 1, backgroundColor: P.scrim },
  sheet: {
    backgroundColor: P.sheet,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 34,
    maxHeight: "60%",
  },
  grabber: {
    alignSelf: "center",
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: P.border,
    marginTop: 8,
  },
  sheetTitle: {
    fontFamily: "IBMPlexSans_600SemiBold",
    fontSize: 17,
    color: P.ink,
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
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 17,
    color: P.ink,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: P.divider,
    marginLeft: 20,
  },
});
