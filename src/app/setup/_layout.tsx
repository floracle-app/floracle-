import { Stack, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AnimatedWallpaper from "../../Components/AnimatedWallpaper";
import WizardFooter from "../../Components/WizardFooter";
import {
  STEPS,
  Step,
  WizardProvider,
  useWizard,
} from "../../Components/WizardContext";

// Shared bottom bar for the steps that don't render their own.
// The zone, vessel and confirm steps render WizardFooter themselves, inside their
// ScrollView; scan and sensor have none.
const OWN_FOOTER = ["zone", "vessel", "confirm", "scan", "sensor"];

function Footer() {
  const { footer } = useWizard();
  const { bottom } = useSafeAreaInsets();
  const raw = usePathname().split("/").pop() as string;
  if (OWN_FOOTER.includes(raw)) return null;

  return (
    <WizardFooter
      index={Math.max(0, STEPS.indexOf(raw as Step))}
      label={footer?.label ?? ""}
      onPress={footer?.onPress}
      disabled={footer?.disabled}
      loading={footer?.loading}
      bottomInset={bottom}
    />
  );
}

export default function SetupLayout() {
  return (
    <WizardProvider>
      <AnimatedWallpaper>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "slide_from_right",
            contentStyle: { backgroundColor: "transparent" },
          }}
        />
        <Footer />
      </AnimatedWallpaper>
    </WizardProvider>
  );
}
