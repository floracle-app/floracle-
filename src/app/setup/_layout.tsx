import { Stack, usePathname } from "expo-router";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import {
  KeyboardAvoidingView,
  useKeyboardState,
} from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StepDots } from "../../Components/StepDots";
import {
  STEPS,
  Step,
  WizardProvider,
  useWizard,
} from "../../Components/WizardContext";

function Footer({ typing }: { typing: boolean }) {
  const { footer } = useWizard();
  const step = usePathname().split("/").pop() as Step;
  const index = Math.max(0, STEPS.indexOf(step));
  const { bottom } = useSafeAreaInsets();
  const off = !footer || footer.disabled || footer.loading;
  const grey = !footer || footer.disabled;

  return (
    <View
      style={{
        paddingHorizontal: 24,
        paddingTop: 16,
        paddingBottom: typing ? 12 : bottom + 16,
        gap: typing ? 0 : 20,
        backgroundColor: "#15171A",
      }}
    >
      {!typing && <StepDots index={index} total={STEPS.length} />}
      <Pressable
        onPress={footer?.onPress}
        disabled={off}
        accessibilityRole="button"
        style={({ pressed }) => ({
          height: 52,
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: footer?.disabled
            ? "#2B2F33"
            : pressed
              ? "#BF9139"
              : "#D9A94A",
        })}
      >
        {footer?.loading ? (
          <ActivityIndicator color="#15171A" />
        ) : (
          <Text
            style={{
              fontFamily: "IBMPlexSans_600SemiBold",
              fontSize: 17,
              color: grey ? "#6E7378" : "#15171A",
            }}
          >
            {footer?.label}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

export default function SetupLayout() {
  const typing = useKeyboardState((k) => k.isVisible);
  return (
    <WizardProvider>
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1, backgroundColor: "#15171A" }}
      >
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "slide_from_right",
            contentStyle: { backgroundColor: "#15171A" },
          }}
        />
        <Footer typing={typing} />
      </KeyboardAvoidingView>
    </WizardProvider>
  );
}
