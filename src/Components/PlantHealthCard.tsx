import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { diagnosePlant, fetchHealthCheck } from "../services/advisor";
import type { PlantDiagnosis } from "../types/api";
import { alpha, D, F, R, SHADOW } from "./dashTheme";

const SYMPTOMS = [
  { label: "Yellow leaves", value: "Yellowing leaves" },
  { label: "Wilting / Droop", value: "Leaves are drooping and wilting" },
  { label: "Spots / Mildew", value: "Dark leaf spots or white powdery mildew" },
  { label: "Brown tips / Pests", value: "Brown crispy leaf tips and webbing" },
];

const URGENCY_LOOK: Record<string, { label: string; dot: string; text: string }> = {
  LOW: { label: "Healthy", dot: D.green, text: D.greenText },
  MODERATE: { label: "Moderate risk", dot: D.orange, text: D.orangeText },
  HIGH: { label: "High risk", dot: D.red, text: D.redText },
  CRITICAL: { label: "Critical", dot: D.red, text: D.redText },
};

export default function PlantHealthCard({
  vesselId,
  refreshKey = 0,
}: {
  vesselId: string;
  refreshKey?: number;
}) {
  const [selected, setSelected] = useState<string>("");
  const [diagnosis, setDiagnosis] = useState<PlantDiagnosis | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setDiagnosis(await fetchHealthCheck(vesselId));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Health check unavailable");
    } finally {
      setLoading(false);
    }
  }, [vesselId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const runCheck = useCallback(async () => {
    setRunning(true);
    setError(null);
    try {
      setDiagnosis(await diagnosePlant(vesselId, selected));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not run diagnosis");
    } finally {
      setRunning(false);
    }
  }, [vesselId, selected]);

  const look = URGENCY_LOOK[diagnosis?.urgency ?? "LOW"] ?? URGENCY_LOOK.LOW;
  const ml = diagnosis?.disease_ml_assessment;
  const topCondition = ml?.probable_conditions?.[0];

  return (
    <View style={s.card}>
      <View style={s.head}>
        <View style={s.headLeft}>
          <Ionicons name="analytics-outline" size={16} color={D.primary} />
          <Text style={s.label} numberOfLines={1}>
            SENSOR DISEASE & STRESS ML
          </Text>
        </View>
        <View style={s.headRight}>
          <View style={[s.dot, { backgroundColor: look.dot }]} />
          <Text style={[s.status, { color: look.text }]} numberOfLines={1}>
            {look.label}
          </Text>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginVertical: 14 }} color={D.sub} />
      ) : diagnosis ? (
        <View style={{ marginTop: 8 }}>
          <Text style={s.diagnosisText}>{diagnosis.diagnosis}</Text>
          {ml ? (
            <Text style={s.meta}>
              Disease risk: {ml.disease_risk_score_pct}% · Stress model:{" "}
              {ml.kaggle_stress_ml?.predicted_status ?? "Analyzed"}
            </Text>
          ) : null}
          {topCondition ? (
            <>
              <Text style={[s.meta, { marginTop: 4, color: D.primary }]}>
                Likely risk: {topCondition.condition} ({Math.round(topCondition.probability * 100)}%)
              </Text>
              <Text style={[s.meta, { marginTop: 4, color: D.ink }]}>
                Reaction pattern: {topCondition.expected_sensor_reaction}
              </Text>
            </>
          ) : null}
          {diagnosis.action_items && diagnosis.action_items.length > 0 ? (
            <Text style={[s.meta, { marginTop: 4 }]}>
              Tip: {diagnosis.action_items[0]}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View style={s.chips}>
        {SYMPTOMS.map((sym) => {
          const active = selected === sym.value;
          return (
            <Pressable
              key={sym.label}
              onPress={() => setSelected(active ? "" : sym.value)}
              accessibilityRole="button"
              style={[s.chip, active && s.chipActive]}
            >
              <Text style={[s.chipText, active && s.chipTextActive]}>
                {sym.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        onPress={runCheck}
        disabled={running}
        accessibilityRole="button"
        accessibilityLabel="Analyze sensor telemetry and symptoms for plant diseases"
        style={({ pressed }) => [s.btn, pressed && { opacity: 0.75 }]}
      >
        {running ? (
          <ActivityIndicator size="small" color={D.primary} />
        ) : (
          <Text style={s.btnText}>
            {selected ? "Analyze Selected Symptom" : "Refresh Sensor Screening"}
          </Text>
        )}
      </Pressable>

      {error ? (
        <Text style={[s.meta, { color: D.redText, marginTop: 8 }]}>{error}</Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 20,
    backgroundColor: D.card,
    borderRadius: R.card,
    ...SHADOW,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 28,
    gap: 8,
  },
  headLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  headRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  label: {
    fontFamily: F.s,
    fontSize: 13,
    letterSpacing: 0.9,
    color: D.sub,
  },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  status: { fontFamily: F.s, fontSize: 12.5 },
  diagnosisText: {
    fontFamily: F.d,
    fontSize: 16,
    lineHeight: 22,
    color: D.ink,
  },
  meta: {
    fontFamily: F.r,
    fontSize: 13.5,
    lineHeight: 19,
    color: D.sub,
    marginTop: 4,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 12,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: D.hair,
    backgroundColor: D.raised,
  },
  chipActive: {
    borderColor: alpha(D.primary, 0.5),
    backgroundColor: D.mustardSoft,
  },
  chipText: {
    fontFamily: F.r,
    fontSize: 12,
    color: D.sub,
  },
  chipTextActive: {
    fontFamily: F.s,
    color: D.primary,
  },
  btn: {
    marginTop: 14,
    height: 44,
    borderRadius: R.pill,
    backgroundColor: D.mustardSoft,
    borderWidth: 1,
    borderColor: alpha(D.primary, 0.4),
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: {
    fontFamily: F.d,
    fontSize: 15,
    color: D.primary,
  },
});
