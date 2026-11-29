import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { getCurrentUserId } from "../../auth";
import { getApiUrl } from "../../config";
import { D, F, R, SHADOW } from "../../Components/dashTheme";
import { StepNav } from "../../Components/StepTop";
import { useWizard } from "../../Components/WizardContext";
import WizardFooter from "../../Components/WizardFooter";
import {
  addToGarden,
  clearPendingZone,
  findZone,
  getPendingZone,
} from "../../store/garden";

// true  = skip the backend, just log what WOULD be saved (flow still works)
// false = really POST the zone, and the vessel when the backend can take it.
const USE_MOCK = false;

// The backend's /api/vessels/create accepts a vessel without a sensorId (since
// floracle-api 6540228). Set to false against an older backend: a vessel with no
// paired soil sensor then stays on this phone only.
const SENSORLESS_ON_BACKEND = true;

// Photo credits are hidden for the demo. Set to true before launch:
// CC BY photos legally require attribution.
const SHOW_PHOTO_CREDIT = false;

// Pot diameter in inches (backend `vesselSize` is an Integer; user setting default unit is "in").
const SIZE_IN = { small: 4, medium: 8, large: 12 } as const;
const SIZE_LABEL = {
  small: "Small pot",
  medium: "Medium pot",
  large: "Large pot",
} as const;

type IconName = keyof typeof Ionicons.glyphMap;

// A gentle amber arc where the photo meets the plant's name, like a label on a specimen jar.
const ARC = 24;
function PhotoArc() {
  const curve = `M0 ${ARC} Q50 ${4 - ARC} 100 ${ARC}`; // peaks 2 units below the top
  return (
    <View style={{ marginTop: -ARC, height: ARC }} pointerEvents="none">
      <Svg width="100%" height={ARC} viewBox={`0 0 100 ${ARC}`} preserveAspectRatio="none">
        <Path d={`${curve} Z`} fill={D.card} />
        <Path
          d={curve}
          stroke={D.primary}
          strokeWidth={2}
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
      </Svg>
    </View>
  );
}

