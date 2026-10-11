import { router } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import FormField from "../../Components/FormField";
import StepHero, { C } from "../../Components/StepHero";
import { useWizard, useWizardFooter } from "../../Components/WizardContext";

export default function VesselStep() {
  const { data, setData } = useWizard();
  const [name, setName] = useState(data.vesselName ?? "");

  const next = useCallback(() => {
    setData({ vesselName: name.trim() });
    router.push("/setup/search");
  }, [name]);

  useWizardFooter({
    label: "Add vessel",
    onPress: next,
    disabled: !name.trim(),
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ paddingBottom: 24 }}
      keyboardShouldPersistTaps="handled"
    >
      <StepHero
        step={2}
        title="Add a vessel"
        image={require("../../../assets/images/pink_pots.png")}
        imageLabel="Empty plant pots"
      />
      <View style={s.body}>
        <Text style={s.subtitle}>
          A vessel is the pot your sensor sits in. Give it a name you'll
          recognise.
        </Text>
        <FormField
          label="Vessel name"
          value={name}
          onChangeText={setName}
          placeholder="Birdie"
          autoCapitalize="words"
          returnKeyType="done"
        />
        <View style={s.zoneRow}>
          <Text style={s.zoneLabel}>Zone</Text>
          <Text style={s.zoneValue}>{data.zoneName}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 12, gap: 24 },
  subtitle: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 17,
    lineHeight: 25,
    color: C.sub,
  },
  zoneRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: C.field,
  },
  zoneLabel: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 15,
    color: C.sub,
  },
  zoneValue: {
    fontFamily: "IBMPlexSans_500Medium",
    fontSize: 15,
    color: C.ink,
  },
});
