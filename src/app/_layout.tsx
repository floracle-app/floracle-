import {
  BitcountGridDouble_500Medium,
} from "@expo-google-fonts/bitcount-grid-double";
import {
  Fredoka_400Regular,
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
} from "@expo-google-fonts/fredoka";
import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_900Black,
} from "@expo-google-fonts/nunito";
import { useFonts } from "expo-font";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { useEffect, useState } from "react";
import { loadApiUrl } from "../config";
import { loadMockSetting } from "../mock";
import { restoreSession } from "../session";
import { D } from "../Components/dashTheme";
import TourProvider from "../Components/tour/TourProvider";

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: D.bg,
    card: D.bg,
  },
};

export default function RootLayout() {
  const [loaded, error] = useFonts({
    BitcountGridDouble_500Medium,
    Fredoka_400Regular,
    Fredoka_500Medium,
    Fredoka_600SemiBold,
    Fredoka_700Bold,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_900Black,
  });

  const [startupReady, setStartupReady] = useState(false);
  useEffect(() => {
    // The backend address first, so the restored session's requests go to the right server.
    Promise.all([loadApiUrl(), loadMockSetting()])
      .then(restoreSession)
      .finally(() => setStartupReady(true));
  }, []);

  // Wait for the fonts so text doesn't flash in the wrong typeface, for the saved backend
  // address so the first requests use it, and for the saved sign-in so screens know who
  // is signed in. If font loading fails, carry on with system fonts instead of a blank screen.
  if ((!loaded && !error) || !startupReady) return null;

  return (
    <ThemeProvider value={theme}>
      {/* Sprout's walkthrough draws over every screen; see Components/tour. */}
      <TourProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: D.bg },
          }}
        />
      </TourProvider>
    </ThemeProvider>
  );
}
