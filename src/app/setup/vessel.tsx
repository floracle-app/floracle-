import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import FormField from "../../Components/FormField";
import { C } from "../../Components/StepHero";
import { StepArt, StepNav } from "../../Components/StepTop";
import { useWizard, useWizardFooter } from "../../Components/WizardContext";

const SIZES = [
  { key: "small", label: "Small", hint: 'Under 6" across. Dries out fast.' },
  { key: "medium", label: "Medium", hint: '6–10" across. Most houseplants.' },
  {
    key: "large",
    label: "Large",
    hint: 'Over 10" across. Holds water longer.',
  },
] as const;

type PotSize = (typeof SIZES)[number]["key"];

export default function VesselStep() {
  const { data, setData } = useWizard();
  const [name, setName] = useState(data.vesselName ?? "");
  const [size, setSize] = useState<PotSize>(data.vesselSize ?? "medium");

  const next = useCallback(() => {
    setData({ vesselName: name.trim(), vesselSize: size });
    router.push("/setup/search");
  }, [name, size]);

  useWizardFooter({
    label: "Add vessel",
    onPress: next,
    disabled: !name.trim(),
  });

  const current = SIZES.find((x) => x.key === size)!;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ paddingBottom: 24 }}
      keyboardShouldPersistTaps="handled"
    >
      <StepNav />
      <View style={{ paddingHorizontal: 24, marginTop: 12 }}>
        <StepArt
          source={require("../../../assets/images/pink_pots.png")}
          height={150}
          shadowWidth={260}
          label="A set of plant pots"
        />
        <Text style={s.kicker}>Step 2 of 4</Text>
        <Text style={s.title} accessibilityRole="header">
          Add a vessel
        </Text>
      </View>

      <View style={s.body}>
        <Text style={s.subtitle}>
          A vessel is the pot your plant lives in. Give it a name you'll
          recognize.
        </Text>

        <FormField
          label="Vessel name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Birdie"
          autoCapitalize="words"
          returnKeyType="done"
        />

        <View style={{ gap: 8, marginTop: -20 }}>
          <Text style={s.label}>Pot size</Text>
          <View style={s.segment} accessibilityRole="radiogroup">
            {SIZES.map((x) => {
              const on = x.key === size;
              return (
                <Pressable
                  key={x.key}
                  onPress={() => setSize(x.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${x.label}. ${x.hint}`}
                  style={[s.segItem, on && s.segItemOn]}
                >
                  <Text style={[s.segText, on && s.segTextOn]}>{x.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={s.hint}>{current.hint}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 10, gap: 24 },
  subtitle: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 17,
    lineHeight: 25,
    color: C.sub,
  },
  label: {
    fontFamily: "IBMPlexSans_500Medium",
    fontSize: 14,
    color: C.sub,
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
  segItemOn: { backgroundColor: "rgba(214,176,92,0.18)" },
  segText: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 15,
    color: C.sub,
  },
  segTextOn: { fontFamily: "IBMPlexSans_500Medium", color: C.gold },
  hint: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 13,
    color: C.sub,
  },
  kicker: {
    fontFamily: "IBMPlexSans_500Medium",
    fontSize: 14,
    color: C.gold,
    marginTop: 16,
  },
  title: {
    fontFamily: "IBMPlexSans_600SemiBold",
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.9,
    color: C.ink,
    marginTop: 8,
  },
});
