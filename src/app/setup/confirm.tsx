import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { getCurrentUserId } from "../../auth";
import { C } from "../../Components/StepHero";
import { StepNav } from "../../Components/StepTop";
import { useWizard, useWizardFooter } from "../../Components/WizardContext";
import { API_URL } from "../../config";

// true  = skip the backend, just log what WOULD be saved (flow still works)
// false = really POST zone + vessel (needs the create-zone endpoint from Katie)
const USE_MOCK = false;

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

async function post(path: string, body: object) {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path} failed (${res.status})`);
  return res.json();
}

export default function ConfirmStep() {
  const { data } = useWizard();
  const p = data.plant;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const userId = data.userId ?? getCurrentUserId() ?? undefined;
  const size = data.vesselSize ?? "medium";
  const missing =
    !p || !data.zoneName || !data.vesselName
      ? "Something is missing. Go back and fill in every step."
      : "";

  const finish = useCallback(async () => {
    if (!p || saving) return;
    setError("");
    const payload = {
      zone: { userId, name: data.zoneName },
      // Per the ERD, the vessel points at a catalog plant (plant_id).
      vessel: {
        plantId: p.id,
        vesselLabel: data.vesselName,
        vesselSize: SIZE_IN[size],
      },
    };
    setSaving(true);
    try {
      if (USE_MOCK) {
        console.log("WOULD SAVE:", JSON.stringify(payload, null, 2));
      } else {
        if (!userId) throw new Error("No user id. Sign in again.");
        const zone = await post("/zone", payload.zone);
        await post("/api/vessels", { ...payload.vessel, zoneId: zone.id });
      }
      router.replace("/demo_page");
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  }, [data, p, size, saving, userId]);

  useWizardFooter({
    label: "Go to dashboard",
    onPress: finish,
    disabled: !!missing,
    loading: saving,
  });

  if (!p) {
    return (
      <View style={[s.screen, { padding: 24 }]}>
        <StepNav />
        <Text style={s.title}>No plant picked</Text>
        <Text style={s.subtitle}>Go back and choose a plant.</Text>
      </View>
    );
  }

  const rows: { icon: keyof typeof Ionicons.glyphMap; k: string; v: string }[] =
    [
      { icon: "location-outline", k: "Zone", v: data.zoneName ?? "—" },
      { icon: "cube-outline", k: "Pot", v: data.vesselName ?? "—" },
      { icon: "resize-outline", k: "Size", v: SIZE_LABEL[size] },
    ];

  const care = [
    {
      icon: "water-outline" as const,
      k: "Soil moisture",
      v: `${p.min_soil_moist}–${p.max_soil_moist}%`,
    },
    {
      icon: "thermometer-outline" as const,
      k: "Temperature",
      v: `${p.min_temp}–${p.max_temp}°C`,
    },
    {
      icon: "sunny-outline" as const,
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
              <Ionicons name="leaf" size={48} color={C.sub} />
            </View>
          )}
          <View style={{ padding: 16 }}>
            <Text style={s.common}>{p.common_name}</Text>
            <Text style={s.latin}>{p.species}</Text>
            {SHOW_PHOTO_CREDIT && p.photo_credit ? (
              <Text style={s.credit}>Photo: {p.photo_credit}</Text>
            ) : null}
          </View>
        </View>

        {/* What you set up */}
        <Text style={s.section}>Your setup</Text>
        <View style={s.list}>
          {rows.map((r, i) => (
            <View key={r.k} style={[s.row, i > 0 && s.divider]}>
              <Ionicons name={r.icon} size={20} color={C.gold} />
              <Text style={s.rowKey}>{r.k}</Text>
              <Text style={s.rowVal} numberOfLines={1}>
                {r.v}
              </Text>
            </View>
          ))}
        </View>

        {/* Care ranges */}
        <Text style={s.section}>Ideal conditions</Text>
        <View style={s.list}>
          {care.map((r, i) => (
            <View key={r.k} style={[s.row, i > 0 && s.divider]}>
              <Ionicons name={r.icon} size={20} color={C.gold} />
              <Text style={s.rowKey}>{r.k}</Text>
              <Text style={s.rowVal}>{r.v}</Text>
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
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  body: { paddingTop: 20, paddingBottom: 32 },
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
    marginTop: 10,
  },
  plantCard: {
    marginTop: 24,
    borderRadius: 20,
    backgroundColor: C.field,
    overflow: "hidden",
  },
  photo: { width: "100%", height: 200, backgroundColor: C.raised },
  photoEmpty: { alignItems: "center", justifyContent: "center" },
  common: { fontFamily: "IBMPlexSans_600SemiBold", fontSize: 22, color: C.ink },
  latin: {
    fontFamily: "IBMPlexSans_400Regular",
    fontStyle: "italic",
    fontSize: 15,
    color: C.sub,
    marginTop: 2,
  },
  credit: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 12,
    color: C.sub,
    marginTop: 8,
  },
  section: {
    fontFamily: "IBMPlexSans_500Medium",
    fontSize: 13,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: C.sub,
    marginTop: 28,
    marginBottom: 8,
  },
  list: { borderRadius: 16, backgroundColor: C.field, overflow: "hidden" },
  row: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
  },
  rowKey: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 16,
    color: C.sub,
    flex: 1,
  },
  rowVal: {
    fontFamily: "IBMPlexSans_500Medium",
    fontSize: 16,
    color: C.ink,
    maxWidth: "55%",
    textAlign: "right",
  },
  note: {
    fontFamily: "IBMPlexSans_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: C.sub,
    marginTop: 12,
  },
  error: {
    fontFamily: "IBMPlexSans_500Medium",
    fontSize: 15,
    color: "#E07A6B",
    marginTop: 16,
  },
});
