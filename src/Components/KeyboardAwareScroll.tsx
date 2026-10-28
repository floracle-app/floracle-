import { Platform } from "react-native";
import { ScrollView } from "react-native";
import type { ScrollViewProps } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

type Props = ScrollViewProps & {
  bottomOffset?: number;
  disableScrollOnKeyboardHide?: boolean;
  enabled?: boolean;
  extraKeyboardSpace?: number;
  children?: React.ReactNode;
};

export default function KeyboardAwareScroll({ children, ...props }: Props) {
  if (Platform.OS === "web") {
    const { bottomOffset, disableScrollOnKeyboardHide, enabled, extraKeyboardSpace, ...scrollProps } = props;
    return <ScrollView {...scrollProps}>{children}</ScrollView>;
  }
  return <KeyboardAwareScrollView {...props}>{children}</KeyboardAwareScrollView>;
}
