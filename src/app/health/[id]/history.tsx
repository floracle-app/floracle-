// The pot's past health checks, from this phone's storage. An issue opens its plan.
import { type Href, router, useLocalSearchParams } from "expo-router";
import { Text } from "react-native";
import { useHealthHistory } from "../../../health/healthStore";
import { h, HealthPage, HistoryTimeline, useHealthVessel } from "../../../health/HealthUI";

export default function HealthHistory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { vessel, name } = useHealthVessel(id);
  const { entries, loaded } = useHealthHistory(vessel?.serverId);
  return (
    <HealthPage icon="chevron-back">
      <Text style={[h.title, { marginTop: 20 }]} accessibilityRole="header">
        Health history
      </Text>
      <Text style={[h.sub, { marginBottom: 24 }]}>{name}</Text>
      {loaded ? (
        <HistoryTimeline
          entries={entries}
          onOpen={(e) => vessel && router.push(`/health/${vessel.id}/plan?entry=${e.id}` as Href)}
        />
      ) : null}
    </HealthPage>
  );
}
