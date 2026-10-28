import { StyleProp, ViewStyle } from "react-native";
import KeyboardAwareScroll from "./KeyboardAwareScroll";

// Scrolls the focused field above the keyboard. Needs <KeyboardProvider>
// in the root layout (src/app/_layout.tsx).
export default function KeyboardScreen({
  children,
  contentContainerStyle,
}: {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <KeyboardAwareScroll
      style={{ flex: 1 }}
      contentContainerStyle={[{ flexGrow: 1 }, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      bottomOffset={24}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </KeyboardAwareScroll>
  );
}
