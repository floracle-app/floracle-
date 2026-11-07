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
import SensorPairRow from "../../Components/SensorPairRow";
import SoftField from "../../Components/SoftField";
import { D, F, R } from "../../Components/dashTheme";
import { useWizard, useWizardFooter } from "../../Components/WizardContext";
import { findZone, useZones } from "../../store/garden";

const SUGGESTIONS = ["Bedroom", "Kitchen", "Office"];
const LIGHT = ["Low", "Medium", "Bright"] as const;
type Light = (typeof LIGHT)[number];

export default function ZoneStep() {
  const { userId } = useLocalSearchParams<{ userId?: string }>();
  const { data, setData } = useWizard();
  const existingZones = useZones();
  const isFirstZone = existingZones.length === 0;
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
      style={{ flex: 1 }}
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
          colors={["#15171AB3", "#15171A00", "#15171A00", "#15171AD9", D.bg]}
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
            {isFirstZone ? "Create your first zone" : "Add a new zone"}
          </Text>
        </View>
      </View>

      <View style={s.body}>
        <Text style={s.subtitle}>
          {isFirstZone
            ? "Plants in the same zone share its light and air readings."
            : "Name the room or area where this plant will live."}
        </Text>

        <View style={{ gap: 12 }}>
          <SoftField
            label="Zone name"
            value={name}
            onChangeText={setName}
            placeholder="Living room"
            autoCapitalize="words"
            returnKeyType="done"
          />
          <View style={s.chips}>
            {SUGGESTIONS.map((x) => {
              const on = name === x;
              return (
                <Pressable
                  key={x}
                  onPress={() => setName(x)}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.chip, (pressed || on) && s.chipOn]}
                >
                  <Text style={[s.chipText, on && { color: D.primary }]}>{x}</Text>
                </Pressable>
              );
            })}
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
                  style={[s.segItem, on && s.segItemOn]}
                >
                  <Text style={[s.segText, on && s.segTextOn]}>{x}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {!findZone(name)?.sensorId && (
          <SensorPairRow kind="zone" sensorId={data.zoneSensorId} />
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { height: 320, justifyContent: "space-between", overflow: "hidden", borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  heroImg: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" },
  mark: { width: 72, height: 72, alignSelf: "center", marginTop: 44 },
  heroText: { paddingHorizontal: 24, paddingBottom: 12 },
  kicker: { fontFamily: F.s, fontSize: 14, color: D.primary },
  title: { fontFamily: F.x, fontSize: 32, lineHeight: 37, letterSpacing: -0.6, color: D.ink, marginTop: 6 },
  body: { paddingHorizontal: 24, paddingTop: 16, gap: 24 },
  subtitle: { fontFamily: F.r, fontSize: 17, lineHeight: 25, color: D.sub },
  label: { fontFamily: F.s, fontSize: 14, color: D.sub },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 18, borderRadius: R.pill, backgroundColor: D.card, borderWidth: 2, borderColor: "transparent", justifyContent: "center" },
  chipOn: { backgroundColor: D.sageSoft, borderColor: D.primary },
  chipText: { fontFamily: F.m, fontSize: 15, color: D.ink },
  segment: { flexDirection: "row", gap: 4, padding: 4, backgroundColor: D.raised, borderRadius: R.pill },
  segItem: { flex: 1, minHeight: 46, borderRadius: R.pill, alignItems: "center", justifyContent: "center" },
  segItemOn: { backgroundColor: D.primary },
  segText: { fontFamily: F.m, fontSize: 15, color: D.sub },
  segTextOn: { fontFamily: F.d, color: D.onPrimary },
});
