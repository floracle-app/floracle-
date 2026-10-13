import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import FormField from "../../Components/FormField";
import { useWizard, useWizardFooter } from "../../Components/WizardContext";

const C = {
  bg: "#15171A",
  ink: "#EEEDE8",
  sub: "#9EA3A0",
  gold: "#D9A94A",
  field: "#1E2124",
  raised: "#33383D",
  border: "#3A3F44",
};
const { userId } = useLocalSearchParams<{ userId?: string }>();
const SUGGESTIONS = ["Bedroom", "Kitchen", "Office"];
const LIGHT = ["Low", "Medium", "Bright"] as const;
type Light = (typeof LIGHT)[number];

export default function ZoneStep() {
  const { setData } = useWizard();
  const [name, setName] = useState("");
  const [light, setLight] = useState<Light>("Bright"); // UI only, not saved

  const next = useCallback(() => {
    setData({ zoneName: name.trim(), userId });
    router.push("/setup/vessel");
  }, [name, userId]);

  useWizardFooter({
    label: "Create zone",
    onPress: next,
    disabled: !name.trim(),
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ paddingBottom: 16 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={s.hero}>
        <Image
          source={require("../../../assets/images/zone-sprouts.jpeg")}
          style={s.heroImg}
          resizeMode="cover"
          accessible
          accessibilityLabel="Seedlings sprouting from soil"
        />
        <LinearGradient
          colors={["#15171AB3", "#15171A00", "#15171A00", "#15171AD9", C.bg]}
          locations={[0, 0.3, 0.52, 0.8, 1]}
          style={s.heroImg}
        />
        <Image
          source={require("../../../assets/images/updated_floracle_logo.png")}
          style={s.mark}
        />
        <View style={s.heroText}>
          <Text style={s.kicker}>Step 1 of 4</Text>
          <Text style={s.title} accessibilityRole="header">
            Create your first zone
          </Text>
        </View>
      </View>

      <View style={s.body}>
        <Text style={s.subtitle}>
          Plants in the same zone share its light and air readings.
        </Text>

        <View style={{ gap: 8 }}>
          <FormField
            label="Zone name"
            value={name}
            onChangeText={setName}
            placeholder="Living room"
            autoCapitalize="words"
            returnKeyType="done"
          />
          <View style={s.chips}>
            {SUGGESTIONS.map((x) => (
              <Pressable
                key={x}
                onPress={() => setName(x)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  s.chip,
                  (pressed || name === x) && { borderColor: C.gold },
                ]}
              >
                <Text style={s.chipText}>{x}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={s.label}>How much light does it get?</Text>
          <View style={s.segment} accessibilityRole="radiogroup">
            {LIGHT.map((x) => {
              const on = x === light;
              return (
                <Pressable
                  key={x}
                  onPress={() => setLight(x)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  style={[s.segItem, on && { backgroundColor: C.raised }]}
                >
                  <Text
                    style={[
                      s.segText,
                      on && {
                        color: C.ink,
                        fontFamily: "IBMPlexSans_500Medium",
                      },
                    ]}
                  >
                    {x}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { height: 320, justifyContent: "space-between", overflow: "hidden" },
  heroImg: {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
  },
  mark: { width: 72, height: 72, alignSelf: "center", marginTop: 44 },
  heroText: { paddingHorizontal: 24, paddingBottom: 4 },
  kicker: { fontFamily: "IBMPlexSans_500Medium", fontSize: 14, color: C.gold },
  title: {
    fontFamily: "IBMPlexSans_600SemiBold",
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.9,
    color: C.ink,
    marginTop: 8,
  },
  body: { paddingHorizontal: 24, paddingTop: 12, gap: 24 },
  subtitle: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 17,
    lineHeight: 25,
    color: C.sub,
  },
  label: { fontFamily: "IBMPlexSans_500Medium", fontSize: 14, color: C.sub },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: C.border,
    justifyContent: "center",
  },
  chipText: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 15,
    color: C.ink,
  },
  segment: {
    flexDirection: "row",
    gap: 4,
    padding: 4,
    backgroundColor: C.field,
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: 12,
  },
  segItem: {
    flex: 1,
    minHeight: 44,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  segText: { fontFamily: "IBMPlexSans_400Regular", fontSize: 15, color: C.sub },
});