// One fact as a small tile: icon, label, value.
function Tile({ icon, color, label, value }: { icon: IconName; color: string; label: string; value: string }) {
  return (
    <View style={s.tile}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={s.tileLabel} numberOfLines={1}>{label}</Text>
      <Text style={s.tileValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

async function send(method: "POST" | "PUT", path: string, body: object) {
  const res = await fetch(`${getApiUrl()}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path} failed (${res.status})`);
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null; // saved, but the reply was not valid JSON
  }
}

export default function ConfirmStep() {
  const { data } = useWizard();
  const { bottom } = useSafeAreaInsets();
  const p = data.plant;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const userId = data.userId ?? getCurrentUserId() ?? undefined;
  const size = data.vesselSize ?? "medium";
  const sensorId = data.vesselSensorId;
  // zone typed in the wizard, or the one picked on the dashboard "+" sheet
  const zoneName = data.zoneName ?? getPendingZone() ?? undefined;
  const missing =
    !p || !zoneName || !data.vesselName
      ? "Something is missing. Go back and fill in every step."
      : "";

  const finish = useCallback(async () => {
    if (!p || !zoneName || saving) return;
    setError("");
    const vessel = {
      plantId: p.id,
      vesselLabel: data.vesselName,
      vesselSize: SIZE_IN[size],
      sensorId,
    };
    setSaving(true);
    try {
      // reuse the zone's backend id if this zone was already saved
      let zoneServerId = findZone(zoneName)?.serverId;
      let vesselServerId: string | undefined;
      if (USE_MOCK) {
        console.log(
          "WOULD SAVE:",
          JSON.stringify({ zone: { userId, name: zoneName }, vessel }, null, 2),
        );
      } else {
        if (!userId) throw new Error("No user id. Sign in again.");
        const zoneSensorId = data.zoneSensorId;
        if (!zoneServerId) {
          const zone = await send("POST", "/api/zones/create", {
            userId,
            name: zoneName,
            sensorId: zoneSensorId,
          });
          if (!zone?.id) throw new Error("Zone was not created.");
          zoneServerId = String(zone.id);
        } else if (zoneSensorId && !findZone(zoneName)?.sensorId) {
          // The zone was saved earlier without a room sensor, and one was paired now.
          // Not fatal: the sensor is still kept on this phone if the backend refuses it.
          try {
            await send("PUT", `/api/zones/${zoneServerId}/sensor`, { sensorId: zoneSensorId });
          } catch (e) {
            console.warn("Room sensor not linked on the backend:", String(e));
          }
        }
        if (sensorId || SENSORLESS_ON_BACKEND) {
          const saved = await send("POST", "/api/vessels/create", {
            ...vessel,
            zoneId: zoneServerId,
          });
          if (saved?.id) vesselServerId = String(saved.id);
        } else {
          console.log("No soil sensor: vessel kept on this phone only.");
        }
      }
      addToGarden({
        zoneName,
        zoneServerId,
        zoneSensorId: data.zoneSensorId,
        vesselServerId,
        vesselSensorId: sensorId,
        vesselName: data.vesselName ?? "",
        plant: p,
        size,
      });
      clearPendingZone();
      router.replace("/dashboard");
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  }, [data, p, size, saving, userId, zoneName, sensorId]);

  if (!p) {
    return (
      <View style={[s.screen, { padding: 24 }]}>
        <StepNav />
        <Text style={s.title}>No plant picked</Text>
        <Text style={s.subtitle}>Go back and choose a plant.</Text>
      </View>
    );
  }

  const rows: { icon: IconName; k: string; v: string }[] = [
    { icon: "location-outline", k: "Zone", v: zoneName ?? "—" },
    { icon: "flower-outline", k: "Pot", v: data.vesselName ?? "—" },
    { icon: "resize-outline", k: "Size", v: SIZE_LABEL[size] },
  ];

  const care: { icon: IconName; color: string; k: string; v: string }[] = [
    {
      icon: "water-outline",
      color: D.water,
      k: "Soil moisture",
      v: `${p.min_soil_moist}–${p.max_soil_moist}%`,
    },
    {
      icon: "thermometer-outline",
      color: D.heat,
      k: "Temperature",
      v: `${Math.round((p.min_temp * 9) / 5 + 32)}–${Math.round((p.max_temp * 9) / 5 + 32)}°F`,
    },
    {
      icon: "sunny-outline",
      color: D.sun,
      k: "Light",
      v: `${(p.min_light_lux / 1000).toFixed(1)}–${(p.max_light_lux / 1000).toFixed(1)}k lux`,
    },
  ];

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.body}>
      <StepNav />
      <View style={{ paddingHorizontal: 24, marginTop: 20 }}>
        <Text style={s.kicker}>Step 4 of 4</Text>
        <Text style={s.title} accessibilityRole="header">
          Ready to add it?
        </Text>
        <Text style={s.subtitle}>Check everything, then we'll save it.</Text>

        {/* Plant card with photo */}
        <View style={s.plantCard}>
          {p.photo_url ? (
            <Image
              source={{ uri: p.photo_url }}
              style={s.photo}
              resizeMode="cover"
              accessibilityLabel={p.common_name}
              accessibilityIgnoresInvertColors
            />
          ) : (
            <View style={[s.photo, s.photoEmpty]}>
              <Ionicons name="leaf-outline" size={40} color={D.faint} />
            </View>
          )}
          <PhotoArc />
          <View style={s.names}>
            <Text style={s.common}>{p.common_name}</Text>
            <Text style={s.latin}>{p.species}</Text>
            {SHOW_PHOTO_CREDIT && p.photo_credit ? (
              <Text style={s.credit}>Photo: {p.photo_credit}</Text>
            ) : null}
          </View>
        </View>

        {/* What you set up */}
        <Text style={s.section}>Your setup</Text>
        <View style={s.tileCard}>
          {rows.map((r, i) => (
            <View key={r.k} style={[{ flex: 1 }, i > 0 && s.tileDivider]}>
              <Tile icon={r.icon} color={D.primary} label={r.k} value={r.v} />
            </View>
          ))}
        </View>

        {/* Care ranges */}
        <Text style={s.section}>Ideal conditions</Text>
        <View style={s.tileGrid}>
          {care.map((r) => (
            <View key={r.k} style={s.tileBox}>
              <Tile icon={r.icon} color={r.color} label={r.k} value={r.v} />
            </View>
          ))}
        </View>
        <Text style={s.note}>
          General guidance for this type of plant. You can change it later.
        </Text>

        {error || missing ? (
          <Text style={s.error} accessibilityLiveRegion="polite">
            {error || missing}
          </Text>
        ) : null}
      </View>

      {/* Footer: the last item in the scroll content, so it can never cover the summary.
          The spacer pushes it to the bottom of the screen when the content is short. */}
      <View style={s.spacer} />
      <WizardFooter
        index={3}
        label="Go to dashboard"
        onPress={finish}
        disabled={!!missing}
        loading={saving}
        bottomInset={bottom}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  body: { flexGrow: 1, paddingTop: 20 },
  spacer: { flexGrow: 1, minHeight: 24 },
  kicker: { fontFamily: F.s, fontSize: 14, color: D.primary, textAlign: "center" },
  title: { fontFamily: F.x, fontSize: 32, lineHeight: 37, letterSpacing: -0.6, color: D.ink, marginTop: 6, textAlign: "center" },
  subtitle: { fontFamily: F.r, fontSize: 16, lineHeight: 23, color: D.sub, marginTop: 8, textAlign: "center", paddingHorizontal: 8 },
  plantCard: { marginTop: 24, borderRadius: R.card, backgroundColor: D.card, overflow: "hidden", ...SHADOW },
  photo: { width: "100%", height: 168, backgroundColor: D.raised },
  photoEmpty: { alignItems: "center", justifyContent: "center" },
  names: { alignItems: "center", paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 },
  common: { fontFamily: F.x, fontSize: 24, color: D.ink, textAlign: "center" },
  latin: { fontFamily: F.r, fontStyle: "italic", fontSize: 15, color: D.sub, marginTop: 2, textAlign: "center" },
  credit: { fontFamily: F.r, fontSize: 12, color: D.sub, marginTop: 8 },
  section: { fontFamily: F.d, fontSize: 19, color: D.ink, marginTop: 28, marginBottom: 12 },
  tileCard: { flexDirection: "row", borderRadius: R.tile, backgroundColor: D.card, ...SHADOW },
  tileDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: D.line },
  tileGrid: { flexDirection: "row", gap: 8 },
  tileBox: { flex: 1, borderRadius: R.tile, backgroundColor: D.card, ...SHADOW },
  tile: { alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 16 },
  tileLabel: { fontFamily: F.r, fontSize: 13, color: D.sub, textAlign: "center", marginTop: 4 },
  tileValue: { fontFamily: F.s, fontSize: 14, lineHeight: 18, color: D.ink, textAlign: "center", fontVariant: ["tabular-nums"] },
  note: { fontFamily: F.r, fontSize: 14, lineHeight: 20, color: D.sub, marginTop: 12, textAlign: "center" },
  error: { fontFamily: F.s, fontSize: 15, color: D.redText, marginTop: 16 },
});
