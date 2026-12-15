// Health home for one pot: how it's doing, its live readings, and the button that starts a
// photo check. Opening this screen never sends a health check.
import { Ionicons } from "@expo/vector-icons";
import { type Href, router, useLocalSearchParams } from "expo-router";
import { Image, StyleSheet, Text, View } from "react-native";
import { getCurrentTempUnit } from "../../../auth";
import { D, F, R, SHADOW } from "../../../Components/dashTheme";
import { useReadings } from "../../../Components/useReadings";
import { daysAgo, homeStatus } from "../../../health/healthResult";
import { useHealthHistory } from "../../../health/healthStore";
import {
  h,
  HealthPage,
  PrimaryButton,
  SPROUT_HEALTH_POSES,
  SproutArt,
  TextLink,
  useHealthVessel,
} from "../../../health/HealthUI";

type IconName = keyof typeof Ionicons.glyphMap;

const STATUS = {
  good: { title: "Looking good", dot: D.green, pose: SPROUT_HEALTH_POSES.home },
  attention: { title: "Needs attention", dot: D.orange, pose: SPROUT_HEALTH_POSES.sick },
  none: { title: "No checks yet", dot: D.faint, pose: SPROUT_HEALTH_POSES.home },
} as const;

// One live reading as a small tile, in the reading's own colour (as on the plant screen).
function Live({ icon, color, label, value }: { icon: IconName; color: string; label: string; value: string }) {
  return (
    <View style={st.live}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={st.liveValue}>{value}</Text>
      <Text style={st.liveLabel}>{label}</Text>
    </View>
  );
}

export default function HealthHome() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { zone, vessel, name } = useHealthVessel(id);
  const { entries } = useHealthHistory(vessel?.serverId);
  const { cur } = useReadings({ vesselSensorId: vessel?.sensorId, zoneSensorId: zone?.sensorId });

  if (!vessel || !zone) {
    return (
      <HealthPage icon="chevron-back">
        <Text style={[h.title, { marginTop: 24 }]}>Plant not found</Text>
        <Text style={h.sub}>Go back to the dashboard and pick it again.</Text>
      </HealthPage>
    );
  }

  const status = homeStatus(entries);
  const look = STATUS[status.status];
  const unit = getCurrentTempUnit();

  // Only the readings the plant screen already shows.
  const live: { icon: IconName; color: string; label: string; value: string }[] = [];
  if (cur?.soil != null) live.push({ icon: "water", color: D.water, label: "Soil", value: `${Math.round(cur.soil)}%` });
  if (cur?.temp != null)
    live.push({
      icon: "thermometer",
      color: D.heat,
      label: "Temp",
      value: unit === "F" ? `${Math.round((cur.temp * 9) / 5 + 32)}°F` : `${Math.round(cur.temp)}°C`,
    });
  if (cur?.humidity != null)
    live.push({ icon: "cloud", color: D.air, label: "Humidity", value: `${Math.round(cur.humidity)}%` });
  if (cur?.lux != null)
    live.push({
      icon: "sunny",
      color: D.sun,
      label: "Light",
      value: cur.lux >= 1000 ? `${(cur.lux / 1000).toFixed(1)}k lux` : `${Math.round(cur.lux)} lux`,
    });

  const canCheck = !!vessel.serverId;

  return (
    <HealthPage icon="chevron-back" center>
      {/* Header: photo, name, zone */}
      <View style={st.header}>
        {vessel.photoUrl ? (
          <Image source={{ uri: vessel.photoUrl }} style={st.photo} accessibilityIgnoresInvertColors />
        ) : (
          <View style={[st.photo, st.photoEmpty]}>
            <Ionicons name="leaf-outline" size={28} color={D.faint} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={st.kicker}>Plant health</Text>
          <Text style={st.name} numberOfLines={1} accessibilityRole="header">
            {name}
          </Text>
          <Text style={h.rowSub} numberOfLines={1}>
            {vessel.plantName} · {zone.name}
          </Text>
        </View>
      </View>

      {/* Status, with Sprout peeking over the card's right edge */}
      <View style={{ marginTop: 28 }}>
        <View style={st.status}>
          <View style={st.statusHead}>
            <View style={[h.dot, { marginTop: 0, backgroundColor: look.dot }]} />
            <Text style={st.statusTitle}>{look.title}</Text>
          </View>
          {status.issue ? <Text style={st.statusIssue}>{status.issue}</Text> : null}
          <Text style={h.rowSub}>
            {status.lastAt != null
              ? `Last checked ${daysAgo(status.lastAt)}`
              : "Take a photo to check for pests and disease"}
          </Text>
        </View>
        <View style={st.sprout} pointerEvents="none">
          <SproutArt pose={look.pose} height={128} />
        </View>
      </View>

      {/* Live readings */}
      <Text style={h.section}>Live Sensors</Text>
      {live.length ? (
        <View style={st.liveRow}>
          {live.map((l) => (
            <Live key={l.label} {...l} />
          ))}
        </View>
      ) : (
        <Text style={h.rowSub}>
          {vessel.sensorId || zone.sensorId ? "Waiting for the sensors to report" : "No sensors paired with this plant"}
        </Text>
      )}

      <PrimaryButton
        label="Check health with a photo"
        icon="camera"
        onPress={() => router.push(`/health/${vessel.id}/check` as Href)}
        disabled={!canCheck}
        style={{ marginTop: 32, height: 60 }}
      />
      {!canCheck && (
        <Text style={[h.fine, { textAlign: "center", marginTop: 8 }]}>
          This plant isn't saved to the server yet, so it can't be checked.
        </Text>
      )}
      <View style={{ marginTop: 16 }}>
        <TextLink label="See health history" onPress={() => router.push(`/health/${vessel.id}/history` as Href)} />
      </View>
    </HealthPage>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 20 },
  photo: { width: 72, height: 72, borderRadius: 36, backgroundColor: D.raised, borderWidth: 2, borderColor: D.primary },
  photoEmpty: { alignItems: "center", justifyContent: "center" },
  kicker: { fontFamily: F.s, fontSize: 14, color: D.primary },
  name: { fontFamily: F.x, fontSize: 28, lineHeight: 34, color: D.ink },
  // Room on the right for Sprout
  status: { padding: 20, paddingRight: 104, borderRadius: R.card, backgroundColor: D.card, ...SHADOW },
  statusHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  statusTitle: { fontFamily: F.x, fontSize: 22, color: D.ink },
  statusIssue: { fontFamily: F.s, fontSize: 16, color: D.orangeText, marginTop: 4 },
  // Above the card: on Android the card's elevation would otherwise draw over it.
  sprout: { position: "absolute", right: -12, bottom: -12, zIndex: 1, elevation: 6 },
  liveRow: { flexDirection: "row", gap: 8 },
  live: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    paddingVertical: 14,
    borderRadius: R.tile,
    backgroundColor: D.card,
    borderWidth: 1,
    borderColor: D.hair,
  },
  liveValue: { fontFamily: F.s, fontSize: 15, color: D.ink, fontVariant: ["tabular-nums"] },
  liveLabel: { fontFamily: F.r, fontSize: 12, color: D.sub },
});
