import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

// Height of the on-screen keyboard, 0 while it is closed.
// Uses React Native's own Keyboard events, so it works without a <KeyboardProvider>.
// iOS fires "will" events before the keyboard animates; Android only fires "did".
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const show = Keyboard.addListener(
      ios ? "keyboardWillShow" : "keyboardDidShow",
      (e) => setHeight(e.endCoordinates.height),
    );
    const hide = Keyboard.addListener(
      ios ? "keyboardWillHide" : "keyboardDidHide",
      () => setHeight(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}
