import { useCallback } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { C } from "../../Components/StepHero";
import { useWizard, useWizardFooter } from "../../Components/WizardContext";

export default function ConfirmStep() {
  const { data } = useWizard();
  const p = data.plant;

  const finish = useCallback(async () => {
    // Later: POST /zones, POST /vessels { nickname, zone_id, plant_id: p.id }
    console.log("Finish setup", {
      zoneName: data.zoneName,
      vesselName: data.vesselName,
      plant: p,
    });
  }, [p]);

  useWizardFooter({ label: "Go to dashboard", onPress: finish, disabled: !p });

  if (!p) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  const ranges = [
    {
      label: "Soil moisture",
      value: `${p.min_soil_moist}–${p.max_soil_moist}%`,
    },
    { label: "Temperature", value: `${p.min_temp}–${p.max_temp}°C` },
    {
      label: "Light",
      value: `${Math.round(p.min_light_lux / 1000)}k–${Math.round(p.max_light_lux / 1000)}k lux`,
    },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={s.body}
    >
      <Text style={s.kicker}>Step 4 of 4</Text>
      <Text style={s.title} accessibilityRole="header">
        {data.vesselName} is ready
      </Text>
      <Text style={s.subtitle}>
        {p.common_name} in {data.zoneName}. These are the ranges Floracle will
        watch for.
      </Text>

      <View style={s.card}>
        <Text style={s.common}>{p.common_name}</Text>
        <Text style={s.latin}>{p.species}</Text>
        <View style={s.ranges}>
          {ranges.map((r, i) => (
            <View key={r.label} style={[s.rangeRow, i > 0 && s.rowDivider]}>
              <Text style={s.rangeLabel}>{r.label}</Text>
              <Text style={s.rangeValue}>{r.value}</Text>
            </View>
          ))}
        </View>
      </View>

      <Text style={s.note}>
        You can change these later from the plant's page.
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 120, paddingBottom: 24 },
  kicker: { fontFamily: "IBMPlexSans_500Medium", fontSize: 14, color: C.gold },
  title: {
    fontFamily: "IBMPlexSans_600SemiBold",
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.9,
    color: C.ink,
    marginTop: 8,
  },
  subtitle: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 17,
    lineHeight: 25,
    color: C.sub,
    marginTop: 12,
  },
  card: {
    marginTop: 28,
    padding: 20,
    borderRadius: 16,
    backgroundColor: C.field,
  },
  common: { fontFamily: "IBMPlexSans_600SemiBold", fontSize: 20, color: C.ink },
  latin: {
    fontFamily: "IBMPlexSans_400Regular",
    fontStyle: "italic",
    fontSize: 15,
    color: C.sub,
    marginTop: 2,
  },
  ranges: { marginTop: 16 },
  rangeRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
  },
  rangeLabel: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 15,
    color: C.sub,
  },
  rangeValue: {
    fontFamily: "IBMPlexSans_500Medium",
    fontSize: 15,
    color: C.ink,
    fontVariant: ["tabular-nums"],
  },
  note: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 14,
    color: C.sub,
    marginTop: 16,
  },
});
