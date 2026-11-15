import { router } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import GlassSegment from "../../Components/GlassSegment";
import SensorPairRow from "../../Components/SensorPairRow";
import SoftField from "../../Components/SoftField";
import { D, F } from "../../Components/dashTheme";
import { StepArt, StepNav } from "../../Components/StepTop";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import WizardFooter from "../../Components/WizardFooter";
import { useWizard } from "../../Components/WizardContext";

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
const SIZE_OPTIONS = SIZES.map((x) => ({
  key: x.key,
  label: x.label,
  a11y: `${x.label}. ${x.hint}`,
}));

export default function VesselStep() {
  const { data, setData } = useWizard();
  const [name, setName] = useState(data.vesselName ?? "");
  const [size, setSize] = useState<PotSize>(data.vesselSize ?? "medium");

  const next = useCallback(() => {
    setData({ vesselName: name.trim(), vesselSize: size });
    router.push("/setup/search");
  }, [name, size]);

  const { bottom } = useSafeAreaInsets();
  const current = SIZES.find((x) => x.key === size)!;

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ flexGrow: 1 }}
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

        <SoftField
          label="Vessel name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Birdie"
          autoCapitalize="words"
          returnKeyType="done"
        />

        <View style={{ gap: 8 }}>
          <Text style={s.label}>Pot size</Text>
          <GlassSegment
            id="sizeDrop"
            options={SIZE_OPTIONS}
            value={size}
            onChange={setSize}
          />
          <Text style={s.hint}>{current.hint}</Text>
        </View>

        <SensorPairRow kind="vessel" sensorId={data.vesselSensorId} />
      </View>

      {/* Footer: the last item in the scroll content, so it can never cover the form.
          The spacer pushes it to the bottom of the screen when the form is short. */}
      <View style={s.spacer} />
      <WizardFooter
        index={1}
        label="Add vessel"
        onPress={next}
        disabled={!name.trim()}
        bottomInset={bottom}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 10, gap: 24 },
  spacer: { flexGrow: 1, minHeight: 24 },
  subtitle: { fontFamily: F.r, fontSize: 17, lineHeight: 25, color: D.sub },
  label: { fontFamily: F.s, fontSize: 14, color: D.sub },
  hint: { fontFamily: F.r, fontSize: 13, color: D.sub },
  kicker: { fontFamily: F.s, fontSize: 14, color: D.primary, marginTop: 16 },
  title: { fontFamily: F.x, fontSize: 32, lineHeight: 37, letterSpacing: -0.6, color: D.ink, marginTop: 6 },
});
