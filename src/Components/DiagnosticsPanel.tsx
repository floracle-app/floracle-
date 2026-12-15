// Combined Diagnostics submodule combining Kindwise leaf photo diagnosis (`ClinicCard`)
// and Kaggle sensor stress/disease screening (`PlantHealthCard`) for one vessel.
import { View } from "react-native";
import ClinicCard from "./ClinicCard";
import PlantHealthCard from "./PlantHealthCard";

export default function DiagnosticsPanel({
  localId,
  serverId,
  refreshKey = 0,
}: {
  localId: string;
  serverId?: string;
  refreshKey?: number;
}) {
  return (
    <View>
      <ClinicCard localId={localId} serverId={serverId} />
      {serverId ? <PlantHealthCard vesselId={serverId} refreshKey={refreshKey} /> : null}
    </View>
  );
}
