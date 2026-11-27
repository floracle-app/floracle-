import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { WateringPrediction } from "../types/api";
import { D, F, R, SHADOW } from "./dashTheme";
import { useWateringPrediction } from "./useWateringPrediction";

type Look = { label: string; dot: string; text: string };

const LOOK: Record<string, Look> = {
  OPTIMAL: { label: "On track", dot: D.green, text: D.greenText },
  WATER_SOON: { label: "Water soon", dot: D.orange, text: D.orangeText },
  NEEDS_WATER_NOW: { label: "Water now", dot: D.red, text: D.redText },
};
const lookFor = (status: string): Look => LOOK[status] ?? LOOK.OPTIMAL;

/** Small label for the dashboard plant circles (used once the dashboard is wired up). */
export function predictionPill(p: WateringPrediction): {
  text: string;
  color: string;
} {
  if (p.status === "NEEDS_WATER_NOW")
    return { text: "Water now", color: D.redText };
  const text =
    p.daysRemaining <= 0 ? "Water today" : `Water in ${p.daysRemaining}d`;
  return { text, color: p.status === "WATER_SOON" ? D.orangeText : D.sub };
}

function formatDate(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
      });
}

// vesselId is the backend id (serverId).
export default function WateringCard({ vesselId }: { vesselId: string }) {
  const { prediction, loading, recalculating, error, recalculate } =
    useWateringPrediction(vesselId);
  const look = prediction ? lookFor(prediction.status) : null;

  return (
    <View style={s.card}>
      <View style={s.head}>
        <View style={s.headLeft}>
          <Ionicons name="calendar-outline" size={15} color={D.water} />
          <Text style={s.label} numberOfLines={1}>
            NEXT WATERING
          </Text>
        </View>
        <View style={s.headRight}>
          {look ? (
            <>
              <View style={[s.dot, { backgroundColor: look.dot }]} />
              <Text style={[s.status, { color: look.text }]} numberOfLines={1}>
                {look.label}
              </Text>
            </>
          ) : null}
          <Pressable
            onPress={recalculate}
            disabled={recalculating}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Recalculate watering prediction"
            style={({ pressed }) => [s.refresh, pressed && { opacity: 0.6 }]}
          >
            {recalculating ? (
              <ActivityIndicator size="small" color={D.sub} />
            ) : (
              <Ionicons name="refresh-outline" size={18} color={D.ink} />
            )}
          </Pressable>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginVertical: 18 }} color={D.sub} />
      ) : prediction ? (
        <>
          <Text style={s.date}>{formatDate(prediction.predictedDate)}</Text>
          <Text style={s.sub}>
            {prediction.daysRemaining <= 0
              ? "Due now"
              : `In about ${prediction.daysRemaining} day${prediction.daysRemaining === 1 ? "" : "s"}`}
            {" · "}
            {Math.round(prediction.confidence * 100)}% confidence
          </Text>
        </>
      ) : (
        <Text style={[s.sub, { marginTop: 12 }]}>
          No prediction yet. Tap the refresh icon to calculate one.
        </Text>
      )}

      {error ? (
        <Text style={[s.sub, { color: D.redText, marginTop: 8 }]}>{error}</Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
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
    flexShrink: 0,
  },
  label: {
    fontFamily: F.s,
    fontSize: 11,
    letterSpacing: 0.9,
    color: D.sub,
  },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  status: { fontFamily: F.s, fontSize: 12.5 },
  refresh: {
    width: 28,
    height: 28,
    marginLeft: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  date: {
    fontFamily: F.d,
    fontSize: 22,
    lineHeight: 28,
    color: D.ink,
    marginTop: 8,
  },
  sub: { fontFamily: F.r, fontSize: 13, lineHeight: 19, color: D.sub },
});
