import { Text, View } from "react-native";
import { D, F } from "../../Components/dashTheme";

export default function Discover() {
  return (
    <View style={{ flex: 1, backgroundColor: D.bg, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: F.m, fontSize: 17, color: D.sub }}>Discover (coming soon)</Text>
    </View>
  );
}
