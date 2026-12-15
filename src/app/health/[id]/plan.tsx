// Screen 7: the treatment plan for one past check, as a checklist saved on this phone,
// with a "check again" reminder and the pot's health history.
import { Ionicons } from "@expo/vector-icons";
import { type Href, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { D, F, R } from "../../../Components/dashTheme";
import { loadChecked, saveChecked, useHealthHistory } from "../../../health/healthStore";
import {
  Card,
  h,
  HealthPage,
  HistoryTimeline,
  ReminderCard,
  SPROUT_HEALTH_POSES,
  SproutArt,
  useHealthVessel,
} from "../../../health/HealthUI";

function Step({ text, done, onToggle }: { text: string; done: boolean; onToggle: () => void }) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      style={({ pressed }) => [st.step, pressed && { backgroundColor: D.raised }]}
    >
      <Ionicons
        name={done ? "checkmark-circle" : "ellipse-outline"}
        size={24}
        color={done ? D.primary : D.faint}
      />
      <Text style={[h.body, { flex: 1 }, done && st.stepDone]}>{text}</Text>
    </Pressable>
  );
}

export default function HealthPlan() {
  const { id, entry: entryId } = useLocalSearchParams<{ id: string; entry?: string }>();
  const { vessel, name } = useHealthVessel(id);
  const { entries, loaded } = useHealthHistory(vessel?.serverId);
  const entry = entries.find((e) => e.id === entryId) ?? null;
  const [checked, setChecked] = useState<string[]>([]);
  const [showChemical, setShowChemical] = useState(false);

  useEffect(() => {
    if (entryId) loadChecked(entryId).then(setChecked);
  }, [entryId]);

  const toggle = (key: string) => {
    const next = checked.includes(key) ? checked.filter((k) => k !== key) : [...checked, key];
    setChecked(next);
    if (entryId) saveChecked(entryId, next);
  };

  const plan = entry?.plan;
  const total = (plan?.biological.length ?? 0) + (plan?.prevention.length ?? 0);
  const done = checked.length;

  return (
    <HealthPage icon="chevron-back">
      <View style={st.head}>
        <View style={{ flex: 1 }}>
          <Text style={st.kicker}>Treatment plan</Text>
          <Text style={h.title} accessibilityRole="header">
            {name}'s plan
          </Text>
          {entry?.title ? <Text style={h.sub}>For {entry.title.toLowerCase()}</Text> : null}
        </View>
        <SproutArt pose={SPROUT_HEALTH_POSES.doctor} height={112} style={{ marginRight: -8 }} />
      </View>

      {!loaded ? null : plan && total ? (
        <>
          <Text style={[h.fine, { marginTop: 16 }]}>
            {done} of {total} done
          </Text>
          {plan.biological.length ? (
            <>
              <Text style={h.section}>Treat it</Text>
              <Card style={st.list}>
                {plan.biological.map((t, i) => (
                  <Step key={`b${i}`} text={t} done={checked.includes(`b${i}`)} onToggle={() => toggle(`b${i}`)} />
                ))}
              </Card>
            </>
          ) : null}
          {plan.prevention.length ? (
            <>
              <Text style={h.section}>Keep it from coming back</Text>
              <Card style={st.list}>
                {plan.prevention.map((t, i) => (
                  <Step key={`p${i}`} text={t} done={checked.includes(`p${i}`)} onToggle={() => toggle(`p${i}`)} />
                ))}
              </Card>
            </>
          ) : null}
          {plan.chemical.length ? (
            <Card style={{ marginTop: 12 }}>
              <Pressable
                onPress={() => setShowChemical((v) => !v)}
                accessibilityRole="button"
                accessibilityState={{ expanded: showChemical }}
                style={st.collapseHead}
              >
                <Text style={[h.cardTitle, { marginBottom: 0, flex: 1 }]}>Chemical options</Text>
                <Ionicons name={showChemical ? "chevron-up" : "chevron-down"} size={18} color={D.sub} />
              </Pressable>
              {showChemical && (
                <View style={{ marginTop: 12, gap: 10 }}>
                  <Text style={st.warn}>Follow the product label.</Text>
                  {plan.chemical.map((t, i) => (
                    <View key={`c${i}`} style={st.bullet}>
                      <View style={[h.dot, { backgroundColor: D.faint }]} />
                      <Text style={[h.body, { flex: 1 }]}>{t}</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          ) : null}
        </>
      ) : (
        <Card style={{ marginTop: 20 }}>
          <Text style={h.body}>There's no plan for this check.</Text>
        </Card>
      )}

      <View style={{ marginTop: 24 }}>
        <ReminderCard vesselId={vessel?.serverId} kind="plan" plantName={name} switchLabel="Remind me" />
      </View>

      <Text style={h.section}>Health history</Text>
      <HistoryTimeline
        entries={entries}
        onOpen={(e) => e.id !== entryId && vessel && router.replace(`/health/${vessel.id}/plan?entry=${e.id}` as Href)}
      />
    </HealthPage>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "flex-end", marginTop: 20 },
  kicker: { fontFamily: F.s, fontSize: 14, color: D.primary, marginBottom: 2 },
  list: { padding: 4 },
  step: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 12, borderRadius: R.tile - 4 },
  stepDone: { color: D.sub, textDecorationLine: "line-through" },
  collapseHead: { flexDirection: "row", alignItems: "center" },
  warn: { fontFamily: F.s, fontSize: 14, color: D.orangeText },
  bullet: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
});
