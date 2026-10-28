import { Platform } from "react-native";
import { useKeyboardState } from "react-native-keyboard-controller";

// Platform.OS is a build-time constant so the branch is always the same —
// hook call order never changes between renders.
export function useIsKeyboardVisible(): boolean {
  if (Platform.OS === "web") return false;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useKeyboardState((k) => k.isVisible);
}
