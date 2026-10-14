import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { ColorValue } from "react-native";
import { D, F } from "../../Components/dashTheme";

type IconName = keyof typeof Ionicons.glyphMap;

const icon =
  (filled: IconName, outline: IconName) =>
  ({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) => (
    <Ionicons name={focused ? filled : outline} size={size} color={color} />
  );

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: D.gold,
        tabBarInactiveTintColor: D.sub,
        tabBarLabelStyle: { fontFamily: F.m, fontSize: 11 },
        tabBarStyle: { backgroundColor: D.bg, borderTopColor: D.line },
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: "Home", tabBarIcon: icon("home", "home-outline") }} />
      <Tabs.Screen name="plants" options={{ title: "Plants", tabBarIcon: icon("flower", "flower-outline") }} />
      <Tabs.Screen name="discover" options={{ title: "Discover", tabBarIcon: icon("compass", "compass-outline") }} />
      <Tabs.Screen name="settings" options={{ title: "Settings", tabBarIcon: icon("settings", "settings-outline") }} />
    </Tabs>
  );
}
