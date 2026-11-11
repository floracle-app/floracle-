// One-time onboarding led by Sprout: intro → four questions → all set → create zone.
import { Stack } from "expo-router";
import { D } from "../../Components/dashTheme";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "fade",
        gestureEnabled: false, // no swiping back into account creation
        contentStyle: { backgroundColor: D.bg },
      }}
    />
  );
}
